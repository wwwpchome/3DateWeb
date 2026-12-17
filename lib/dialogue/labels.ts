export function dialogueEngineLabel(provider: "xai" | "openai" | "builtin" | "llm" | null | undefined): string {
  if (provider === "xai") return "xAI Grok 对白";
  if (provider === "openai" || provider === "llm") return "云端对白";
  return "内置对白";
}
