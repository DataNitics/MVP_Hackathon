# CLAUDE.md — CareerPath × Personal AI Brain
## Complete Development Instructions for Claude and All AI Coding Agents

> **Status:** Active project. Inspect real code before modifying anything.  
> **Last audit:** 2026-11-29 by Antigravity Principal Agent  
> **Repository root:** `d:\Hackathon JMSIT\New folder\MVP_Hackathon`

---

## 1. Project Purpose

**CareerPath** is a full-stack AI-powered career development platform for Indian students. It provides:
- AI Career Counseling (Groq/vLLM-backed chat)
- Personalized assessment with RIASEC/personality frameworks
- Skills gap analysis and readiness scoring
- Coding challenges with real execution (Judge0 / Wandbox)
- Resume analysis with ATS scoring
- Real-time career trends

**Personal AI Brain** is a secondary knowledge layer added on top — a portable, model-agnostic knowledge base that can be consumed by any AI model (ChatGPT, Claude, Gemini, DeepSeek, Ollama, etc.) through RAG, MCP, or direct import.

**Do NOT confuse the two layers.** CareerPath is the application. The Personal AI Brain is the knowledge and agent infrastructure that powers it.

---

## 2. Technology Stack

### Frontend
| Concern | Technology |
|---|---|
| Framework | Next.js 16 (App Router, `--webpack` flag) |
| Language | TypeScript 5 |
| UI | React 19 + Tailwind CSS v4 |
| Component primitives | Radix UI (via shadcn/ui pattern) |
| Animation | Framer Motion 12, GSAP 3 |
| State | Zustand 5 + TanStack Query 5 |
| Code editor | Monaco Editor 4 |
| Charts | Recharts 3 |
| Markdown | react-markdown + rehype-highlight + remark-gfm |

### Backend (Next.js API Routes — `/src/app/api/`)
| Concern | Technology |
|---|---|
| AI provider | Groq SDK (OpenAI-compatible, routes to vLLM or cloud) |
| Database | Supabase (PostgreSQL + Auth + RLS) |
| PDF parsing | unpdf |
| Search grounding | Tavily (optional) |
| Code execution | Judge0 (self-hosted) → Wandbox fallback |
| Input validation | Zod 4 |
| Observability | Request-ID structured logging |

### Infrastructure
| Concern | Technology |
|---|---|
| Hosting | Vercel (Hobby tier — free) |
| DB hosting | Self-hosted Supabase via Docker |
| AI serving | Self-hosted vLLM (NVIDIA GPU required) |
| Tunnel | Cloudflare (quick or named) |
| Containerization | Docker Compose |

---

## 3. Repository Structure

```
MVP_Hackathon/
├── src/
│   ├── app/                      # Next.js App Router pages + API routes
│   │   ├── (auth)/login/         # Login page (route group)
│   │   ├── (dashboard)/dashboard/# Dashboard (route group)
│   │   ├── api/                  # All API routes (server-only)
│   │   │   ├── account/delete/   # Secure account deletion
│   │   │   ├── assessment/       # generate + submit
│   │   │   ├── challenges/       # generate, run, verify, categories
│   │   │   ├── chat/             # Streaming AI chat
│   │   │   ├── exams/            # generate, evaluate, updates
│   │   │   ├── health/           # Health check endpoint
│   │   │   ├── proctoring/       # Violation reporting
│   │   │   ├── resume/           # PDF/image analysis
│   │   │   ├── skills/quiz/      # generate + analyze
│   │   │   └── trends/           # Booming roles + career-specific
│   │   ├── challenges/           # Challenge browser + [id] detail
│   │   ├── chat/                 # AI counseling chat UI
│   │   ├── exams/                # Exam preparation
│   │   ├── onboarding/           # Career selection + assessment
│   │   ├── privacy/              # Account deletion page
│   │   ├── profile/              # User profile
│   │   ├── quiz/                 # Career quiz + results
│   │   ├── resume/               # Resume upload + analysis
│   │   ├── skills/               # Skills gap + quiz
│   │   ├── teacher/              # Teacher dashboard
│   │   ├── test/                 # Test session pages
│   │   └── trends/               # Career trends
│   ├── components/
│   │   ├── background/           # Bubble animation
│   │   ├── chat/                 # Message bubble, typing indicator
│   │   ├── effects/              # Floating orbs, scroll reveal
│   │   ├── layout/               # Header
│   │   ├── providers/            # ThemeProvider, QueryProvider
│   │   ├── teacher/              # TestBuilder component
│   │   └── ui/                   # Radix-based design system components
│   ├── hooks/                    # useProctoring
│   ├── lib/
│   │   ├── ai/                   # dedupe, identify, limits, structured output
│   │   ├── backends/             # execution-service (Judge0/Wandbox)
│   │   ├── execution/            # executor, index
│   │   ├── groq/                 # Groq/vLLM client (THE AI CLIENT)
│   │   ├── obs/                  # Request ID observability
│   │   ├── supabase/             # admin, client, middleware, server, url
│   │   └── tavily/               # Search grounding
│   ├── stores/                   # Zustand stores
│   └── types/                    # api.ts, database.ts
├── supabase/
│   └── schema.sql                # Full idempotent DB schema
├── server/                       # PowerShell server management scripts
├── tests/                        # Vitest unit tests (21 passing)
├── public/                       # Static assets
│   
│── knowledge/                    # ← PERSONAL AI BRAIN knowledge files
│   ├── profile/                  # User profile + skills + preferences
│   ├── learning/                 # Learning history + assessments
│   ├── technical/                # Technical domain knowledge
│   ├── projects/                 # Project documentation
│   ├── experiments/              # Experiment logs
│   └── decisions/                # Architecture decision records
│
├── docs/                         # ← PROJECT DOCUMENTATION
│   ├── PROJECT_AUDIT.md
│   ├── ARCHITECTURE.md
│   ├── SECURITY_AUDIT.md
│   ├── IMPLEMENTATION_PLAN.md
│   ├── ROADMAP.md
│   ├── API_DOCUMENTATION.md
│   ├── USER_GUIDE.md
│   ├── TEST_REPORT.md
│   └── CLAUDE_REVIEW.md
│
├── CLAUDE.md                     # ← THIS FILE
├── AGENTS.md                     # Coding agent instructions (auto-generated by Next.js)
├── GEMINI.md                     # Gemini-specific instructions
├── CHATGPT_CONTEXT.md            # ChatGPT reusable context
├── SECURITY.md                   # Security policy
├── CONTRIBUTING.md               # Contribution guidelines
├── CHANGELOG.md                  # Version history
├── README.md                     # Main project README (CareerPath)
├── .env.example                  # Environment template (DO NOT commit .env.local)
├── package.json                  # Dependencies + scripts
├── next.config.ts                # Next.js config (uses --webpack)
├── tsconfig.json                 # TypeScript config
├── vitest.config.ts              # Test config
├── supabase/schema.sql           # DB schema (idempotent)
└── docker-compose.yml            # Container orchestration
```

---

## 4. How to Run the Application

### Prerequisites
- Node.js 20+
- npm (or pnpm)
- Supabase project (cloud or self-hosted Docker)
- Groq API key OR self-hosted vLLM server

### Initial Setup
```powershell
# 1. Install dependencies
npm install

# 2. Create environment file (never commit this)
Copy-Item .env.example .env.local
# Edit .env.local with your actual values

# 3. Set up database
# Open Supabase Studio → SQL Editor → paste contents of supabase/schema.sql → Run

# 4. Start development server
npm run dev
```

### Development Server
```powershell
npm run dev        # Starts Next.js dev server on http://localhost:3000
npm run build      # Production build
npm start          # Serve production build
```

### Full Self-Hosted Stack (GPU server required)
```powershell
# Start vLLM + Judge0 + Supabase + Cloudflare tunnel
powershell -ExecutionPolicy Bypass -File server\start-all.ps1 -Model "Qwen/Qwen2.5-Coder-7B-Instruct-AWQ"

# Stop all services
powershell -ExecutionPolicy Bypass -File server\stop-all.ps1
```

---

## 5. How to Execute Tests

```powershell
# Run all unit tests
npm test

# Run tests in watch mode
npm run test -- --watch

# Run specific test file
npm run test -- tests/dedupe.test.ts
```

**Current test status:** 21/21 passing (dedupe, limits, structured output tests).

**Before making changes:** Run `npm test` and record the baseline. After changes, verify all 21 still pass. Never disable tests to make a build pass.

---

## 6. Coding Conventions

### TypeScript
- **Strict mode** is ON (`tsconfig.json`). No `any` without justification.
- Prefer `type` over `interface` for plain data shapes; use `interface` for extendable objects.
- All API routes must use `zod` for input validation before processing.
- Export types from `src/types/` — do not define request/response types inline in route files.

### React / Next.js
- **App Router only** — no Pages Router patterns.
- Server Components by default; add `"use client"` only when browser APIs or hooks are required.
- Route handlers in `src/app/api/**/route.ts` — server-only.
- Use `src/lib/supabase/server.ts` (not client) in server components and route handlers.
- Never import `src/lib/supabase/admin.ts` from the client side.

### AI Integration
- **All AI calls go through `src/lib/groq/client.ts`** (`groq` export). Do not create ad-hoc AI clients.
- Use `src/lib/ai/structured.ts` helpers for structured JSON output with Zod validation + retry.
- Use `src/lib/ai/dedupe.ts` for deduplication of generated question sets.
- Use `src/lib/ai/limits.ts` for rate limiting and concurrency caps.
- Always validate AI output with Zod before using it.
- Always set timeouts. Use `AI_TIMEOUT_MS` env variable (default: 120s).
- Treat all AI-returned content as untrusted input.

### Styling
- **Tailwind CSS v4** — utility classes only. No custom CSS files except `globals.css`.
- Use design tokens from `globals.css` `:root` block — do not hardcode colors.
- Responsive breakpoints: `sm:`, `md:`, `lg:`, `xl:`.
- Dark mode: `dark:` variant classes.

### Security
- **Never** log API keys, tokens, or personal data.
- Server-only code (service role key, internal secrets): only in `src/lib/supabase/admin.ts` and API routes.
- All database access in route handlers uses `src/lib/supabase/server.ts` (respects RLS).
- Input sanitization with Zod before any DB write.
- Path traversal: validate all file paths against allowed directories.

---

## 7. Security Policies

| Rule | Enforcement |
|---|---|
| No secrets in source | `.gitignore` excludes `.env.local` |
| No RLS bypass from client | `admin.ts` is server-only |
| AI output is untrusted | Always validate with Zod |
| File uploads sanitized | Validate MIME type + size before processing |
| Account deletion | Password-confirmed, full cascade wipe |
| Rate limiting | Per-route concurrency caps in `src/lib/ai/limits.ts` |
| External content | Treated as untrusted — no eval, no shell injection |
| Prompt injection | System prompts are hardcoded, not assembled from user input |

**For destructive operations** (account deletion, mass data operations, schema migrations): require explicit human approval and password confirmation.

---

## 8. Architectural Decisions

| Decision | Rationale |
|---|---|
| `--webpack` flag on Next.js dev | Avoids Turbopack instability with current dependency set |
| Groq SDK as universal AI client | Same code paths for Groq cloud and self-hosted vLLM |
| Supabase for all persistence | Built-in auth, RLS, real-time, free tier |
| Vitest for testing | Faster than Jest, native ESM, compatible with vite ecosystem |
| Zod v4 | Input validation and AI output parsing |
| Zustand for client state | Minimal API, no boilerplate |
| TanStack Query for server state | Cache invalidation, background refetching |

---

## 9. How Claude Should Modify Code Safely

1. **Read first.** Use `read_file` on every file you plan to modify before touching it.
2. **Understand the AI client pattern.** All AI calls go through `src/lib/groq/client.ts`.
3. **Do not break existing API routes.** Check `src/types/api.ts` for existing contracts.
4. **Test before and after.** Run `npm test` to verify 21 tests still pass.
5. **Never overwrite `.env.local`** — only `.env.example` is in source control.
6. **Small, reversible changes.** One feature per change set.
7. **Add Zod schemas** for any new API endpoint inputs.
8. **Extend, don't replace** — add new routes/components rather than rewriting working ones.
9. **Use existing UI components** from `src/components/ui/` before creating new ones.
10. **Document every new API route** in `docs/API_DOCUMENTATION.md`.

---

## 10. How Claude Should Collaborate with Antigravity

- **Antigravity is the primary implementation agent.** Claude is the independent reviewer.
- Claude should review code changes, identify regressions, and document findings in `docs/CLAUDE_REVIEW.md`.
- Do not make simultaneous conflicting edits to the same file.
- Use `docs/IMPLEMENTATION_PLAN.md` as the shared task tracker.
- Report blocking issues to the user immediately — do not silently skip.
- When reviewing AI integrations, check that all outputs are validated with Zod.
- When reviewing security, check that no secrets are embedded in source files.

---

## 11. Environment Variables Reference

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | ✅ | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ✅ | Supabase anon key (safe for client) |
| `GROQ_API_KEY` | ✅ (if no vLLM) | Groq cloud fallback |
| `AI_BASE_URL` | Optional | vLLM server root URL (overrides Groq) |
| `AI_API_KEY` | Optional | vLLM auth key |
| `AI_MODEL` | Optional | Model name (default: `careerpath-ai`) |
| `AI_TIMEOUT_MS` | Optional | AI call timeout in ms (default: 120000) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only | Account deletion, admin ops |
| `TAVILY_API_KEY` | Optional | Search grounding for trends |
| `JUDGE0_URL` | Optional | Code execution (default: Wandbox) |
| `JUDGE0_AUTH_TOKEN` | Optional | Judge0 auth (if self-hosted) |

---

## 12. Known Issues and Technical Debt

- `CLAUDE.md` previously contained only `@AGENTS.md` — now replaced with this full file.
- No git repository initialized — initialize with `git init` before collaborative work.
- RapidAPI key was leaked (legacy path, unused) — rotate on RapidAPI dashboard.
- Cloudflare quick-tunnel URLs are transient — implement named tunnel for stability.
- Tavily integration is optional and gracefully falls back when key is absent.
- `bubble-animation.tsx` uses GSAP which adds significant bundle size — evaluate if needed.
