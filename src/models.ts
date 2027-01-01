// Minimal OpenAI-compatible chat client (Node 22 global fetch). Works with
// OpenAI, any OpenAI-compatible gateway, or a local Ollama endpoint
// (LLM_BASE_URL=http://localhost:11434/v1) so the whole judge can run offline.

export interface ChatConfig {
  baseUrl: string; // e.g. https://api.openai.com/v1 or http://localhost:11434/v1
  apiKey?: string;
  model: string;
  temperature?: number;
  maxTokens?: number;
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export async function chatCompletion(
  cfg: ChatConfig,
  messages: ChatMessage[],
): Promise<string> {
  const url = `${cfg.baseUrl.replace(/\/$/, "")}/chat/completions`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(cfg.apiKey ? { authorization: `Bearer ${cfg.apiKey}` } : {}),
    },
    body: JSON.stringify({
      model: cfg.model,
      messages,
      temperature: cfg.temperature ?? 0,
      max_tokens: cfg.maxTokens ?? 300,
    }),
  });
  if (!res.ok) throw new Error(`chatCompletion ${res.status}: ${await res.text()}`);
  const data: any = await res.json();
  return (data?.choices?.[0]?.message?.content ?? "").toString().trim();
}
