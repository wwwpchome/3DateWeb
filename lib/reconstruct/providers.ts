import { assertEndpoint, reconstructUpstream } from "./upstream";

export type HeadProviderId = "tripo" | "meshy" | "custom";

export type HeadProvider = {
  id: HeadProviderId;
  label: string;
  progress: string;
};

/** Safe diagnostic for clients/logs — never includes API keys or raw secrets. */
export type ProviderFailure = {
  provider: HeadProviderId;
  stage: string;
  httpStatus?: number;
  code?: string | number;
  message: string;
};

export class ProviderError extends Error {
  readonly failure: ProviderFailure;

  constructor(failure: ProviderFailure) {
    super(`${failure.provider}:${failure.stage}:${failure.message}`);
    this.name = "ProviderError";
    this.failure = failure;
  }
}

/** User-requested Tripo v3 base. */
const TRIPO_BASE = "https://openapi.tripo3d.ai/v3";
const MESHY_BASE = "https://api.meshy.ai/openapi/v1";
const TRIPO_MODEL = "v3.1-20260211";

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function mimeToExt(mimeType: string): "jpg" | "png" | "webp" {
  if (mimeType === "image/png") return "png";
  if (mimeType === "image/webp") return "webp";
  return "jpg";
}

function mimeToFilename(mimeType: string): string {
  return `portrait.${mimeToExt(mimeType) === "jpg" ? "jpg" : mimeToExt(mimeType)}`;
}

/** Strip anything that might look like a credential before returning diagnostics. */
export function redactUpstreamText(raw: string): string {
  return raw
    .replace(/Bearer\s+[A-Za-z0-9._\-+=\/]+/gi, "Bearer [redacted]")
    .replace(/(api[_-]?key|token|authorization)("?\s*[:=]\s*")[^"]+/gi, "$1$2[redacted]")
    .replace(/sk-[A-Za-z0-9]{10,}/g, "[redacted]")
    .replace(/tsk_[A-Za-z0-9]{10,}/g, "[redacted]")
    .slice(0, 400);
}

function fail(provider: HeadProviderId, stage: string, message: string, extra?: Partial<ProviderFailure>): never {
  throw new ProviderError({
    provider,
    stage,
    message: redactUpstreamText(message),
    ...extra,
    code: extra?.code,
    httpStatus: extra?.httpStatus,
  });
}

async function readJsonSafe(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return { raw: redactUpstreamText(text) };
  }
}

function tripoMessage(body: Record<string, unknown>, fallback: string): { code?: string | number; message: string } {
  const code = (body.code ?? (body.data as { error_code?: unknown } | undefined)?.error_code) as string | number | undefined;
  const message =
    (typeof body.message === "string" && body.message) ||
    (typeof (body.data as { error_message?: unknown } | undefined)?.error_message === "string"
      ? String((body.data as { error_message: string }).error_message)
      : null) ||
    (typeof body.msg === "string" && body.msg) ||
    fallback;
  return { code, message: redactUpstreamText(message) };
}

async function downloadGlb(url: string, timeoutMs: number, provider: HeadProviderId): Promise<ArrayBuffer> {
  const res = await fetch(url, {
    method: "GET",
    redirect: "follow",
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) fail(provider, "download", `download failed`, { httpStatus: res.status });
  const buffer = await res.arrayBuffer();
  if (buffer.byteLength < 20 || buffer.byteLength > 28_000_000) {
    fail(provider, "download", `bad glb size ${buffer.byteLength}`);
  }
  if (Buffer.from(buffer).subarray(0, 4).toString("utf8") !== "glTF") {
    fail(provider, "download", "not glb");
  }
  return buffer;
}

/** Prefer Tripo → Meshy → custom HEAD_3D_API_URL. */
export function resolveHeadProvider(): HeadProvider | null {
  if (process.env.TRIPO_API_KEY?.trim()) {
    return {
      id: "tripo",
      label: "Tripo3D 写实头模",
      progress: "正在用 Tripo3D 生成写实 3D 人头…",
    };
  }
  if (process.env.MESHY_API_KEY?.trim()) {
    return {
      id: "meshy",
      label: "Meshy 写实头模",
      progress: "正在用 Meshy 生成写实 3D 人头…",
    };
  }
  if (process.env.HEAD_3D_API_URL?.trim()) {
    return {
      id: "custom",
      label: "外部三维重建",
      progress: "正在请求外部三维重建服务…",
    };
  }
  return null;
}

export function headEngineLabel(provider: HeadProviderId | "builtin" | null | undefined): string {
  if (provider === "tripo") return "Tripo3D 写实头模";
  if (provider === "meshy") return "Meshy 写实头模";
  if (provider === "custom") return "外部三维重建";
  return "内置写实头模";
}

/**
 * Tripo v3 flow:
 * 1) POST multipart /v3/files → file_token
 * 2) POST /v3/generation/image-to-model { input: file_token, model }
 * 3) GET /v3/tasks/{id} until success
 * 4) Download output.model_url
 */
async function reconstructWithTripo(imageBase64: string, mimeType: string): Promise<ArrayBuffer> {
  const key = process.env.TRIPO_API_KEY?.trim();
  if (!key) fail("tripo", "config", "TRIPO_API_KEY missing");

  const bytes = Buffer.from(imageBase64, "base64");
  if (bytes.byteLength < 32) fail("tripo", "upload", "image too small");

  const form = new FormData();
  const fileBytes = Uint8Array.from(bytes);
  form.append("file", new Blob([fileBytes], { type: mimeType }), mimeToFilename(mimeType));

  const upload = await fetch(`${TRIPO_BASE}/files`, {
    method: "POST",
    headers: { authorization: `Bearer ${key}` },
    body: form,
    signal: AbortSignal.timeout(45000),
    redirect: "error",
  });
  const uploadBody = await readJsonSafe(upload);
  if (!upload.ok) {
    const info = tripoMessage(uploadBody, `upload http ${upload.status}`);
    fail("tripo", "upload", info.message, { httpStatus: upload.status, code: info.code });
  }
  const fileToken =
    (uploadBody.data as { file_token?: string } | undefined)?.file_token ||
    (typeof uploadBody.file_token === "string" ? uploadBody.file_token : null);
  if (!fileToken) fail("tripo", "upload", "missing file_token", { httpStatus: upload.status, code: uploadBody.code as number | undefined });

  const create = await fetch(`${TRIPO_BASE}/generation/image-to-model`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      input: fileToken,
      model: process.env.TRIPO_MODEL?.trim() || TRIPO_MODEL,
      texture: true,
      pbr: true,
      texture_quality: "detailed",
      enable_image_autofix: true,
      orientation: "align_image",
    }),
    signal: AbortSignal.timeout(30000),
    redirect: "error",
  });
  const createdBody = await readJsonSafe(create);
  if (!create.ok) {
    const info = tripoMessage(createdBody, `create http ${create.status}`);
    fail("tripo", "create", info.message, { httpStatus: create.status, code: info.code });
  }
  const taskId =
    (createdBody.data as { task_id?: string } | undefined)?.task_id ||
    (typeof createdBody.task_id === "string" ? createdBody.task_id : null);
  if (!taskId) {
    const info = tripoMessage(createdBody, "missing task_id");
    fail("tripo", "create", info.message, { httpStatus: create.status, code: info.code });
  }

  const deadline = Date.now() + 160_000;
  while (Date.now() < deadline) {
    await sleep(2000);
    const poll = await fetch(`${TRIPO_BASE}/tasks/${encodeURIComponent(taskId)}`, {
      headers: { authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(20000),
      redirect: "error",
    });
    const pollBody = await readJsonSafe(poll);
    if (!poll.ok) {
      const info = tripoMessage(pollBody, `poll http ${poll.status}`);
      fail("tripo", "poll", info.message, { httpStatus: poll.status, code: info.code });
    }
    const data = (pollBody.data || pollBody) as {
      status?: string;
      error_code?: string | number;
      error_message?: string;
      output?: { model_url?: string; pbr_model?: string; model?: string; base_model?: string };
    };
    const status = data.status;
    if (status === "success") {
      const url = data.output?.model_url || data.output?.pbr_model || data.output?.model || data.output?.base_model;
      if (!url) fail("tripo", "poll", "missing model_url", { code: data.error_code });
      return downloadGlb(url, 45000, "tripo");
    }
    if (status === "failed" || status === "cancelled" || status === "banned" || status === "expired") {
      fail("tripo", "poll", data.error_message || status, { code: data.error_code });
    }
  }
  fail("tripo", "poll", "timeout waiting for task");
}

async function reconstructWithMeshy(imageBase64: string, mimeType: string): Promise<ArrayBuffer> {
  const key = process.env.MESHY_API_KEY?.trim();
  if (!key) fail("meshy", "config", "MESHY_API_KEY missing");
  const headers = {
    "content-type": "application/json",
    authorization: `Bearer ${key}`,
  };
  const create = await fetch(`${MESHY_BASE}/image-to-3d`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      image_url: `data:${mimeType};base64,${imageBase64}`,
      should_texture: true,
      enable_pbr: true,
      target_formats: ["glb"],
    }),
    signal: AbortSignal.timeout(30000),
    redirect: "error",
  });
  const createdBody = await readJsonSafe(create);
  if (!create.ok) {
    fail("meshy", "create", redactUpstreamText(String(createdBody.message || `http ${create.status}`)), {
      httpStatus: create.status,
    });
  }
  const taskId = typeof createdBody.result === "string" ? createdBody.result : null;
  if (!taskId) fail("meshy", "create", "missing task id");

  const deadline = Date.now() + 160_000;
  while (Date.now() < deadline) {
    await sleep(2500);
    const poll = await fetch(`${MESHY_BASE}/image-to-3d/${encodeURIComponent(taskId)}`, {
      headers: { authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(20000),
      redirect: "error",
    });
    const body = await readJsonSafe(poll);
    if (!poll.ok) fail("meshy", "poll", `http ${poll.status}`, { httpStatus: poll.status });
    if (body.status === "SUCCEEDED") {
      const url = (body.model_urls as { glb?: string } | undefined)?.glb;
      if (!url) fail("meshy", "poll", "missing glb");
      return downloadGlb(url, 45000, "meshy");
    }
    if (body.status === "FAILED" || body.status === "CANCELED") {
      fail("meshy", "poll", String(body.status));
    }
  }
  fail("meshy", "poll", "timeout");
}

export async function reconstructWithProvider(
  provider: HeadProvider,
  imageBase64: string,
  mimeType: string,
): Promise<ArrayBuffer> {
  if (provider.id === "tripo") return reconstructWithTripo(imageBase64, mimeType);
  if (provider.id === "meshy") return reconstructWithMeshy(imageBase64, mimeType);
  assertEndpoint(process.env.HEAD_3D_API_URL || "");
  try {
    return await reconstructUpstream(imageBase64, mimeType);
  } catch (error) {
    fail("custom", "upstream", error instanceof Error ? error.message : "upstream failed");
  }
}
