/**
 * Multi-Model Provider Architecture
 * ===================================
 * Provider-independent AI client abstraction for the Personal AI Brain.
 * 
 * Currently supported providers:
 * - OpenAI-compatible (Groq, vLLM, OpenAI, DeepSeek, etc.)
 * - Ollama (local models)
 * 
 * All providers implement the AIProvider interface.
 * The existing CareerPath app continues to use src/lib/groq/client.ts
 * directly — this abstraction is for the Personal AI Brain layer only.
 * 
 * Security:
 * - API keys are NEVER exposed to the client
 * - All provider calls are server-side only
 * - Treat all model responses as untrusted input
 */

import { z } from "zod";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export const ChatMessageSchema = z.object({
  role: z.enum(["system", "user", "assistant"]),
  content: z.string(),
});

export type ChatMessage = z.infer<typeof ChatMessageSchema>;

export const AIProviderConfigSchema = z.discriminatedUnion("provider", [
  z.object({
    provider: z.literal("openai-compatible"),
    baseUrl: z.string().url(),
    apiKey: z.string(),
    model: z.string(),
    timeoutMs: z.number().default(60_000),
    maxRetries: z.number().int().min(0).max(5).default(2),
  }),
  z.object({
    provider: z.literal("ollama"),
    baseUrl: z.string().url().default("http://localhost:11434"),
    model: z.string(),
    timeoutMs: z.number().default(120_000),
  }),
]);

export type AIProviderConfig = z.input<typeof AIProviderConfigSchema>;
export type ResolvedAIProviderConfig = z.output<typeof AIProviderConfigSchema>;

export interface ChatCompletionOptions {
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  stream?: boolean;
}

export interface ChatCompletionResult {
  content: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  latencyMs: number;
}

export interface StreamChunk {
  delta: string;
  done: boolean;
}

export interface AIProvider {
  readonly name: string;
  readonly model: string;
  complete(options: ChatCompletionOptions): Promise<ChatCompletionResult>;
  stream(options: ChatCompletionOptions): AsyncGenerator<StreamChunk>;
  testConnection(): Promise<{ ok: boolean; latencyMs: number; error?: string }>;
}


// ─────────────────────────────────────────────────────────────────────────────
// OpenAI-Compatible Provider (Groq, vLLM, OpenAI, DeepSeek)
// ─────────────────────────────────────────────────────────────────────────────

class OpenAICompatibleProvider implements AIProvider {
  readonly name: string;
  readonly model: string;
  private readonly config: Extract<ResolvedAIProviderConfig, { provider: "openai-compatible" }>;

  constructor(config: Extract<ResolvedAIProviderConfig, { provider: "openai-compatible" }>) {
    this.config = config;
    this.model = config.model;
    // Derive a friendly name from the base URL
    this.name = this.inferProviderName(config.baseUrl);
  }

  private inferProviderName(baseUrl: string): string {
    if (baseUrl.includes("groq.com")) return "Groq";
    if (baseUrl.includes("openai.com")) return "OpenAI";
    if (baseUrl.includes("deepseek.com")) return "DeepSeek";
    if (baseUrl.includes("anthropic.com")) return "Anthropic";
    if (baseUrl.includes("generativelanguage.googleapis.com")) return "Gemini";
    return "Custom";
  }

  private buildHeaders(): Record<string, string> {
    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${this.config.apiKey}`,
    };
  }

  private buildEndpoint(path: string): string {
    const base = this.config.baseUrl.replace(/\/+$/, "");
    return `${base}${path}`;
  }

  async complete(options: ChatCompletionOptions): Promise<ChatCompletionResult> {
    const start = Date.now();

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.config.timeoutMs);

    try {
      const response = await fetch(this.buildEndpoint("/chat/completions"), {
        method: "POST",
        headers: this.buildHeaders(),
        signal: controller.signal,
        body: JSON.stringify({
          model: this.model,
          messages: options.messages,
          temperature: options.temperature ?? 0.7,
          max_tokens: options.maxTokens ?? 2048,
          stream: false,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => "unknown error");
        throw new Error(`${this.name} API error ${response.status}: ${errorText}`);
      }

      const data = await response.json() as {
        choices: Array<{ message: { content: string } }>;
        model: string;
        usage?: { prompt_tokens: number; completion_tokens: number };
      };

      return {
        content: data.choices[0]?.message?.content ?? "",
        model: data.model ?? this.model,
        promptTokens: data.usage?.prompt_tokens ?? 0,
        completionTokens: data.usage?.completion_tokens ?? 0,
        latencyMs: Date.now() - start,
      };
    } finally {
      clearTimeout(timeout);
    }
  }

  async *stream(options: ChatCompletionOptions): AsyncGenerator<StreamChunk> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.config.timeoutMs);

    try {
      const response = await fetch(this.buildEndpoint("/chat/completions"), {
        method: "POST",
        headers: this.buildHeaders(),
        signal: controller.signal,
        body: JSON.stringify({
          model: this.model,
          messages: options.messages,
          temperature: options.temperature ?? 0.7,
          max_tokens: options.maxTokens ?? 2048,
          stream: true,
        }),
      });

      if (!response.ok || !response.body) {
        throw new Error(`${this.name} streaming error: ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || trimmed === "data: [DONE]") continue;
          if (!trimmed.startsWith("data: ")) continue;

          try {
            const json = JSON.parse(trimmed.slice(6)) as {
              choices: Array<{ delta?: { content?: string }; finish_reason?: string }>;
            };
            const delta = json.choices[0]?.delta?.content ?? "";
            const done = json.choices[0]?.finish_reason === "stop";
            yield { delta, done };
          } catch {
            // Malformed SSE chunk — skip
          }
        }
      }

      yield { delta: "", done: true };
    } finally {
      clearTimeout(timeout);
    }
  }

  async testConnection(): Promise<{ ok: boolean; latencyMs: number; error?: string }> {
    const start = Date.now();
    try {
      const result = await this.complete({
        messages: [{ role: "user", content: "Reply with 'ok' and nothing else." }],
        maxTokens: 10,
        temperature: 0,
      });
      return { ok: Boolean(result.content), latencyMs: Date.now() - start };
    } catch (error) {
      return {
        ok: false,
        latencyMs: Date.now() - start,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }
}


// ─────────────────────────────────────────────────────────────────────────────
// Ollama Provider (local models)
// ─────────────────────────────────────────────────────────────────────────────

class OllamaProvider implements AIProvider {
  readonly name = "Ollama";
  readonly model: string;
  private readonly config: Extract<ResolvedAIProviderConfig, { provider: "ollama" }>;

  constructor(config: Extract<ResolvedAIProviderConfig, { provider: "ollama" }>) {
    this.config = config;
    this.model = config.model;
  }

  async complete(options: ChatCompletionOptions): Promise<ChatCompletionResult> {
    const start = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.config.timeoutMs);

    try {
      const response = await fetch(`${this.config.baseUrl}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          model: this.model,
          messages: options.messages,
          stream: false,
          options: {
            temperature: options.temperature ?? 0.7,
            num_predict: options.maxTokens ?? 2048,
          },
        }),
      });

      if (!response.ok) {
        throw new Error(`Ollama error ${response.status}`);
      }

      const data = await response.json() as {
        message: { content: string };
        model: string;
        prompt_eval_count?: number;
        eval_count?: number;
      };

      return {
        content: data.message?.content ?? "",
        model: data.model ?? this.model,
        promptTokens: data.prompt_eval_count ?? 0,
        completionTokens: data.eval_count ?? 0,
        latencyMs: Date.now() - start,
      };
    } finally {
      clearTimeout(timeout);
    }
  }

  async *stream(options: ChatCompletionOptions): AsyncGenerator<StreamChunk> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.config.timeoutMs);

    try {
      const response = await fetch(`${this.config.baseUrl}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          model: this.model,
          messages: options.messages,
          stream: true,
        }),
      });

      if (!response.ok || !response.body) {
        throw new Error(`Ollama streaming error: ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const lines = decoder.decode(value).split("\n").filter(Boolean);
        for (const line of lines) {
          try {
            const json = JSON.parse(line) as {
              message?: { content?: string };
              done?: boolean;
            };
            yield {
              delta: json.message?.content ?? "",
              done: json.done ?? false,
            };
          } catch {
            // Malformed line — skip
          }
        }
      }

      yield { delta: "", done: true };
    } finally {
      clearTimeout(timeout);
    }
  }

  async testConnection(): Promise<{ ok: boolean; latencyMs: number; error?: string }> {
    const start = Date.now();
    try {
      const response = await fetch(`${this.config.baseUrl}/api/tags`, {
        signal: AbortSignal.timeout(5000),
      });
      const data = await response.json() as { models: Array<{ name: string }> };
      const hasModel = data.models?.some((m) => m.name === this.model);
      return {
        ok: response.ok && hasModel,
        latencyMs: Date.now() - start,
        error: hasModel ? undefined : `Model '${this.model}' not found in Ollama`,
      };
    } catch (error) {
      return {
        ok: false,
        latencyMs: Date.now() - start,
        error: error instanceof Error ? error.message : "Cannot connect to Ollama",
      };
    }
  }
}


// ─────────────────────────────────────────────────────────────────────────────
// Provider Factory
// ─────────────────────────────────────────────────────────────────────────────

export function createProvider(config: AIProviderConfig): AIProvider {
  const resolved = AIProviderConfigSchema.parse(config);
  switch (resolved.provider) {
    case "openai-compatible":
      return new OpenAICompatibleProvider(resolved);
    case "ollama":
      return new OllamaProvider(resolved);
    default: {
      // TypeScript exhaustive check
      const _exhaustive: never = resolved;
      throw new Error(`Unknown provider: ${(_exhaustive as ResolvedAIProviderConfig).provider}`);
    }
  }
}


// ─────────────────────────────────────────────────────────────────────────────
// Default Provider (from environment variables)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Create the default AI provider from environment variables.
 * 
 * Priority:
 * 1. Ollama (if OLLAMA_MODEL is set)
 * 2. AI_BASE_URL + AI_API_KEY (self-hosted vLLM)
 * 3. GROQ_API_KEY (Groq cloud)
 * 4. OPENAI_API_KEY (OpenAI)
 * 
 * This is SERVER-ONLY — never call from client components.
 */
export function createDefaultProvider(): AIProvider {
  // Ollama
  if (process.env.OLLAMA_MODEL) {
    return createProvider({
      provider: "ollama",
      baseUrl: process.env.OLLAMA_BASE_URL ?? "http://localhost:11434",
      model: process.env.OLLAMA_MODEL,
    });
  }

  // Self-hosted vLLM or OpenAI-compatible
  if (process.env.AI_BASE_URL) {
    return createProvider({
      provider: "openai-compatible",
      baseUrl: process.env.AI_BASE_URL.replace(/\/v1\/?$/, ""),
      apiKey: process.env.AI_API_KEY ?? "not-needed",
      model: process.env.AI_MODEL ?? "careerpath-ai",
      timeoutMs: Number(process.env.AI_TIMEOUT_MS) || 120_000,
    });
  }

  // Groq Cloud (default for CareerPath)
  if (process.env.GROQ_API_KEY) {
    return createProvider({
      provider: "openai-compatible",
      baseUrl: "https://api.groq.com/openai",
      apiKey: process.env.GROQ_API_KEY,
      model: process.env.AI_MODEL ?? "llama-3.3-70b-versatile",
      timeoutMs: Number(process.env.AI_TIMEOUT_MS) || 120_000,
    });
  }

  // OpenAI
  if (process.env.OPENAI_API_KEY) {
    return createProvider({
      provider: "openai-compatible",
      baseUrl: "https://api.openai.com",
      apiKey: process.env.OPENAI_API_KEY,
      model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
    });
  }

  throw new Error(
    "No AI provider configured. Set GROQ_API_KEY, AI_BASE_URL, OLLAMA_MODEL, or OPENAI_API_KEY."
  );
}
