export function assertEndpoint(raw: string): string {
  const url = new URL(raw);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("unsupported protocol");
  }
  return url.toString();
}

export async function reconstructUpstream(imageBase64: string, mimeType: string): Promise<ArrayBuffer> {
  const configured = process.env.HEAD_3D_API_URL;
  if (!configured) throw new Error("unconfigured");
  const endpoint = assertEndpoint(configured);
  const headers: Record<string, string> = { "content-type": "application/json", accept: "application/json, model/gltf-binary" };
  const key = process.env.HEAD_3D_API_KEY;
  if (key) headers.authorization = `Bearer ${key}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify({ imageBase64, mimeType, fileName: "portrait" }),
    signal: AbortSignal.timeout(45000),
    redirect: "error",
  });
  if (!res.ok) throw new Error("upstream failed");
  const declared = Number(res.headers.get("content-length") || 0);
  if (declared > 28_000_000) throw new Error("too large");
  const type = res.headers.get("content-type") || "";
  if (type.includes("json")) {
    const data = (await res.json()) as { glbBase64?: unknown };
    if (typeof data.glbBase64 !== "string" || data.glbBase64.length < 32 || data.glbBase64.length > 40_000_000) {
      throw new Error("bad payload");
    }
    const bytes = Buffer.from(data.glbBase64, "base64");
    return Uint8Array.from(bytes).buffer;
  }
  const buffer = await res.arrayBuffer();
  if (buffer.byteLength < 20 || buffer.byteLength > 28_000_000) throw new Error("bad payload");
  return buffer;
}
