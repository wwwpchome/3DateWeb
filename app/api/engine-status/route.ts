import { getIdentity } from "@/cursor/identity.js";
import { dialogueEngineLabel } from "@/lib/dialogue/labels";
import { resolveLlmConfig } from "@/lib/dialogue/llm";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const headers = { "cache-control": "private, no-store" };

export async function GET(request: Request) {
  const identity = await getIdentity(request);
  const verified = Boolean(identity?.verified);
  const headOn = verified && Boolean(process.env.HEAD_3D_API_URL);
  const llm = resolveLlmConfig();
  const talkOn = verified && Boolean(llm);
  const viewer = !verified ? "guest" : identity?.simulated ? "local" : "signed-in";
  const dialogueActive = talkOn && llm ? llm.provider : "builtin";
  return Response.json(
    {
      viewer,
      head: {
        configured: headOn,
        active: headOn ? "external" : "builtin",
        label: headOn ? "外部三维重建" : "内置雕塑头模",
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
