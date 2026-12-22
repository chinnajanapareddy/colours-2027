export type AICapability =
  | "chat"
  | "reasoning"
  | "structured_json"
  | "fast"
  | "vision"
  | "embeddings"
  | "search"
  | "audio"
  | "image";

export type ProviderProtocol =
  | "openai-compatible"
  | "gemini"
  | "anthropic"
  | "cohere"
  | "search-service"
  | "audio-service"
  | "image-service";

export interface AIMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface AICompletionRequest {
  messages: AIMessage[];
  capability: AICapability;
  jsonMode?: boolean;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  preferredProviders?: string[];
}

export interface AICompletionResult {
  text: string;
  providerId: string;
  model: string;
  latencyMs: number;
  tokensIn?: number;
  tokensOut?: number;
}

export interface ProviderDefinition {
  id: string;
  name: string;
  protocol: ProviderProtocol;
  envKey: string;
  baseUrl: string;
  defaultModel: string;
  capabilities: AICapability[];
  /** Lower number = higher priority when capabilities match. */
  priority: number;
  extraHeaders?: Record<string, string>;
}

export interface ProviderHealth {
  id: string;
  name: string;
  protocol: ProviderProtocol;
  configured: boolean;
  keyCount: number;
  available: boolean;
  cooldownUntil: number | null;
  capabilities: AICapability[];
  defaultModel: string;
  priority: number;
  stats: {
    requests: number;
    successes: number;
    failures: number;
    rateLimits: number;
    avgLatencyMs: number;
    lastError: string | null;
    lastUsedAt: string | null;
  };
}

export type ProviderExecutor = (
  def: ProviderDefinition,
  apiKey: string,
  req: AICompletionRequest,
) => Promise<{ text: string; model?: string; tokensIn?: number; tokensOut?: number }>;

export type ProviderStreamExecutor = (
  def: ProviderDefinition,
  apiKey: string,
  req: AICompletionRequest,
  onChunk: (chunk: string) => void,
  signal?: AbortSignal,
) => Promise<{ text: string; model?: string; tokensIn?: number; tokensOut?: number }>;
