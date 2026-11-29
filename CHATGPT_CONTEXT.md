# CHATGPT_CONTEXT.md — Reusable Project Context for ChatGPT

> Copy the contents of this file into ChatGPT's memory or paste as a system context block to give ChatGPT full project awareness.

---

## Project: CareerPath × Personal AI Brain

**You are assisting with the CareerPath project** — a production-grade AI-powered career guidance platform built for Indian CS students. The project is located at `d:\Hackathon JMSIT\New folder\MVP_Hackathon`.

---

## About Me (The Developer)

- **Background:** Computer Science Engineering student
- **Python level:** Advanced
- **AI/ML knowledge:** Basic to intermediate (structured lessons completed)
- **Goal:** Build advanced AI systems and commercial AI products independently
- **Main project:** TONY — an AI employee with voice, memory, tool execution, and automation

## Topics I Have Formally Studied
1. AI fundamentals
2. Tokenization
3. Embeddings
4. Vector mathematics
5. Transformers and attention mechanisms
6. Prompt engineering
7. Structured outputs
8. LLM architecture
9. RAG (Retrieval-Augmented Generation)
10. Vector databases
11. MCP (Model Context Protocol)
12. AI agents
13. Context windows and memory
14. Overfitting and regularization
15. AI evaluation metrics

> ⚠️ Note: These topics have been studied academically. Practical mastery varies by topic. Do not assume I can implement every concept from scratch without guidance.

---

## Technology Stack

### Application Layer (CareerPath)
- **Framework:** Next.js 16 (App Router) + React 19 + TypeScript 5
- **Styling:** Tailwind CSS v4 (no tailwind.config.js — configured via globals.css)
- **UI:** Radix UI primitives + custom shadcn-style components
- **State:** Zustand 5 (client) + TanStack Query 5 (server)
- **Animation:** Framer Motion 12 + GSAP 3
- **Database:** Supabase (PostgreSQL + Auth + RLS)
- **AI Backend:** Groq SDK → either Groq Cloud or self-hosted vLLM (OpenAI-compatible)
- **Code Execution:** Judge0 (self-hosted) → Wandbox fallback
- **Validation:** Zod 4
- **Testing:** Vitest (21/21 tests passing)

### Knowledge Layer (Personal AI Brain)
- **Storage:** Markdown files under `knowledge/`
- **RAG:** Planned — embedding + vector storage + retrieval
- **MCP:** Planned — MCP server exposing knowledge tools
- **Multi-model:** Provider-agnostic architecture

---

## Current Features (Working)

| Feature | Status |
|---|---|
| AI Career Counseling Chat | ✅ Working |
| Career Assessment Quiz | ✅ Working |
| Skills Gap Analysis | ✅ Working |
| Coding Challenges (Monaco + Judge0) | ✅ Working |
| Resume Analysis (PDF/image/text) | ✅ Working |
| Career Trends | ✅ Working |
| Teacher Dashboard + Test Builder | ✅ Working |
| Exam Prep | ✅ Working |
| Account Self-Deletion | ✅ Working |
| Health Check API | ✅ Working |

---

## Important Files to Know

| File | Purpose |
|---|---|
| `CLAUDE.md` | Full dev instructions for Claude and all agents |
| `src/lib/groq/client.ts` | The ONLY AI client — use this, don't create new ones |
| `src/lib/ai/structured.ts` | Structured AI output with Zod validation + retry |
| `src/lib/ai/limits.ts` | Rate limiting and concurrency caps |
| `src/lib/supabase/server.ts` | Server-side Supabase (use in route handlers) |
| `src/lib/supabase/admin.ts` | Admin client — SERVER ONLY, bypasses RLS |
| `supabase/schema.sql` | Full idempotent DB schema |
| `.env.example` | Environment template (never commit `.env.local`) |
| `knowledge/` | Personal AI Brain knowledge files |
| `docs/` | Project documentation |

---

## Coding Rules for ChatGPT

1. **Always use the existing AI client** (`src/lib/groq/client.ts`) — never create ad-hoc fetch calls to OpenAI/Groq.
2. **Validate with Zod** — all API inputs and all AI outputs must go through Zod schemas.
3. **App Router patterns** — use `src/app/api/**/route.ts` for new endpoints.
4. **No secrets in code** — use environment variables from `.env.local`.
5. **TypeScript strict** — no implicit `any`, all types explicit.
6. **Test after changes** — run `npm test` to verify 21 tests still pass.
7. **Knowledge files are sacred** — never invent learning history or skills; only write what the user confirms.

---

## How to Give ChatGPT Context for Specific Tasks

### For UI changes:
> "I'm working on Next.js 16 with Tailwind CSS v4, React 19, Radix UI, and Framer Motion 12. The design palette is: background `#101216`, secondary `#181C22`, surface `#20252D`, text `#F1F3F5`, accent `#6488F5`."

### For AI integration:
> "AI calls go through `src/lib/groq/client.ts` which wraps the Groq SDK. It points to self-hosted vLLM when `AI_BASE_URL` is set, Groq cloud otherwise. Use `src/lib/ai/structured.ts` for structured output."

### For database:
> "Supabase with PostgreSQL and RLS. All tables in `supabase/schema.sql`. Server-side access via `src/lib/supabase/server.ts`. Admin access (bypasses RLS) only in `src/lib/supabase/admin.ts` — server-only."

---

## Personal Knowledge Base Location

My personal knowledge is stored in Markdown files:

```
knowledge/
├── profile/          # Who I am, my skills, preferences
├── learning/         # Study history, completed lessons, assessments
├── technical/        # Domain knowledge (AI, ML, RAG, agents, etc.)
├── projects/         # TONY and other projects
├── experiments/      # Experiment logs
└── decisions/        # Architecture decisions
```

When ChatGPT helps me understand a concept, I may ask you to draft content for the appropriate knowledge file. Format it as clean Markdown, accurate and concise.
