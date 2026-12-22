import { databaseConfigured, env, parseCustomProviders, type Env } from "../config/env.js";
import { query } from "../db/pool.js";
import { executeAnthropic } from "./adapters/anthropic.js";
import { executeCohere } from "./adapters/cohere.js";
import { executeGemini, executeGeminiStream } from "./adapters/gemini.js";
import { executeOpenAICompatible } from "./adapters/openaiCompatible.js";
import { BUILTIN_PROVIDERS } from "./catalog.js";
import type {
  AICapability,
  AICompletionRequest,
  AICompletionResult,
  ProviderDefinition,
  ProviderExecutor,
  ProviderStreamExecutor,
  ProviderHealth,
  ProviderProtocol,
} from "./types.js";

interface RuntimeProvider {
  def: ProviderDefinition;
  keys: string[];
  keyCursor: number;
  cooldownUntil: number | null;
  requests: number;
  successes: number;
  failures: number;
  rateLimits: number;
  totalLatencyMs: number;
  lastError: string | null;
  lastUsedAt: string | null;
}

const EXECUTORS: Partial<Record<ProviderProtocol, ProviderExecutor>> = {
  "openai-compatible": executeOpenAICompatible,
  gemini: executeGemini,
  anthropic: executeAnthropic,
  cohere: executeCohere,
};

const STREAM_EXECUTORS: Partial<Record<ProviderProtocol, ProviderStreamExecutor>> = {
  gemini: executeGeminiStream,
};

function splitKeys(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
}

export class NoAIProviderAvailableError extends Error {
  constructor(message = "No AI provider is currently configured or available.") {
    super(message);
    this.name = "NoAIProviderAvailableError";
  }
}

export class AIProviderRegistry {
  private providers = new Map<string, RuntimeProvider>();
  private customExecutors = new Map<string, ProviderExecutor>();
  private cooldownMs: number;
  private defaultTimeoutMs: number;
  private maxTotalTimeMs: number;

  constructor(envSource: Env = env) {
    this.cooldownMs = envSource.AI_COOLDOWN_MS;
    this.defaultTimeoutMs = envSource.AI_DEFAULT_TIMEOUT_MS;
    this.maxTotalTimeMs = envSource.AI_MAX_TOTAL_TIME_MS ?? 50000;

    for (const def of BUILTIN_PROVIDERS) {
      const rawKey = envSource[def.envKey as keyof Env] as string | undefined;
      const modelOverride =
        def.id === "gemini"
          ? envSource.GEMINI_MODEL?.trim()
          : def.id === "xai"
            ? envSource.XAI_MODEL?.trim()
            : undefined;
      const resolvedDef = modelOverride ? { ...def, defaultModel: modelOverride } : def;
      this.registerProvider(resolvedDef, splitKeys(rawKey));
    }

    for (const custom of parseCustomProviders(envSource.CUSTOM_AI_PROVIDERS)) {
      this.registerProvider(
        {
          id: custom.id,
          name: custom.name,
          protocol: "openai-compatible",
          envKey: "CUSTOM_AI_PROVIDERS",
          baseUrl: custom.baseUrl,
          defaultModel: custom.model,
          capabilities: custom.capabilities,
          priority: custom.priority ?? 5,
        },
        splitKeys(custom.apiKey),
      );
    }
  }

  /** Register or update a provider without touching any agent code. */
  registerProvider(def: ProviderDefinition, keys: string[], customExecutor?: ProviderExecutor): void {
    this.providers.set(def.id, {
      def,
      keys,
      keyCursor: 0,
      cooldownUntil: null,
      requests: 0,
      successes: 0,
      failures: 0,
      rateLimits: 0,
      totalLatencyMs: 0,
      lastError: null,
      lastUsedAt: null,
    });
    if (customExecutor) {
      this.customExecutors.set(def.id, customExecutor);
    }
  }

  /** Automatically organises all registered providers by capability. */
  getCapabilityMatrix(): Record<AICapability, ProviderHealth[]> {
    const matrix: Record<AICapability, ProviderHealth[]> = {
      chat: [],
      reasoning: [],
      structured_json: [],
      fast: [],
      vision: [],
      embeddings: [],
      search: [],
      audio: [],
      image: [],
    };
    for (const entry of this.providers.values()) {
      const health = this.toHealth(entry);
      for (const cap of entry.def.capabilities) {
        matrix[cap].push(health);
      }
    }
    for (const cap of Object.keys(matrix) as AICapability[]) {
      matrix[cap].sort((a, b) => a.priority - b.priority);
    }
    return matrix;
  }

  listHealth(): ProviderHealth[] {
    return Array.from(this.providers.values())
      .map((p) => this.toHealth(p))
      .sort((a, b) => a.priority - b.priority);
  }

  hasAnyConfigured(capability?: AICapability): boolean {
    for (const entry of this.providers.values()) {
      if (entry.keys.length === 0) continue;
      if (!capability || entry.def.capabilities.includes(capability)) return true;
    }
    return false;
  }

  /** Selects ordered candidate providers for a given capability and optional preference list. */
  selectCandidates(capability: AICapability, preferredProviders?: string[]): RuntimeProvider[] {
    const now = Date.now();
    const eligible: RuntimeProvider[] = [];

    for (const entry of this.providers.values()) {
      if (entry.keys.length === 0) continue;
      if (!entry.def.capabilities.includes(capability)) continue;
      if (entry.cooldownUntil && entry.cooldownUntil > now) continue;
      const executor = this.customExecutors.get(entry.def.id) ?? EXECUTORS[entry.def.protocol];
      if (!executor) continue;
      eligible.push(entry);
    }

    eligible.sort((a, b) => {
      const aPref = preferredProviders?.indexOf(a.def.id) ?? -1;
      const bPref = preferredProviders?.indexOf(b.def.id) ?? -1;
      if (aPref !== -1 && bPref !== -1) return aPref - bPref;
      if (aPref !== -1) return -1;
      if (bPref !== -1) return 1;
      return a.def.priority - b.def.priority;
    });

    return eligible;
  }

  /** Executes an AI completion with automatic provider fallback, key rotation, and usage tracking. */
  async complete(req: AICompletionRequest): Promise<AICompletionResult> {
    let candidates = this.selectCandidates(req.capability, req.preferredProviders);
    if (candidates.length === 0 && req.capability !== "chat") {
      // Fallback to general chat providers if no specialized capability provider is configured
      candidates = this.selectCandidates("chat", req.preferredProviders);
    }

    if (candidates.length === 0) {
      throw new NoAIProviderAvailableError(
        `No configured AI provider supports capability "${req.capability}". Add an API key in server/.env.`,
      );
    }

    const errors: string[] = [];
    const deadline = Date.now() + this.maxTotalTimeMs;

    for (const candidate of candidates) {
      const remainingMs = deadline - Date.now();
      if (remainingMs < 1000) {
        errors.push("total AI orchestrator budget exhausted");
        break;
      }

      const executor = this.customExecutors.get(candidate.def.id) ?? EXECUTORS[candidate.def.protocol];
      if (!executor) continue;

      const apiKey = candidate.keys[candidate.keyCursor % candidate.keys.length];
      candidate.keyCursor = (candidate.keyCursor + 1) % candidate.keys.length;

      const start = Date.now();
      candidate.requests += 1;
      candidate.lastUsedAt = new Date().toISOString();

      try {
        const out = await executor(candidate.def, apiKey, {
          ...req,
          timeoutMs: Math.min(req.timeoutMs ?? this.defaultTimeoutMs, remainingMs),
        });
        const latencyMs = Date.now() - start;
        const usedModel = out.model ?? candidate.def.defaultModel;
        candidate.successes += 1;
        candidate.totalLatencyMs += latencyMs;
        candidate.cooldownUntil = null;
        candidate.lastError = null;

        void this.recordUsage(candidate.def.id, usedModel, req.capability, "success", latencyMs, out.tokensIn, out.tokensOut);

        return {
          text: out.text,
          providerId: candidate.def.id,
          model: usedModel,
          latencyMs,
          tokensIn: out.tokensIn,
          tokensOut: out.tokensOut,
        };
      } catch (err) {
        const latencyMs = Date.now() - start;
        const status = (err as { status?: number }).status;
        const message = err instanceof Error ? err.message : String(err);

        candidate.failures += 1;
        candidate.lastError = message;

        if (status === 429 || status === 503) {
          candidate.rateLimits += 1;
          if (candidates.length > 1) {
            candidate.cooldownUntil = Date.now() + this.cooldownMs;
          }
        } else if ((status === 401 || status === 403) && candidates.length > 1) {
          candidate.cooldownUntil = Date.now() + this.cooldownMs * 5;
        }

        void this.recordUsage(
          candidate.def.id,
          candidate.def.defaultModel,
          req.capability,
          status === 429 ? "rate_limited" : "error",
          latencyMs,
          0,
          0,
          message,
        );

        errors.push(`${candidate.def.id}: ${message}`);
      }
    }

    throw new Error(`All candidate AI providers failed: ${errors.join(" | ")}`);
  }

  /** Streams tokens from providers that support a native streaming protocol. */
  async completeStream(
    req: AICompletionRequest,
    onChunk: (chunk: string) => void,
    signal?: AbortSignal,
  ): Promise<AICompletionResult> {
    const candidates = this.selectCandidates(req.capability, req.preferredProviders);
    if (candidates.length === 0) {
      throw new NoAIProviderAvailableError(
        `No configured AI provider supports capability "${req.capability}". Add an API key in server/.env.`,
      );
    }

    const streamingErrors: string[] = [];
    for (const candidate of candidates) {
      let streamExecutor = STREAM_EXECUTORS[candidate.def.protocol];
      if (!streamExecutor && candidate.def.protocol === "gemini") {
        streamExecutor = executeGeminiStream;
      }
      if (!streamExecutor) {
        streamingErrors.push(`${candidate.def.id}: protocol ${candidate.def.protocol} does not support native streaming`);
        continue;
      }
      const apiKey = candidate.keys[candidate.keyCursor % candidate.keys.length];
      candidate.keyCursor = (candidate.keyCursor + 1) % candidate.keys.length;
      const start = Date.now();
      candidate.requests += 1;
      candidate.lastUsedAt = new Date().toISOString();
      try {
        const out = await streamExecutor(candidate.def, apiKey, {
          ...req,
          timeoutMs: Math.min(req.timeoutMs ?? this.defaultTimeoutMs, this.maxTotalTimeMs),
        }, onChunk, signal);
        const latencyMs = Date.now() - start;
        candidate.successes += 1;
        candidate.totalLatencyMs += latencyMs;
        candidate.cooldownUntil = null;
        candidate.lastError = null;
        void this.recordUsage(candidate.def.id, out.model ?? candidate.def.defaultModel, req.capability, "success", latencyMs, out.tokensIn, out.tokensOut);
        return {
          text: out.text,
          providerId: candidate.def.id,
          model: out.model ?? candidate.def.defaultModel,
          latencyMs,
          tokensIn: out.tokensIn,
          tokensOut: out.tokensOut,
        };
      } catch (err) {
        if (signal?.aborted) throw err;
        const status = (err as { status?: number }).status;
        candidate.failures += 1;
        candidate.lastError = err instanceof Error ? err.message : String(err);
        streamingErrors.push(`${candidate.def.id}: ${candidate.lastError}`);
        if (status === 429 || status === 503) candidate.cooldownUntil = Date.now() + this.cooldownMs;
      }
    }

    if (streamingErrors.length > 0) {
      throw new Error(`Native AI streaming failed: ${streamingErrors.join(" | ")}`);
    }
    throw new NoAIProviderAvailableError("No configured AI provider supports native streaming.");
  }

  private toHealth(p: RuntimeProvider): ProviderHealth {
    const now = Date.now();
    const configured = p.keys.length > 0;
    const inCooldown = Boolean(p.cooldownUntil && p.cooldownUntil > now);
    return {
      id: p.def.id,
      name: p.def.name,
      protocol: p.def.protocol,
      configured,
      keyCount: p.keys.length,
      available: configured && !inCooldown,
      cooldownUntil: inCooldown ? p.cooldownUntil : null,
      capabilities: p.def.capabilities,
      defaultModel: p.def.defaultModel,
      priority: p.def.priority,
      stats: {
        requests: p.requests,
        successes: p.successes,
        failures: p.failures,
        rateLimits: p.rateLimits,
        avgLatencyMs: p.successes > 0 ? Math.round(p.totalLatencyMs / p.successes) : 0,
        lastError: p.lastError,
        lastUsedAt: p.lastUsedAt,
      },
    };
  }

  private async recordUsage(
    providerId: string,
    model: string,
    capability: AICapability,
    status: "success" | "error" | "rate_limited",
    latencyMs: number,
    tokensIn = 0,
    tokensOut = 0,
    errorMessage?: string,
  ): Promise<void> {
    if (!databaseConfigured || env.NODE_ENV === "test") return;
    try {
      await query(
        `INSERT INTO ai_provider_usage
          (provider_id, model, capability, status, latency_ms, tokens_in, tokens_out, error_message)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [providerId, model, capability, status, latencyMs, tokensIn, tokensOut, errorMessage ?? null],
      );
    } catch {
      // Never fail an AI request due to telemetry persistence
    }
  }
}

export const aiRegistry = new AIProviderRegistry();
