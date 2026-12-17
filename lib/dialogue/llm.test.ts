import assert from "node:assert/strict";
import test from "node:test";
import { openAiChatUrl } from "./llm.ts";

test("chat url accepts origin, v1, or a full path", () => {
  assert.equal(openAiChatUrl("https://api.openai.com"), "https://api.openai.com/v1/chat/completions");
  assert.equal(openAiChatUrl("https://example.com/v1/"), "https://example.com/v1/chat/completions");
  assert.equal(openAiChatUrl("https://example.com/v1/chat/completions"), "https://example.com/v1/chat/completions");
});
