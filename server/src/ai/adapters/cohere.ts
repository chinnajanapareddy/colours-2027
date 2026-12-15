import type { AICompletionRequest, ProviderDefinition } from "../types.js";

export async function executeCohere(
  def: ProviderDefinition,
  apiKey: string,
  req: AICompletionRequest,
): Promise<{ text: string; tokensIn?: number; tokensOut?: number }> {
  const url = `${def.baseUrl.replace(/\/+$/, "")}/chat`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), req.timeoutMs ?? 25000);

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: def.defaultModel,
        messages: req.messages,
        temperature: req.temperature ?? 0.4,
        max_tokens: req.maxTokens ?? 1200,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      const err = new Error(`cohere HTTP ${res.status}: ${errText.slice(0, 200)}`) as Error & { status?: number };
      err.status = res.status;
      throw err;
    }

    const data = (await res.json()) as {
      message?: { content?: Array<{ type?: string; text?: string }> };
      usage?: { tokens?: { input_tokens?: number; output_tokens?: number } };
    };

    const text = data.message?.content?.map((c) => c.text ?? "").join("").trim() ?? "";
    if (!text) throw new Error("cohere returned empty completion");

    return {
      text,
      tokensIn: data.usage?.tokens?.input_tokens,
      tokensOut: data.usage?.tokens?.output_tokens,
    };
  } finally {
    clearTimeout(timer);
  }
}
