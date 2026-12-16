import { describe, expect, it } from "vitest";
import { AIOrchestrator } from "../src/ai/orchestrator.js";
import { AIProviderRegistry } from "../src/ai/registry.js";
import { loadEnv } from "../src/config/env.js";

describe("AIOrchestrator", () => {
  it("runs chat/recommend/map agents and filters out hallucinated stall IDs", async () => {
    const registry = new AIProviderRegistry(loadEnv({ NODE_ENV: "test" }));
    registry.registerProvider(
      {
        id: "mock-llm",
        name: "Mock LLM",
        protocol: "openai-compatible",
        envKey: "GEMINI_API_KEY",
        baseUrl: "https://example.invalid",
        defaultModel: "mock-flash",
        capabilities: ["chat", "reasoning", "structured_json", "fast"],
        priority: 1,
      },
      ["test-key"],
      async () => ({
        text: JSON.stringify({
          reply: "Try Kulhad Masala Chai at Chai Adda!",
          stallIds: ["chai-adda", "nonexistent-stall"],
          dishIds: ["chai-adda-1", "fake-dish"],
        }),
      }),
    );

    const orchestrator = new AIOrchestrator(registry);
    const out = await orchestrator.runAgent({
      agent: "recommend",
      message: "Suggest chai under ₹50",
      history: [],
      context: { budget: 50, diet: "veg" },
    });

    expect(out.reply).toContain("Chai Adda");
    expect(out.stallIds).toEqual(["chai-adda"]);
    expect(out.dishIds).toEqual(["chai-adda-1"]);
    expect(out.meta?.providerId).toBe("mock-llm");
  });

  it("builds a validated DayPlanReply from structured JSON", async () => {
    const registry = new AIProviderRegistry(loadEnv({ NODE_ENV: "test" }));
    registry.registerProvider(
      {
        id: "mock-planner",
        name: "Mock Planner",
        protocol: "openai-compatible",
        envKey: "OPENAI_API_KEY",
        baseUrl: "https://example.invalid",
        defaultModel: "mock-gpt",
        capabilities: ["chat", "structured_json"],
        priority: 1,
      },
      ["test-key"],
      async () => ({
        text: JSON.stringify({
          summary: "Evening food crawl",
          items: [
            {
              time: "17:00",
              activity: "Snack break",
              stallId: "momo-mandala",
              dishName: "Steamed Veg Momos",
              costPerPerson: 90,
              durationMin: 30,
              offerId: "momo-bogo",
            },
            {
              time: "18:00",
              activity: "Invalid stop",
              stallId: "hallucinated-stall",
              durationMin: 30,
            },
          ],
        }),
      }),
    );

    const orchestrator = new AIOrchestrator(registry);
    const plan = await orchestrator.runDayPlan({
      date: "2027-01-07",
      arrive: "17:00",
      depart: "21:00",
      budgetPerPerson: 400,
      groupSize: 2,
      diet: "veg",
      foodPreferences: ["momos"],
      activityPreferences: ["offers"],
    });

    expect(plan.summary).toBe("Evening food crawl");
    expect(plan.items).toHaveLength(1);
    expect(plan.items[0].stallId).toBe("momo-mandala");
    expect(plan.items[0].offerId).toBe("momo-bogo");
  });

  it("resolves verified stall names and top-level arrays in DayPlanReply", async () => {
    const registry = new AIProviderRegistry(loadEnv({ NODE_ENV: "test" }));
    registry.registerProvider(
      {
        id: "mock-array-planner",
        name: "Mock Array Planner",
        protocol: "openai-compatible",
        envKey: "GEMINI_API_KEY",
        baseUrl: "https://example.invalid",
        defaultModel: "mock-gemini",
        capabilities: ["chat", "structured_json"],
        priority: 1,
      },
      ["test-key"],
      async () => ({
        text: JSON.stringify([
          {
            time: "17:30",
            activity: "Tea break",
            stallId: "Chai Adda",
            dishName: "Kulhad Masala Chai",
            durationMin: 30,
          },
          {
            time: "18:30",
            activity: "Invalid stop",
            stallId: "Not A Real Stall",
            durationMin: 30,
          },
        ]),
      }),
    );

    const orchestrator = new AIOrchestrator(registry);
    const plan = await orchestrator.runDayPlan({
      date: "2027-01-07",
      arrive: "17:00",
      depart: "21:00",
      budgetPerPerson: 300,
      groupSize: 1,
      diet: "veg",
      foodPreferences: ["chai"],
      activityPreferences: ["snacks"],
    });

    expect(plan.items).toHaveLength(1);
    expect(plan.items[0].stallId).toBe("chai-adda");
  });
});
