import { getIdentity } from "@/cursor/identity.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const headers = { "cache-control": "private, no-store" };

export async function GET(request: Request) {
  const identity = await getIdentity(request);
  const verified = Boolean(identity?.verified);
  const headOn = verified && Boolean(process.env.HEAD_3D_API_URL);
  const talkOn = verified && Boolean(process.env.OPENAI_API_KEY);
  const viewer = !verified ? "guest" : identity?.simulated ? "local" : "signed-in";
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
        active: talkOn ? "llm" : "builtin",
        label: talkOn ? "云端对白" : "内置对白",
      },
    },
    { headers },
  );
}
