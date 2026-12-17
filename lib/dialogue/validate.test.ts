import assert from "node:assert/strict";
import test from "node:test";
import { parseScriptRequest, sanitizeLines } from "./validate.ts";

test("parse keeps only known tags and trims names", () => {
  const req = parseScriptRequest({
    nameA: "  林晓舟\n",
    nameB: "周予白",
    tagsA: ["温柔", "不存在", "幽默", "文艺", "阳光"],
    tagsB: "nope",
    venue: "park",
    vibe: "reunion",
    seed: 3,
    chapter: 1,
    history: [{ speaker: "A", text: "  你好  " }, { speaker: "C", text: "no" }],
  });
  assert.ok(req);
  assert.equal(req?.nameA, "林晓舟");
  assert.deepEqual(req?.tagsA, ["温柔", "幽默", "文艺"]);
  assert.deepEqual(req?.tagsB, []);
  assert.equal(req?.history?.length, 1);
});

test("sanitize rejects unsafe dialogue payloads", () => {
  assert.equal(sanitizeLines({ lines: [{ speaker: "A", text: "太短" }] }), null);
  const lines = sanitizeLines({
    lines: [
      { speaker: "A", text: "你好，今天的灯很暖。", action: "wave" },
      { speaker: "B", text: "我也觉得，坐下来慢慢说。", action: "explode" },
      { speaker: "A", text: "那我们从一杯热的开始。" },
      { speaker: "B", text: "好，我听你讲。" },
    ],
  });
  assert.equal(lines?.length, 4);
  assert.equal(lines?.[0]?.action, "wave");
  assert.equal(lines?.[1]?.action, undefined);
});
