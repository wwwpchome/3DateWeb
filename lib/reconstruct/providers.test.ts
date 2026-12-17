import assert from "node:assert/strict";
import test from "node:test";
import { headEngineLabel, redactUpstreamText, resolveHeadProvider } from "./providers.ts";

test("resolveHeadProvider prefers Tripo then Meshy then custom URL", () => {
  const prev = {
    TRIPO_API_KEY: process.env.TRIPO_API_KEY,
    MESHY_API_KEY: process.env.MESHY_API_KEY,
    HEAD_3D_API_URL: process.env.HEAD_3D_API_URL,
  };
  try {
    delete process.env.TRIPO_API_KEY;
    delete process.env.MESHY_API_KEY;
    delete process.env.HEAD_3D_API_URL;
    assert.equal(resolveHeadProvider(), null);

    process.env.HEAD_3D_API_URL = "https://gpu.example/reconstruct";
    assert.equal(resolveHeadProvider()?.id, "custom");

    process.env.MESHY_API_KEY = "meshy";
    assert.equal(resolveHeadProvider()?.id, "meshy");

    process.env.TRIPO_API_KEY = "tripo";
    assert.equal(resolveHeadProvider()?.id, "tripo");
    assert.match(resolveHeadProvider()?.progress || "", /Tripo3D/);
  } finally {
    for (const [key, value] of Object.entries(prev)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("headEngineLabel names each provider", () => {
  assert.equal(headEngineLabel("tripo"), "Tripo3D 写实头模");
  assert.equal(headEngineLabel("meshy"), "Meshy 写实头模");
  assert.equal(headEngineLabel("custom"), "外部三维重建");
  assert.equal(headEngineLabel("builtin"), "内置写实头模");
});

test("redactUpstreamText strips bearer tokens", () => {
  const scrubbed = redactUpstreamText('Authorization: Bearer sk-abcdefghijklmnopqrstuvwxyz message ok');
  assert.match(scrubbed, /\[redacted\]/);
  assert.doesNotMatch(scrubbed, /sk-abcdefghijklmnopqrstuvwxyz/);
});
