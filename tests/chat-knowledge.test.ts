import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { retrieveKnowledgeForChat, searchKnowledge } from "@/lib/knowledge/search";
import { buildChatSystemPrompt, formatKnowledgeContext } from "@/lib/knowledge/chat-context";

// Mock Supabase, Groq, rate-limiter & logger for /api/chat route tests
const mockGetUser = vi.fn();
const mockGroqCreate = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
    createClient: vi.fn(async () => ({
        auth: { getUser: mockGetUser },
        from: () => ({
            select: () => ({
                eq: () => ({
                    single: async () => ({ data: null }),
                    order: () => ({ limit: () => ({ single: async () => ({ data: null }) }) }),
                    eq: async () => ({ count: 0 }),
                }),
            }),
        }),
    })),
}));

vi.mock("@/lib/groq/client", () => ({
    AI_MODEL: "test-model",
    groq: {
        chat: {
            completions: {
                create: (...args: unknown[]) => mockGroqCreate(...args),
            },
        },
    },
}));

vi.mock("@/lib/ai/limits", () => ({
    LIMITS: { AI_PER_MINUTE: 20 },
    rateLimit: () => ({ allowed: true }),
    acquireAiSlot: () => ({ acquired: true, release: () => {} }),
}));

vi.mock("@/lib/ai/identify", () => ({
    requestIdentifier: async () => "test-user",
    clientIp: () => "127.0.0.1",
}));

describe("Shared Knowledge Retrieval & Chat Context Integration", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.GROQ_API_KEY = "test-key";
    });

    it("retrieves relevant passages with source metadata for a technical question", async () => {
        const results = await retrieveKnowledgeForChat(
            "How does RAG chunking and retrieval work?"
        );

        expect(results.length).toBeGreaterThan(0);
        expect(results.length).toBeLessThanOrEqual(3);
        expect(results.some((r) => r.path === "technical/rag.md")).toBe(true);

        const ragDoc = results.find((r) => r.path === "technical/rag.md")!;
        expect(ragDoc.category).toBe("technical");
        expect(ragDoc.title).toContain("RAG");
        expect(ragDoc.excerpt.length).toBeGreaterThan(0);
        expect(ragDoc.excerpt.length).toBeLessThanOrEqual(505);
        expect(ragDoc.matchedTerms).toContain("rag");
    });

    it("respects maxResults and maxTotalChars limits to prevent prompt bloat", async () => {
        const results = await retrieveKnowledgeForChat(
            "Explain embeddings vector databases transformers tokenization LLM",
            { maxResults: 2, maxExcerptChars: 300, maxTotalChars: 550 }
        );

        expect(results.length).toBeLessThanOrEqual(2);
        const totalChars = results.reduce((sum, r) => sum + r.excerpt.length, 0);
        expect(totalChars).toBeLessThanOrEqual(600);
    });

    it("returns empty results for greetings or irrelevant queries and omits RAG block", async () => {
        const greetingResults = await retrieveKnowledgeForChat("hi hello thanks");
        expect(greetingResults).toEqual([]);

        const unrelatedResults = await retrieveKnowledgeForChat("xyzzy_nonexistent_token_999111");
        expect(unrelatedResults).toEqual([]);
        expect(formatKnowledgeContext(unrelatedResults)).toBe("");

        const prompt = buildChatSystemPrompt(
            { name: "Aarav", career: "Software Engineer" },
            unrelatedResults
        );
        expect(prompt).toContain("USER CONTEXT (Student Database Profile & Progress");
        expect(prompt).toContain("Aarav");
        expect(prompt).not.toContain("RETRIEVED KNOWLEDGE BASE PASSAGES");
    });

    it("handles missing or unreadable knowledge directory gracefully (failed retrieval)", async () => {
        const results = await retrieveKnowledgeForChat("How does RAG work?", {
            basePath: "D:/definitely_missing_knowledge_dir_12345",
        });
        expect(results).toEqual([]);

        const exactResults = await searchKnowledge("RAG", {
            basePath: "D:/definitely_missing_knowledge_dir_12345",
        });
        expect(exactResults).toEqual([]);
    });

    it("injects retrieved passages with source metadata separated from user DB context", async () => {
        const passages = await retrieveKnowledgeForChat("How does RAG chunking work?");
        const prompt = buildChatSystemPrompt(
            {
                name: "Priya",
                career: "Data Scientist",
                readinessScore: 78,
            },
            passages
        );

        expect(prompt).toContain("--- USER CONTEXT (Student Database Profile & Progress — Private to This User) ---");
        expect(prompt).toContain("Priya");
        expect(prompt).toContain("Data Scientist");
        expect(prompt).toContain("--- RETRIEVED KNOWLEDGE BASE PASSAGES (Shared Reference Docs — NOT Student DB Data) ---");
        expect(prompt).toContain("Source: technical/rag.md");
        expect(prompt).toContain("Category: technical");
    });

    it("POST /api/chat returns 401 before Groq, RAG, or AI slot when unauthenticated", async () => {
        mockGetUser.mockResolvedValue({ data: { user: null } });
        const searchMod = await import("@/lib/knowledge/search");
        const retrievalSpy = vi.spyOn(searchMod, "retrieveKnowledgeForChat");

        const { POST } = await import("@/app/api/chat/route");
        const req = new NextRequest("http://localhost:3000/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message: "Explain RAG chunking" }),
        });

        const res = await POST(req);
        expect(res.status).toBe(401);
        expect(retrievalSpy).not.toHaveBeenCalled();
        expect(mockGroqCreate).not.toHaveBeenCalled();
        retrievalSpy.mockRestore();
    });

    it("POST /api/chat injects knowledge context, preserves history, and degrades gracefully if retrieval fails", async () => {
        mockGetUser.mockResolvedValue({ data: { user: { id: "user-1", email: "student@example.com" } } });

        async function* fakeStream() {
            yield { choices: [{ delta: { content: "RAG grounds LLM answers." } }] };
        }
        mockGroqCreate.mockResolvedValue(fakeStream());

        const { POST } = await import("@/app/api/chat/route");

        // 1. Successful retrieval + conversation history preserved
        const req1 = new NextRequest("http://localhost:3000/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                message: "Explain RAG chunking and retrieval",
                history: [{ role: "user", content: "Hi" }, { role: "assistant", content: "Hello!" }],
            }),
        });
        const res1 = await POST(req1);
        expect(res1.status).toBe(200);
        const text1 = await res1.text();
        expect(text1).toContain("RAG grounds LLM answers.");

        const call1Args = mockGroqCreate.mock.calls[0][0];
        expect(call1Args.messages[0].role).toBe("system");
        expect(call1Args.messages[0].content).toContain("Source: technical/rag.md");
        expect(call1Args.messages[1]).toEqual({ role: "user", content: "Hi" });
        expect(call1Args.messages[2]).toEqual({ role: "assistant", content: "Hello!" });
        expect(call1Args.messages[3]).toEqual({ role: "user", content: "Explain RAG chunking and retrieval" });

        // 2. Simulated retrieval exception still succeeds cleanly without RAG block
        const searchMod = await import("@/lib/knowledge/search");
        const spy = vi.spyOn(searchMod, "retrieveKnowledgeForChat").mockRejectedValueOnce(new Error("FS read error"));
        mockGroqCreate.mockResolvedValueOnce(fakeStream());

        const req2 = new NextRequest("http://localhost:3000/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message: "Explain RAG chunking" }),
        });
        const res2 = await POST(req2);
        expect(res2.status).toBe(200);
        const call2Args = mockGroqCreate.mock.calls[1][0];
        expect(call2Args.messages[0].content).not.toContain("RETRIEVED KNOWLEDGE BASE PASSAGES");
        spy.mockRestore();
    });
});
