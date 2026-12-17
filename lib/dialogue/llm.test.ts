import assert from "node:assert/strict";
import test from "node:test";
import { dialogueEngineLabel } from "./labels.ts";
import { openAiChatUrl, resolveLlmConfig } from "./llm.ts";

test("chat url accepts origin, v1, or a full path", () => {
  assert.equal(openAiChatUrl("https://api.openai.com"), "https://api.openai.com/v1/chat/completions");
  assert.equal(openAiChatUrl("https://example.com/v1/"), "https://example.com/v1/chat/completions");
  assert.equal(openAiChatUrl("https://example.com/v1/chat/completions"), "https://example.com/v1/chat/completions");
  assert.equal(openAiChatUrl("https://api.x.ai/v1"), "https://api.x.ai/v1/chat/completions");
});

test("resolveLlmConfig prefers XAI_API_KEY over OPENAI_API_KEY", () => {
  const prev = {
    XAI_API_KEY: process.env.XAI_API_KEY,
    XAI_BASE_URL: process.env.XAI_BASE_URL,
    XAI_MODEL: process.env.XAI_MODEL,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    OPENAI_BASE_URL: process.env.OPENAI_BASE_URL,
    OPENAI_MODEL: process.env.OPENAI_MODEL,
  };
  try {
    delete process.env.XAI_API_KEY;
    delete process.env.XAI_BASE_URL;
    delete process.env.XAI_MODEL;
    delete process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_BASE_URL;
    delete process.env.OPENAI_MODEL;
    assert.equal(resolveLlmConfig(), null);

    process.env.OPENAI_API_KEY = "sk-openai";
    assert.deepEqual(resolveLlmConfig(), {
      key: "sk-openai",
      base: "https://api.openai.com/v1",
      model: "gpt-4o-mini",
      provider: "openai",
    });

    process.env.XAI_API_KEY = "xai-key";
    assert.deepEqual(resolveLlmConfig(), {
      key: "xai-key",
      base: "https://api.x.ai/v1",
      model: "grok-3-mini",
      provider: "xai",
    });

    process.env.XAI_BASE_URL = "https://gateway.example/v1";
    process.env.XAI_MODEL = "grok-3";
    assert.equal(resolveLlmConfig()?.base, "https://gateway.example/v1");
    assert.equal(resolveLlmConfig()?.model, "grok-3");
  } finally {
    for (const [key, value] of Object.entries(prev)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("dialogueEngineLabel names xAI, cloud, and builtin engines", () => {
  assert.equal(dialogueEngineLabel("xai"), "xAI Grok 对白");
  assert.equal(dialogueEngineLabel("openai"), "云端对白");
  assert.equal(dialogueEngineLabel("llm"), "云端对白");
  assert.equal(dialogueEngineLabel("builtin"), "内置对白");
  assert.equal(dialogueEngineLabel(null), "内置对白");
});
