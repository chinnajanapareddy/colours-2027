import { afterEach, describe, expect, it, vi } from "vitest";
import { executeGeminiStream } from "../src/ai/adapters/gemini.js";

describe("Gemini native streaming", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("consumes SSE chunks and returns the assembled text", async () => {
    const sse = [
      'data: {"candidates":[{"content":{"parts":[{"text":"Hello"}]}}],"usageMetadata":{"promptTokenCount":8}}\n\n',
      'data: {"candidates":[{"content":{"parts":[{"text":" from Gemini"}]}}],"usageMetadata":{"candidatesTokenCount":4}}\n\n',
    ].join("");
    vi.stubGlobal("fetch", vi.fn(async () =>
      new Response(new Blob([sse]), {
        status: 200,
        headers: { "Content-Type": "text/event-stream" },
      }),
    ));

    const chunks: string[] = [];
    const result = await executeGeminiStream(
      {
        id: "gemini",
        name: "Google Gemini",
        protocol: "gemini",
        envKey: "GEMINI_API_KEY",
        baseUrl: "https://generativelanguage.googleapis.com/v1beta",
        defaultModel: "gemini-test",
        capabilities: ["chat"],
        priority: 10,
      },
      "test-key",
      { messages: [{ role: "user", content: "Hello" }], capability: "chat" },
      (chunk) => chunks.push(chunk),
    );

    expect(chunks).toEqual(["Hello", " from Gemini"]);
    expect(result.text).toBe("Hello from Gemini");
  });

  it("aborts a Gemini stream when the caller signal is cancelled", async () => {
    vi.stubGlobal("fetch", vi.fn((_url: string, init: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => {
          reject(new DOMException("Aborted", "AbortError"));
        });
      }),
    ));
    const controller = new AbortController();
    const pending = executeGeminiStream(
      {
        id: "gemini",
        name: "Google Gemini",
        protocol: "gemini",
        envKey: "GEMINI_API_KEY",
        baseUrl: "https://generativelanguage.googleapis.com/v1beta",
        defaultModel: "gemini-test",
        capabilities: ["chat"],
        priority: 10,
      },
      "test-key",
      { messages: [{ role: "user", content: "Hello" }], capability: "chat", timeoutMs: 5000 },
      () => {},
      controller.signal,
    );
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  });
});
