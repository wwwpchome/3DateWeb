import { getIdentity } from "@/cursor/identity.js";
import { allow } from "@/lib/rate-limit";
import {
  ProviderError,
  reconstructWithProvider,
  resolveHeadProvider,
  type ProviderFailure,
} from "@/lib/reconstruct/providers";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 180;

const headers = { "cache-control": "private, no-store" };
const MAX_B64 = 12_000_000;

function builtin(extra?: { provider?: string; error?: ProviderFailure }) {
  return Response.json(
    {
      engine: "builtin",
      useClientMesh: true,
      ...(extra?.provider ? { provider: extra.provider } : {}),
      ...(extra?.error
        ? {
            error: {
              provider: extra.error.provider,
              stage: extra.error.stage,
              httpStatus: extra.error.httpStatus ?? null,
              code: extra.error.code ?? null,
              message: extra.error.message,
            },
          }
        : {}),
    },
    { headers },
  );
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
    return builtin({ provider: provider.id });
  }
  const raw = body as { imageBase64?: unknown; mimeType?: unknown };
  if (typeof raw.imageBase64 !== "string" || raw.imageBase64.length < 32 || raw.imageBase64.length > MAX_B64) {
    return builtin({ provider: provider.id });
  }
  if (raw.mimeType !== "image/jpeg" && raw.mimeType !== "image/png" && raw.mimeType !== "image/webp") {
    return builtin({ provider: provider.id });
  }
  const imageBase64 = raw.imageBase64.replace(/\s/g, "");
  if (!/^[A-Za-z0-9+/=]+$/.test(imageBase64)) return builtin({ provider: provider.id });

  try {
    const glb = await reconstructWithProvider(provider, imageBase64, raw.mimeType);
    if (Buffer.from(glb).subarray(0, 4).toString("utf8") !== "glTF") {
      return builtin({
        provider: provider.id,
        error: { provider: provider.id, stage: "validate", message: "upstream returned non-glb" },
      });
    }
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
  } catch (error) {
    if (error instanceof ProviderError) {
      return builtin({ provider: provider.id, error: error.failure });
    }
    return builtin({
      provider: provider.id,
      error: {
        provider: provider.id,
        stage: "unknown",
        message: error instanceof Error ? error.message.slice(0, 200) : "provider failed",
      },
    });
  }
}
