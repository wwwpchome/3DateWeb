import { sanitizeLines } from "./validate";
import type { ScriptLine, ScriptRequest } from "../types";
import { VENUE_LABEL, VIBE_LABEL } from "../types";

export type LlmProvider = "xai" | "openai";

export type LlmConfig = {
  key: string;
  base: string;
  model: string;
  provider: LlmProvider;
};

export { dialogueEngineLabel } from "./labels";

export function openAiChatUrl(base: string): string {
  const trimmed = base.trim().replace(/\/$/, "");
  if (trimmed.endsWith("/chat/completions")) return trimmed;
  if (trimmed.endsWith("/v1")) return `${trimmed}/chat/completions`;
  return `${trimmed}/v1/chat/completions`;
}

/** Prefer xAI when `XAI_API_KEY` is set; otherwise fall back to OpenAI-compatible keys. */
export function resolveLlmConfig(): LlmConfig | null {
  const xaiKey = process.env.XAI_API_KEY?.trim();
  if (xaiKey) {
    return {
      key: xaiKey,
      base: process.env.XAI_BASE_URL?.trim() || "https://api.x.ai/v1",
      model: (process.env.XAI_MODEL || "grok-3-mini").slice(0, 80),
      provider: "xai",
    };
  }
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (openaiKey) {
    return {
      key: openaiKey,
      base: process.env.OPENAI_BASE_URL?.trim() || "https://api.openai.com/v1",
      model: (process.env.OPENAI_MODEL || "gpt-4o-mini").slice(0, 80),
      provider: "openai",
    };
  }
  return null;
}

function payload(req: ScriptRequest): string {
  const chapterGoal =
    req.chapter <= 0 ? "开场相识，先打招呼再聊眼前的场景" : req.chapter === 1 ? "深入一点，聊习惯、味道或想去的地方" : "温柔收束，表达感谢并约下一次";
  return JSON.stringify({
    nameA: req.nameA,
    nameB: req.nameB,
    tagsA: req.tagsA,
    tagsB: req.tagsB,
    venue: VENUE_LABEL[req.venue],
    vibe: VIBE_LABEL[req.vibe],
    chapter: req.chapter,
    goal: chapterGoal,
    recent: req.history ?? [],
  });
}

export async function generateWithLlm(req: ScriptRequest, config = resolveLlmConfig()): Promise<ScriptLine[] | null> {
  if (!config) return null;
  const { key, base, model } = config;
  const body = {
    model,
    temperature: 0.9,
    messages: [
      {
        role: "system",
        content:
          "你是中文约会对白作者。只输出 JSON：{\"lines\":[{\"speaker\":\"A\"|\"B\",\"text\":\"...\",\"action\":\"wave\"|\"nod\"|\"sip\"|\"blush\"|\"heart\"|\"lean\"|null}]}。8 句左右，A 与 B 交替且 A 先说。每句 16 到 42 个汉字，口语、温暖、有分寸，不描写性、侮辱或窥探。大约三分之一的句子带动作。不要 Markdown。",
      },
      { role: "user", content: payload(req) },
    ],
  };

  const send = async (withFormat: boolean) => {
    const res = await fetch(openAiChatUrl(base), {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${key}`,
      },
      body: JSON.stringify(withFormat ? { ...body, response_format: { type: "json_object" } } : body),
      signal: AbortSignal.timeout(20000),
    });
    return res;
  };

  let res = await send(true);
  if (res.status === 400) res = await send(false);
  if (!res.ok) return null;
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const content = data.choices?.[0]?.message?.content;
  if (!content) return null;
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return sanitizeLines(JSON.parse(content.slice(start, end + 1)));
  } catch {
    return null;
  }
}
