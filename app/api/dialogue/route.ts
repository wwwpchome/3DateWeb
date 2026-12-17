import { getIdentity } from "@/cursor/identity.js";
import { generateScript } from "@/lib/dialogue/engine";
import { generateWithLlm } from "@/lib/dialogue/llm";
import { parseScriptRequest } from "@/lib/dialogue/validate";
import { allow } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const headers = { "cache-control": "private, no-store" };

export async function POST(request: Request) {
  const identity = await getIdentity(request);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid" }, { status: 400, headers });
  }
  const scriptRequest = parseScriptRequest(body);
  if (!scriptRequest) return Response.json({ error: "invalid" }, { status: 400, headers });

  if (identity?.verified && process.env.OPENAI_API_KEY) {
    const caller = String(identity.sub || "viewer");
    if (!allow(`dialogue:${caller}`, 20, 60_000)) {
      return Response.json({ error: "slow down" }, { status: 429, headers });
    }
    try {
      const lines = await generateWithLlm(scriptRequest);
      if (lines) return Response.json({ engine: "llm", lines }, { headers });
    } catch {
      // The built-in script still answers.
    }
  }

  return Response.json({ engine: "builtin", lines: generateScript(scriptRequest) }, { headers });
}
