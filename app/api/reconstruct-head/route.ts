import { getIdentity } from "@/cursor/identity.js";
import { allow } from "@/lib/rate-limit";
import { reconstructUpstream } from "@/lib/reconstruct/upstream";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const headers = { "cache-control": "private, no-store" };
const MAX_B64 = 12_000_000;

function builtin() {
  return Response.json({ engine: "builtin", useClientMesh: true }, { headers });
}

export async function POST(request: Request) {
  const identity = await getIdentity(request);
  if (!identity?.verified || !process.env.HEAD_3D_API_URL) return builtin();
  const caller = String(identity.sub || "viewer");
  if (!allow(`head:${caller}`, 8, 60_000)) {
    return Response.json({ error: "slow down" }, { status: 429, headers });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return builtin();
  }
  const raw = body as { imageBase64?: unknown; mimeType?: unknown };
  if (typeof raw.imageBase64 !== "string" || raw.imageBase64.length < 32 || raw.imageBase64.length > MAX_B64) return builtin();
  if (raw.mimeType !== "image/jpeg" && raw.mimeType !== "image/png" && raw.mimeType !== "image/webp") return builtin();
  const imageBase64 = raw.imageBase64.replace(/\s/g, "");
  if (!/^[A-Za-z0-9+/=]+$/.test(imageBase64)) return builtin();

  try {
    const glb = await reconstructUpstream(imageBase64, raw.mimeType);
    if (Buffer.from(glb).subarray(0, 4).toString("utf8") !== "glTF") return builtin();
    return Response.json({ engine: "external", glbBase64: Buffer.from(glb).toString("base64") }, { headers });
  } catch {
    return builtin();
  }
}
