import { assertEndpoint, reconstructUpstream } from "./upstream";

export type HeadProviderId = "tripo" | "meshy" | "custom";

export type HeadProvider = {
  id: HeadProviderId;
  label: string;
  progress: string;
};

const TRIPO_BASE = "https://api.tripo3d.ai/v2/openapi";
const MESHY_BASE = "https://api.meshy.ai/openapi/v1";

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function mimeToExt(mimeType: string): "jpg" | "png" | "webp" {
  if (mimeType === "image/png") return "png";
  if (mimeType === "image/webp") return "webp";
  return "jpg";
}

async function downloadGlb(url: string, timeoutMs: number): Promise<ArrayBuffer> {
  const res = await fetch(url, {
    method: "GET",
    redirect: "follow",
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error("download failed");
  const buffer = await res.arrayBuffer();
  if (buffer.byteLength < 20 || buffer.byteLength > 28_000_000) throw new Error("bad glb size");
  if (Buffer.from(buffer).subarray(0, 4).toString("utf8") !== "glTF") throw new Error("not glb");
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

async function reconstructWithTripo(imageBase64: string, mimeType: string): Promise<ArrayBuffer> {
  const key = process.env.TRIPO_API_KEY?.trim();
  if (!key) throw new Error("unconfigured");
  const headers = {
    "content-type": "application/json",
    authorization: `Bearer ${key}`,
  };
  const create = await fetch(`${TRIPO_BASE}/task`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      type: "image_to_model",
      file: { type: mimeToExt(mimeType), data: imageBase64 },
      texture: true,
      pbr: true,
      texture_quality: "detailed",
    }),
    signal: AbortSignal.timeout(30000),
    redirect: "error",
  });
  if (!create.ok) throw new Error(`tripo create ${create.status}`);
  const created = (await create.json()) as { data?: { task_id?: string }; task_id?: string };
  const taskId = created.data?.task_id || created.task_id;
  if (!taskId) throw new Error("tripo missing task");

  const deadline = Date.now() + 160_000;
  while (Date.now() < deadline) {
    await sleep(2500);
    const poll = await fetch(`${TRIPO_BASE}/task/${encodeURIComponent(taskId)}`, {
      headers: { authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(20000),
      redirect: "error",
    });
    if (!poll.ok) throw new Error(`tripo poll ${poll.status}`);
    const body = (await poll.json()) as {
      data?: {
        status?: string;
        output?: { pbr_model?: string; model?: string; base_model?: string };
      };
    };
    const status = body.data?.status;
    if (status === "success") {
      const url = body.data?.output?.pbr_model || body.data?.output?.model || body.data?.output?.base_model;
      if (!url) throw new Error("tripo missing model url");
      return downloadGlb(url, 45000);
    }
    if (status === "failed" || status === "cancelled" || status === "banned" || status === "expired" || status === "unknown") {
      throw new Error(`tripo ${status}`);
    }
  }
  throw new Error("tripo timeout");
}

async function reconstructWithMeshy(imageBase64: string, mimeType: string): Promise<ArrayBuffer> {
  const key = process.env.MESHY_API_KEY?.trim();
  if (!key) throw new Error("unconfigured");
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
  if (!create.ok) throw new Error(`meshy create ${create.status}`);
  const created = (await create.json()) as { result?: string };
  const taskId = created.result;
  if (!taskId) throw new Error("meshy missing task");

  const deadline = Date.now() + 160_000;
  while (Date.now() < deadline) {
    await sleep(2500);
    const poll = await fetch(`${MESHY_BASE}/image-to-3d/${encodeURIComponent(taskId)}`, {
      headers: { authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(20000),
      redirect: "error",
    });
    if (!poll.ok) throw new Error(`meshy poll ${poll.status}`);
    const body = (await poll.json()) as {
      status?: string;
      model_urls?: { glb?: string };
      task_error?: unknown;
    };
    if (body.status === "SUCCEEDED") {
      const url = body.model_urls?.glb;
      if (!url) throw new Error("meshy missing glb");
      return downloadGlb(url, 45000);
    }
    if (body.status === "FAILED" || body.status === "CANCELED") {
      throw new Error(`meshy ${body.status}`);
    }
  }
  throw new Error("meshy timeout");
}

export async function reconstructWithProvider(
  provider: HeadProvider,
  imageBase64: string,
  mimeType: string,
): Promise<ArrayBuffer> {
  if (provider.id === "tripo") return reconstructWithTripo(imageBase64, mimeType);
  if (provider.id === "meshy") return reconstructWithMeshy(imageBase64, mimeType);
  // Validate custom URL still goes through the shared assert.
  assertEndpoint(process.env.HEAD_3D_API_URL || "");
  return reconstructUpstream(imageBase64, mimeType);
}
