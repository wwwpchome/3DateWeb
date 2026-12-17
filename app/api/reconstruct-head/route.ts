import { getIdentity } from "@/cursor/identity.js";
import { allow } from "@/lib/rate-limit";
import { reconstructWithProvider, resolveHeadProvider } from "@/lib/reconstruct/providers";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 180;

const headers = { "cache-control": "private, no-store" };
const MAX_B64 = 12_000_000;

function builtin() {
  return Response.json({ engine: "builtin", useClientMesh: true }, { headers });
}

function clientKey(request: Request, identitySub?: string): string {
  if (identitySub) return identitySub;
  const forwarded = request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "";
  const ip = forwarded.split(",")[0]?.trim() || "anon";
  return `ip:${ip.slice(0, 64)}`;
}

export async function POST(request: Request) {
  const provider = resolveHeadProvider();
  if (!provider) return builtin();

  const identity = await getIdentity(request);
  const caller = clientKey(request, identity?.verified ? String(identity.sub || "viewer") : undefined);
  // Commercial Image-to-3D is costly; keep a tight per-caller budget on the public site.
  if (!allow(`head:${caller}`, 4, 60_000)) {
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
    const glb = await reconstructWithProvider(provider, imageBase64, raw.mimeType);
    if (Buffer.from(glb).subarray(0, 4).toString("utf8") !== "glTF") return builtin();
    return Response.json(
      {
        engine: provider.id,
        provider: provider.id,
        label: provider.label,
        progress: provider.progress,
        glbBase64: Buffer.from(glb).toString("base64"),
      },
      { headers },
    );
  } catch {
    return builtin();
  }
}
