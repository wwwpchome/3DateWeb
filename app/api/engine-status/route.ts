import { getIdentity } from "@/cursor/identity.js";
import { dialogueEngineLabel } from "@/lib/dialogue/labels";
import { resolveLlmConfig } from "@/lib/dialogue/llm";
import { headEngineLabel, resolveHeadProvider } from "@/lib/reconstruct/providers";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const headers = { "cache-control": "private, no-store" };

export async function GET(request: Request) {
  const identity = await getIdentity(request);
  const verified = Boolean(identity?.verified);
  const headProvider = resolveHeadProvider();
  // Commercial / custom head adapters run on the public site once a key/URL is configured.
  const headOn = Boolean(headProvider);
  const llm = resolveLlmConfig();
  const talkOn = verified && Boolean(llm);
  const viewer = !verified ? "guest" : identity?.simulated ? "local" : "signed-in";
  const dialogueActive = talkOn && llm ? llm.provider : "builtin";
  const headActive = headOn && headProvider ? headProvider.id : "builtin";
  return Response.json(
    {
      viewer,
      head: {
        configured: headOn,
        active: headActive,
        label: headEngineLabel(headActive),
        provider: headProvider?.id ?? null,
        progress: headProvider?.progress ?? null,
      },
      dialogue: {
        configured: talkOn,
        active: dialogueActive,
        label: dialogueEngineLabel(dialogueActive),
        provider: llm?.provider ?? null,
      },
    },
    { headers },
  );
}
