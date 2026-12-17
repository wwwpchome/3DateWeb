import { ACTIONS, PERSONALITY_TAGS, VENUES, VIBES, type ActionId, type HistoryLine, type ScriptLine, type ScriptRequest } from "../types";

const TAGS = new Set<string>(PERSONALITY_TAGS);
const VENUE_SET = new Set<string>(VENUES);
const VIBE_SET = new Set<string>(VIBES);
const ACTION_SET = new Set<string>(ACTIONS);

export function cleanName(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const text = value.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 16);
  return text || fallback;
}

export function cleanTags(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const tag of value) {
    if (typeof tag === "string" && TAGS.has(tag) && !out.includes(tag)) out.push(tag);
    if (out.length >= 3) break;
  }
  return out;
}

export function parseScriptRequest(body: unknown): ScriptRequest | null {
  if (!body || typeof body !== "object") return null;
  const raw = body as Record<string, unknown>;
  if (!VENUE_SET.has(String(raw.venue)) || !VIBE_SET.has(String(raw.vibe))) return null;
  const seed = Number(raw.seed);
  const chapter = Number(raw.chapter);
  if (!Number.isFinite(seed) || !Number.isFinite(chapter)) return null;
  const history: HistoryLine[] = [];
  if (Array.isArray(raw.history)) {
    for (const item of raw.history.slice(-8)) {
      if (!item || typeof item !== "object") continue;
      const row = item as Record<string, unknown>;
      if (row.speaker !== "A" && row.speaker !== "B") continue;
      if (typeof row.text !== "string") continue;
      const text = row.text.replace(/\s+/g, " ").trim().slice(0, 80);
      if (text) history.push({ speaker: row.speaker, text });
    }
  }
  return {
    nameA: cleanName(raw.nameA, "林晓舟"),
    nameB: cleanName(raw.nameB, "周予白"),
    tagsA: cleanTags(raw.tagsA),
    tagsB: cleanTags(raw.tagsB),
    venue: raw.venue as ScriptRequest["venue"],
    vibe: raw.vibe as ScriptRequest["vibe"],
    seed: seed >>> 0,
    chapter: Math.max(0, Math.min(8, Math.floor(chapter))),
    history,
  };
}

export function sanitizeLines(input: unknown): ScriptLine[] | null {
  if (!input || typeof input !== "object") return null;
  const lines = (input as { lines?: unknown }).lines;
  if (!Array.isArray(lines) || lines.length < 4 || lines.length > 16) return null;
  const out: ScriptLine[] = [];
  for (const item of lines) {
    if (!item || typeof item !== "object") return null;
    const row = item as Record<string, unknown>;
    if (row.speaker !== "A" && row.speaker !== "B") return null;
    if (typeof row.text !== "string") return null;
    const text = row.text.replace(/\s+/g, " ").trim();
    if (text.length < 2 || text.length > 80) return null;
    const line: ScriptLine = { speaker: row.speaker, text };
    if (typeof row.action === "string" && ACTION_SET.has(row.action)) line.action = row.action as ActionId;
    out.push(line);
  }
  return out;
}
