import type { AICompletionRequest, ProviderDefinition } from "../types.js";

const GEMINI_FREE_TIER_FALLBACKS = [
  "gemini-2.5-flash-lite",
  "gemini-2.5-flash",
  "gemini-3-flash-preview",
  "gemini-2.0-flash",
];

function isRetryableModelError(status: number): boolean {
  return status === 404 || status === 429 || status === 503;
}

export async function executeGemini(
  def: ProviderDefinition,
  apiKey: string,
  req: AICompletionRequest,
): Promise<{ text: string; tokensIn?: number; tokensOut?: number }> {
  const base = def.baseUrl.replace(/\/+$/, "");
  const models = [def.defaultModel, ...GEMINI_FREE_TIER_FALLBACKS.filter((m) => m !== def.defaultModel)];

  const systemParts = req.messages
    .filter((m) => m.role === "system")
    .map((m) => ({ text: m.content }));

  const contents = req.messages
    .filter((m) => m.role !== "system")
    .map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

  const body: Record<string, unknown> = {
    contents,
    generationConfig: {
      temperature: req.temperature ?? 0.4,
      maxOutputTokens: req.maxTokens ?? 1400,
      ...(req.jsonMode ? { responseMimeType: "application/json" } : {}),
    },
  };

  if (systemParts.length > 0) {
    body.systemInstruction = { parts: systemParts };
  }

  const totalBudgetMs = req.timeoutMs ?? 25000;
  const deadline = Date.now() + totalBudgetMs;
  let lastError: (Error & { status?: number }) | null = null;

  for (const model of models) {
    const remainingMs = deadline - Date.now();
    if (remainingMs < 1500) break;

    const url = `${base}/models/${model}:generateContent`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), remainingMs);

    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        const err = new Error(`gemini (${model}) HTTP ${res.status}: ${errText.slice(0, 200)}`) as Error & {
          status?: number;
        };
        err.status = res.status;
        lastError = err;
        if (isRetryableModelError(res.status)) continue;
        throw err;
      }

      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
      };

      const text =
        data.candidates?.[0]?.content?.parts
          ?.map((p) => p.text ?? "")
          .join("")
          .trim() ?? "";

      if (!text) throw new Error(`gemini (${model}) returned empty completion`);

      return {
        text,
        tokensIn: data.usageMetadata?.promptTokenCount,
        tokensOut: data.usageMetadata?.candidatesTokenCount,
      };
    } catch (err) {
      const typedErr = (err instanceof Error ? err : new Error(String(err))) as Error & { status?: number };
      lastError = typedErr;
      if (typedErr.status && !isRetryableModelError(typedErr.status)) {
        throw typedErr;
      }
      if (typedErr.name === "AbortError") throw typedErr;
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError ?? new Error("gemini failed across all configured models");
}
