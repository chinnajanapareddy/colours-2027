import type { AICompletionRequest, ProviderDefinition } from "../types.js";

export async function executeGeminiStream(
  def: ProviderDefinition,
  apiKey: string,
  req: AICompletionRequest,
  onChunk: (chunk: string) => void,
  signal?: AbortSignal,
): Promise<{ text: string; model?: string; tokensIn?: number; tokensOut?: number }> {
  const base = def.baseUrl.replace(/\/+$/, "");
  const models = [def.defaultModel, ...GEMINI_FREE_TIER_FALLBACKS.filter((m) => m !== def.defaultModel)];
  const systemParts = req.messages.filter((m) => m.role === "system").map((m) => ({ text: m.content }));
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
      maxOutputTokens: Math.max(req.maxTokens ?? 8192, 8192),
      ...(req.jsonMode ? { responseMimeType: "application/json" } : {}),
    },
  };
  if (systemParts.length > 0) body.systemInstruction = { parts: systemParts };

  let lastError: (Error & { status?: number }) | null = null;
  for (const model of models) {
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    const controller = new AbortController();
    const onExternalAbort = () => controller.abort();
    signal?.addEventListener("abort", onExternalAbort, { once: true });
    const timer = setTimeout(() => controller.abort(), req.timeoutMs ?? 25000);

    try {
      const url = `${base}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        const err = new Error(`gemini HTTP ${response.status}: ${detail.slice(0, 500)}`) as Error & { status?: number };
        err.status = response.status;
        lastError = err;
        if (isRetryableModelError(response.status)) continue;
        throw err;
      }
      if (!response.body) throw new Error("gemini streaming response has no body");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let text = "";
      let tokensIn: number | undefined;
      let tokensOut: number | undefined;

      const consumeBlock = (block: string) => {
        for (const line of block.split(/\r?\n/)) {
          if (!line.startsWith("data:")) continue;
          const raw = line.slice(5).trim();
          if (!raw || raw === "[DONE]") continue;
          try {
            const data = JSON.parse(raw) as {
              candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
              usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
            };
            const chunk = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
            if (chunk) {
              text += chunk;
              onChunk(chunk);
            }
            tokensIn = data.usageMetadata?.promptTokenCount ?? tokensIn;
            tokensOut = data.usageMetadata?.candidatesTokenCount ?? tokensOut;
          } catch {
            // Ignore malformed non-JSON keepalive lines; real JSON chunks remain valid.
          }
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split(/\r?\n\r?\n/);
        buffer = blocks.pop() ?? "";
        for (const block of blocks) consumeBlock(block);
      }
      buffer += decoder.decode();
      if (buffer.trim()) consumeBlock(buffer);
      if (!text.trim()) throw new Error("gemini returned an empty streaming completion");
      return { text: text.trim(), model, tokensIn, tokensOut };
    } catch (err) {
      const typedErr = err as Error & { status?: number };
      if (typedErr.name === "AbortError") throw typedErr;
      if (typedErr.status && !isRetryableModelError(typedErr.status)) throw typedErr;
      lastError = typedErr;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onExternalAbort);
    }
  }
  throw lastError ?? new Error("gemini streaming failed across all configured models");
}

const GEMINI_FREE_TIER_FALLBACKS = [
  "gemini-3-flash-preview",
  "gemini-flash-latest",
];

function isRetryableModelError(status: number): boolean {
  return status === 404 || status === 429 || status === 503;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function executeGemini(
  def: ProviderDefinition,
  apiKey: string,
  req: AICompletionRequest,
): Promise<{ text: string; model?: string; tokensIn?: number; tokensOut?: number }> {
  const base = def.baseUrl.replace(/\/+$/, "");
  const primaryPass = [def.defaultModel, ...GEMINI_FREE_TIER_FALLBACKS.filter((m) => m !== def.defaultModel)];
  const notFoundModels = new Set<string>();

  const systemParts = req.messages
    .filter((m) => m.role === "system")
    .map((m) => ({ text: m.content }));

  const contents = req.messages
    .filter((m) => m.role !== "system")
    .map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

  const bodyBase: Record<string, unknown> = {
    contents,
  };

  if (systemParts.length > 0) {
    bodyBase.systemInstruction = { parts: systemParts };
  }

  const totalBudgetMs = req.timeoutMs ?? 25000;
  const deadline = Date.now() + totalBudgetMs;
  let lastError: (Error & { status?: number }) | null = null;
  let lastStatus: number | undefined;
  const modelErrors: string[] = [];

  const attemptModels = async (modelList: string[]): Promise<{ text: string; model?: string; tokensIn?: number; tokensOut?: number } | null> => {
    for (const model of modelList) {
      if (notFoundModels.has(model)) continue;
      const remainingMs = deadline - Date.now();
      if (remainingMs < 2000) break;

      const attemptTimeoutMs = modelList.length > 1 ? Math.min(18000, remainingMs) : remainingMs;
      const url = `${base}/models/${model}:generateContent`;
      const generationConfig: Record<string, unknown> = {
        temperature: req.temperature ?? 0.4,
        maxOutputTokens: Math.max(req.maxTokens ?? 8192, 8192),
        ...(req.jsonMode ? { responseMimeType: "application/json" } : {}),
        ...(model.startsWith("gemini-2.5") || model.startsWith("gemini-3") ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
      };
      const body = { ...bodyBase, generationConfig };

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), attemptTimeoutMs);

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
          const summary = `${model} HTTP ${res.status}: ${errText.replace(/\s+/g, " ").slice(0, 140)}`;
          modelErrors.push(summary);
          const err = new Error(`gemini ${summary}`) as Error & { status?: number };
          err.status = res.status;
          lastError = err;
          lastStatus = res.status;
          if (res.status === 404) notFoundModels.add(model);
          if (isRetryableModelError(res.status)) continue;
          throw err;
        }

        const data = (await res.json()) as {
          candidates?: Array<{
            finishReason?: string;
            content?: { parts?: Array<{ text?: string }> };
          }>;
          usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
        };

        const candidate = data.candidates?.[0];
        const text =
          candidate?.content?.parts
            ?.map((p) => p.text ?? "")
            .join("")
            .trim() ?? "";

        if (!text) {
          modelErrors.push(`${model}: empty completion`);
          throw new Error(`gemini (${model}) returned empty completion`);
        }

        if (req.jsonMode && candidate?.finishReason === "MAX_TOKENS" && !text.endsWith("}") && !text.endsWith("]")) {
          modelErrors.push(`${model}: truncated JSON at MAX_TOKENS`);
          lastError = new Error(`gemini (${model}) truncated JSON response at MAX_TOKENS`);
          continue;
        }

        return {
          text,
          model,
          tokensIn: data.usageMetadata?.promptTokenCount,
          tokensOut: data.usageMetadata?.candidatesTokenCount,
        };
      } catch (err) {
        const typedErr = (err instanceof Error ? err : new Error(String(err))) as Error & { status?: number };
        lastError = typedErr;
        if (typedErr.status) lastStatus = typedErr.status;
        if (typedErr.status && !isRetryableModelError(typedErr.status)) {
          throw typedErr;
        }
        if (!typedErr.status) {
          modelErrors.push(`${model}: ${typedErr.name === "AbortError" ? "timeout" : typedErr.message}`);
        }
      } finally {
        clearTimeout(timer);
      }
    }
    return null;
  };

  const firstTry = await attemptModels(primaryPass);
  if (firstTry) return firstTry;

  // Brief backoff & second pass on active models if transient 503/429 spikes hit
  const retryableModels = primaryPass.filter((m) => !notFoundModels.has(m)).slice(0, 2);
  if (retryableModels.length > 0 && deadline - Date.now() >= 3500) {
    await sleep(600);
    const secondTry = await attemptModels(retryableModels);
    if (secondTry) return secondTry;
  }

  if (modelErrors.length > 0) {
    const err = new Error(`gemini failed across models [${modelErrors.join(" | ")}]`) as Error & {
      status?: number;
    };
    err.status = lastStatus;
    throw err;
  }
  throw lastError ?? new Error("gemini failed across all configured models");
}
