import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  createProvider,
  createDefaultProvider,
  AIProviderConfigSchema,
} from "@/lib/ai/provider";

describe("AIProviderConfigSchema", () => {
  it("validates openai-compatible config and applies defaults", () => {
    const parsed = AIProviderConfigSchema.parse({
      provider: "openai-compatible",
      baseUrl: "https://api.groq.com/openai",
      apiKey: "test-key",
      model: "llama-3.3-70b-versatile",
    });

    expect(parsed.provider).toBe("openai-compatible");
    expect(parsed.timeoutMs).toBe(60_000);
    if (parsed.provider === "openai-compatible") {
      expect(parsed.maxRetries).toBe(2);
    }
  });

  it("validates ollama config and applies default baseUrl", () => {
    const parsed = AIProviderConfigSchema.parse({
      provider: "ollama",
      model: "llama3.2",
    });

    expect(parsed.provider).toBe("ollama");
    expect(parsed.baseUrl).toBe("http://localhost:11434");
    expect(parsed.timeoutMs).toBe(120_000);
  });

  it("rejects invalid URLs", () => {
    const result = AIProviderConfigSchema.safeParse({
      provider: "openai-compatible",
      baseUrl: "not-a-url",
      apiKey: "test",
      model: "gpt-4o",
    });
    expect(result.success).toBe(false);
  });
});

describe("createProvider", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("infers friendly provider names from baseUrl", () => {
    expect(
      createProvider({
        provider: "openai-compatible",
        baseUrl: "https://api.groq.com/openai",
        apiKey: "k",
        model: "m",
      }).name
    ).toBe("Groq");

    expect(
      createProvider({
        provider: "openai-compatible",
        baseUrl: "https://api.openai.com",
        apiKey: "k",
        model: "m",
      }).name
    ).toBe("OpenAI");

    expect(
      createProvider({
        provider: "openai-compatible",
        baseUrl: "https://api.deepseek.com",
        apiKey: "k",
        model: "m",
      }).name
    ).toBe("DeepSeek");

    expect(
      createProvider({
        provider: "openai-compatible",
        baseUrl: "http://localhost:8000",
        apiKey: "k",
        model: "m",
      }).name
    ).toBe("Custom");
  });

  it("completes chat via OpenAI-compatible endpoint", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: "Hello from mock" } }],
        model: "gpt-4o-mini",
        usage: { prompt_tokens: 10, completion_tokens: 4 },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const provider = createProvider({
      provider: "openai-compatible",
      baseUrl: "https://api.openai.com/v1/",
      apiKey: "secret-key",
      model: "gpt-4o-mini",
    });

    const result = await provider.complete({
      messages: [{ role: "user", content: "Hi" }],
    });

    expect(result.content).toBe("Hello from mock");
    expect(result.promptTokens).toBe(10);
    expect(result.completionTokens).toBe(4);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.openai.com/v1/chat/completions",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("tests Ollama connection against /api/tags", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        models: [{ name: "llama3.2" }],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const provider = createProvider({
      provider: "ollama",
      model: "llama3.2",
    });

    const status = await provider.testConnection();
    expect(status.ok).toBe(true);
    expect(status.error).toBeUndefined();
  });

  it("reports missing Ollama model cleanly", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        models: [{ name: "mistral" }],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const provider = createProvider({
      provider: "ollama",
      model: "llama3.2",
    });

    const status = await provider.testConnection();
    expect(status.ok).toBe(false);
    expect(status.error).toContain("not found in Ollama");
  });
});

describe("createDefaultProvider", () => {
  const envBackup = { ...process.env };

  beforeEach(() => {
    delete process.env.OLLAMA_MODEL;
    delete process.env.OLLAMA_BASE_URL;
    delete process.env.AI_BASE_URL;
    delete process.env.AI_API_KEY;
    delete process.env.AI_MODEL;
    delete process.env.GROQ_API_KEY;
    delete process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_MODEL;
  });

  afterEach(() => {
    process.env = { ...envBackup };
  });

  it("prioritizes OLLAMA_MODEL when set", () => {
    process.env.OLLAMA_MODEL = "qwen2.5:7b";
    process.env.GROQ_API_KEY = "groq-key";

    const provider = createDefaultProvider();
    expect(provider.name).toBe("Ollama");
    expect(provider.model).toBe("qwen2.5:7b");
  });

  it("uses AI_BASE_URL when OLLAMA_MODEL is unset", () => {
    process.env.AI_BASE_URL = "http://localhost:8000/v1";
    process.env.AI_MODEL = "custom-vllm";

    const provider = createDefaultProvider();
    expect(provider.name).toBe("Custom");
    expect(provider.model).toBe("custom-vllm");
  });

  it("falls back to GROQ_API_KEY", () => {
    process.env.GROQ_API_KEY = "gsk_test";
    const provider = createDefaultProvider();
    expect(provider.name).toBe("Groq");
  });

  it("falls back to OPENAI_API_KEY", () => {
    process.env.OPENAI_API_KEY = "sk-test";
    const provider = createDefaultProvider();
    expect(provider.name).toBe("OpenAI");
  });

  it("throws when no provider env var is configured", () => {
    expect(() => createDefaultProvider()).toThrow("No AI provider configured");
  });
});
