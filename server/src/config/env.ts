import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load server/.env if present in non-test environments (never throws if absent; relies on process.env in prod)
if (process.env.NODE_ENV !== "test") {
  dotenv.config({ path: path.resolve(__dirname, "../../.env") });
}

const CustomProviderSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  baseUrl: z.string().url(),
  apiKey: z.string().min(1),
  model: z.string().min(1),
  capabilities: z.array(
    z.enum(["chat", "reasoning", "structured_json", "fast", "vision", "embeddings", "search", "audio", "image"]),
  ).min(1),
  priority: z.number().int().optional(),
});

const EnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),

  DATABASE_URL: z.string().default(""),
  SOURCE_SUPABASE_DATABASE_URL: z.string().default(""),
  SOURCE_SUPABASE_URL: z.string().default(""),
  CENTRAL_EVENTS_URL: z.string().url().default(
    "https://backend.digitalservices.adityauniversity.in/api/central-events?typeCode=COLORS&academicYear=2026-2027&limit=100",
  ),
  CENTRAL_EVENTS_ASSET_ORIGIN: z.string().url().default("https://colours.adityauniversity.in"),
  JWT_SECRET: z.string().default("change-me-local-only-change-before-production"),
  MEDIA_DIR: z.string().default("./uploads"),
  // Per client IP. Raise it if many visitors share one address (campus Wi-Fi).
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(120),
  // Largest story photo in MB. 0 keeps the current behaviour: no limit.
  STORY_MAX_UPLOAD_MB: z.coerce.number().int().nonnegative().default(0),
  PUBLIC_API_URL: z.string().default(""),
  ADMIN_INITIAL_EMAIL: z.string().default(""),
  ADMIN_INITIAL_PASSWORD: z.string().default(""),
  ADMIN_INITIAL_NAME: z.string().default("Festival Administrator"),

  FIREBASE_PROJECT_ID: z.string().default("colours-a7dce"),
  FIREBASE_CLIENT_EMAIL: z.string().optional(),
  FIREBASE_PRIVATE_KEY: z.string().optional(),
  FIREBASE_SERVICE_ACCOUNT_JSON: z.string().optional(),

  AI_DEFAULT_TIMEOUT_MS: z.coerce.number().int().positive().default(25000),
  AI_MAX_TOTAL_TIME_MS: z.coerce.number().int().positive().default(50000),
  AI_COOLDOWN_MS: z.coerce.number().int().nonnegative().default(60000),
  AI_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(20),
  AI_DAILY_LIMIT: z.coerce.number().int().positive().default(150),
  AI_GLOBAL_DAILY_LIMIT: z.coerce.number().int().positive().default(2000),

  // Flagship & General LLMs
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  ANTHROPIC_API_KEY: z.string().optional(),
  GROQ_API_KEY: z.string().optional(),
  OPENROUTER_API_KEY: z.string().optional(),
  MISTRAL_API_KEY: z.string().optional(),
  COHERE_API_KEY: z.string().optional(),
  DEEPSEEK_API_KEY: z.string().optional(),
  XAI_API_KEY: z.string().optional(),
  XAI_MODEL: z.string().optional(),
  PERPLEXITY_API_KEY: z.string().optional(),

  // Fast / Open-Weight Inference
  TOGETHER_API_KEY: z.string().optional(),
  FIREWORKS_API_KEY: z.string().optional(),
  CEREBRAS_API_KEY: z.string().optional(),
  SAMBANOVA_API_KEY: z.string().optional(),
  LEPTON_API_KEY: z.string().optional(),
  NOVITA_API_KEY: z.string().optional(),
  DEEPINFRA_API_KEY: z.string().optional(),
  HYPERBOLIC_API_KEY: z.string().optional(),
  NEBIUS_API_KEY: z.string().optional(),
  CHUTES_API_KEY: z.string().optional(),

  // Cloud & Enterprise AI
  NVIDIA_NIM_API_KEY: z.string().optional(),
  HUGGINGFACE_API_KEY: z.string().optional(),
  REPLICATE_API_TOKEN: z.string().optional(),
  AI21_API_KEY: z.string().optional(),
  ZHIPU_API_KEY: z.string().optional(),
  QWEN_DASHSCOPE_API_KEY: z.string().optional(),
  MOONSHOT_API_KEY: z.string().optional(),
  YI_API_KEY: z.string().optional(),
  BAICHUAN_API_KEY: z.string().optional(),
  MINIMAX_API_KEY: z.string().optional(),

  // Web Search / Grounding / RAG
  TAVILY_API_KEY: z.string().optional(),
  SERPER_API_KEY: z.string().optional(),
  EXA_API_KEY: z.string().optional(),
  BRAVE_SEARCH_API_KEY: z.string().optional(),
  JINA_API_KEY: z.string().optional(),

  // Speech, Audio & Media
  ELEVENLABS_API_KEY: z.string().optional(),
  DEEPGRAM_API_KEY: z.string().optional(),
  ASSEMBLYAI_API_KEY: z.string().optional(),
  STABILITY_API_KEY: z.string().optional(),
  FAL_API_KEY: z.string().optional(),

  CUSTOM_AI_PROVIDERS: z.string().optional(),
}).superRefine((config, ctx) => {
  if (config.NODE_ENV === "production") {
    if (!config.DATABASE_URL) {
      ctx.addIssue({ code: "custom", path: ["DATABASE_URL"], message: "DATABASE_URL is required in production." });
    }
    if (config.JWT_SECRET.length < 32 || /^change-me-|REPLACE/i.test(config.JWT_SECRET)) {
      ctx.addIssue({ code: "custom", path: ["JWT_SECRET"], message: "Set a unique JWT_SECRET of at least 32 characters." });
    }
    if (/REPLACE/.test(config.DATABASE_URL)) {
      ctx.addIssue({ code: "custom", path: ["DATABASE_URL"], message: "Replace the placeholder database password." });
    }
  }
});

export type Env = z.infer<typeof EnvSchema>;
export type CustomProviderInput = z.infer<typeof CustomProviderSchema>;

export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  return EnvSchema.parse(source);
}

export function parseCustomProviders(raw?: string): CustomProviderInput[] {
  if (!raw || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    const arr = Array.isArray(parsed) ? parsed : [parsed];
    return arr.map((item) => CustomProviderSchema.parse(item));
  } catch {
    return [];
  }
}

export const env = loadEnv();
export const databaseConfigured = Boolean(env.DATABASE_URL);
