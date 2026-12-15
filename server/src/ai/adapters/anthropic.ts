import type { AICompletionRequest, ProviderDefinition } from "../types.js";

export async function executeAnthropic(
  def: ProviderDefinition,
  apiKey: string,
  req: AICompletionRequest,
): Promise<{ text: string; tokensIn?: number; tokensOut?: number }> {
  const url = `${def.baseUrl.replace(/\/+$/, "")}/messages`;
  const system = req.messages
    .filter((m) => m.role === "system")
    .map((m) => m.content)
    .join("\n\n");

  const messages = req.messages
    .filter((m) => m.role !== "system")
    .map((m) => ({ role: m.role, content: m.content }));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), req.timeoutMs ?? 25000);

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: def.defaultModel,
        max_tokens: req.maxTokens ?? 1400,
        temperature: req.temperature ?? 0.4,
        ...(system ? { system } : {}),
        messages,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      const err = new Error(`anthropic HTTP ${res.status}: ${errText.slice(0, 200)}`) as Error & { status?: number };
      err.status = res.status;
      throw err;
    }

    const data = (await res.json()) as {
      content?: Array<{ type: string; text?: string }>;
      usage?: { input_tokens?: number; output_tokens?: number };
    };

    const text =
      data.content
        ?.filter((c) => c.type === "text")
        .map((c) => c.text ?? "")
        .join("")
        .trim() ?? "";

    if (!text) throw new Error("anthropic returned empty completion");

    return {
      text,
      tokensIn: data.usage?.input_tokens,
      tokensOut: data.usage?.output_tokens,
    };
  } finally {
    clearTimeout(timer);
  }
}
