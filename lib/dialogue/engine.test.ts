import assert from "node:assert/strict";
import test from "node:test";
import { generateScript, voiceOf } from "./engine.ts";
import { ACTIONS, VENUES, VIBES, type ScriptRequest } from "../types.ts";

const base: ScriptRequest = {
  nameA: "林晓舟",
  nameB: "周予白",
  tagsA: ["温柔", "文艺"],
  tagsB: ["幽默", "阳光"],
  venue: "cafe",
  vibe: "first",
  seed: 7,
  chapter: 0,
};

test("voice follows the strongest tag", () => {
  assert.equal(voiceOf(["傲娇", "幽默"]), "tsun");
  assert.equal(voiceOf(["文艺"]), "literary");
  assert.equal(voiceOf(["内向"]), "shy");
  assert.equal(voiceOf(["阳光"]), "bright");
  assert.equal(voiceOf(["理性"]), "calm");
});

test("scripts stay in character, in range, and stable", () => {
  for (const venue of VENUES) {
    for (const vibe of VIBES) {
      for (const chapter of [0, 1, 2]) {
        const req = { ...base, venue, vibe, chapter, nameA: "甲".repeat(16), nameB: "乙".repeat(16) };
        const lines = generateScript(req);
        assert.ok(lines.length >= 6);
        lines.forEach((line, index) => {
          assert.equal(line.speaker, index % 2 === 0 ? "A" : "B");
          assert.ok(line.text.length >= 8 && line.text.length <= 80, line.text);
          if (line.action) assert.ok(ACTIONS.includes(line.action));
        });
        assert.equal(JSON.stringify(lines), JSON.stringify(generateScript(req)));
      }
    }
  }
});

test("opening uses both names and the venue shows up", () => {
  const lines = generateScript(base);
  const text = lines.map((line) => line.text).join("\n");
  assert.equal(lines[0]?.speaker, "A");
  assert.equal(lines[0]?.action, "wave");
  assert.match(text, /林晓舟/);
  assert.match(text, /周予白/);
  assert.match(text, /咖啡馆|窗边|拿铁|烘焙|绿植/);
});

test("a flirt chapter can blush, lean, or offer a heart", () => {
  const lines = generateScript({ ...base, vibe: "flirt" });
  assert.ok(lines.some((line) => line.action === "blush" || line.action === "lean" || line.action === "heart"));
});
