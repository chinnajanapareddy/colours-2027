import { describe, expect, it } from "vitest";
import { AIProviderRegistry, NoAIProviderAvailableError } from "../src/ai/registry.js";
import { loadEnv } from "../src/config/env.js";

describe("AIProviderRegistry", () => {
  it("loads all 40 built-in providers and organises them by capability", () => {
    const registry = new AIProviderRegistry(loadEnv({ NODE_ENV: "test" }));
    const health = registry.listHealth();
    expect(health.length).toBe(40);
    expect(health.every((p) => !p.configured)).toBe(true);

    const matrix = registry.getCapabilityMatrix();
    expect(matrix.chat.length).toBeGreaterThan(15);
    expect(matrix.structured_json.length).toBeGreaterThan(5);
    expect(matrix.search.length).toBeGreaterThanOrEqual(5);
    expect(matrix.audio.length).toBeGreaterThanOrEqual(3);
    expect(matrix.image.length).toBeGreaterThanOrEqual(3);
  });

  it("supports multiple comma-separated keys, custom providers, and usage tracking", async () => {
    const env = loadEnv({
      NODE_ENV: "test",
      GEMINI_API_KEY: "key-a,key-b",
      CUSTOM_AI_PROVIDERS: JSON.stringify([
        {
          id: "custom-local",
          name: "Custom Local LLM",
          baseUrl: "http://localhost:11434/v1",
          apiKey: "local-key",
          model: "llama3.2",
          capabilities: ["chat", "fast"],
          priority: 1,
        },
      ]),
    });

    const registry = new AIProviderRegistry(env);
    const gemini = registry.listHealth().find((p) => p.id === "gemini");
    expect(gemini?.configured).toBe(true);
    expect(gemini?.keyCount).toBe(2);

    const custom = registry.listHealth().find((p) => p.id === "custom-local");
    expect(custom?.configured).toBe(true);
    expect(custom?.priority).toBe(1);
  });

  it("falls back to secondary provider when primary fails and puts primary on cooldown on 429", async () => {
    const registry = new AIProviderRegistry(loadEnv({ NODE_ENV: "test", AI_COOLDOWN_MS: "5000" }));
    const seenKeys: string[] = [];

    registry.registerProvider(
      {
        id: "primary-test",
        name: "Primary",
        protocol: "openai-compatible",
        envKey: "OPENAI_API_KEY",
        baseUrl: "https://example.invalid",
        defaultModel: "m1",
        capabilities: ["chat", "structured_json"],
        priority: 1,
      },
      ["p-key"],
      async () => {
        const err = new Error("Rate limited") as Error & { status?: number };
        err.status = 429;
        throw err;
      },
    );

    registry.registerProvider(
      {
        id: "backup-test",
        name: "Backup",
        protocol: "openai-compatible",
        envKey: "GROQ_API_KEY",
        baseUrl: "https://example.invalid",
        defaultModel: "m2",
        capabilities: ["chat", "structured_json"],
        priority: 2,
      },
      ["b-key-1", "b-key-2"],
      async (_def, apiKey) => {
        seenKeys.push(apiKey);
        return { text: '{"reply":"ok"}', tokensIn: 10, tokensOut: 5 };
      },
    );

    const res = await registry.complete({
      messages: [{ role: "user", content: "hi" }],
      capability: "structured_json",
    });

    expect(res.providerId).toBe("backup-test");
    expect(seenKeys).toEqual(["b-key-1"]);

    const primaryHealth = registry.listHealth().find((p) => p.id === "primary-test");
    expect(primaryHealth?.available).toBe(false);
    expect(primaryHealth?.stats.rateLimits).toBe(1);
  });

  it("throws NoAIProviderAvailableError when no provider is configured", async () => {
    const registry = new AIProviderRegistry(loadEnv({ NODE_ENV: "test" }));
    await expect(
      registry.complete({ messages: [{ role: "user", content: "hi" }], capability: "chat" }),
    ).rejects.toBeInstanceOf(NoAIProviderAvailableError);
  });

  it("supports configurable XAI_MODEL override while defaulting xai to grok-4.7", () => {
    const defaultReg = new AIProviderRegistry(loadEnv({ NODE_ENV: "test", XAI_API_KEY: "test-key" }));
    expect(defaultReg.listHealth().find((p) => p.id === "xai")?.defaultModel).toBe("grok-4.7");

    const customReg = new AIProviderRegistry(
      loadEnv({ NODE_ENV: "test", XAI_API_KEY: "test-key", XAI_MODEL: "grok-3-mini" }),
    );
    expect(customReg.listHealth().find((p) => p.id === "xai")?.defaultModel).toBe("grok-3-mini");
  });

  it("supports configurable GEMINI_MODEL override and defaults gemini to gemini-3.5-flash-lite", () => {
    const defaultReg = new AIProviderRegistry(loadEnv({ NODE_ENV: "test", GEMINI_API_KEY: "test-key" }));
    expect(defaultReg.listHealth().find((p) => p.id === "gemini")?.defaultModel).toBe("gemini-3.5-flash-lite");

    const customReg = new AIProviderRegistry(
      loadEnv({ NODE_ENV: "test", GEMINI_API_KEY: "test-key", GEMINI_MODEL: "gemini-2.5-flash" }),
    );
    expect(customReg.listHealth().find((p) => p.id === "gemini")?.defaultModel).toBe("gemini-2.5-flash");
  });
});
