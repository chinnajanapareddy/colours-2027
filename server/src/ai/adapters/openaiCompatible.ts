import type { AICompletionRequest, ProviderDefinition } from "../types.js";

/**
 * Shared adapter for all OpenAI-compatible Chat Completions providers:
 * OpenAI, Groq, OpenRouter, Together, Fireworks, DeepSeek, Perplexity, Mistral,
 * xAI, Cerebras, SambaNova, Lepton, Novita, DeepInfra, Hyperbolic, Nebius,
 * Chutes, NVIDIA NIM, HuggingFace, AI21, Zhipu, Qwen, Moonshot, Yi, Baichuan, Minimax, Ollama, etc.
 */
export async function executeOpenAICompatible(
  def: ProviderDefinition,
  apiKey: string,
  req: AICompletionRequest,
): Promise<{ text: string; tokensIn?: number; tokensOut?: number }> {
  const url = `${def.baseUrl.replace(/\/+$/, "")}/chat/completions`;
  const body: Record<string, unknown> = {
    model: def.defaultModel,
    messages: req.messages,
    temperature: req.temperature ?? 0.4,
    max_tokens: req.maxTokens ?? 1200,
  };

  if (req.jsonMode && def.capabilities.includes("structured_json")) {
    body.response_format = { type: "json_object" };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), req.timeoutMs ?? 25000);

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        ...(def.extraHeaders ?? {}),
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      const err = new Error(`${def.id} HTTP ${res.status}: ${errText.slice(0, 200)}`) as Error & { status?: number };
      err.status = res.status;
      throw err;
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };

    const text = data.choices?.[0]?.message?.content?.trim() ?? "";
    if (!text) {
      throw new Error(`${def.id} returned empty completion`);
    }

    return {
      text,
      tokensIn: data.usage?.prompt_tokens,
      tokensOut: data.usage?.completion_tokens,
    };
  } finally {
    clearTimeout(timer);
  }
}
