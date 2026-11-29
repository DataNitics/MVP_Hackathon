# System Architecture

<!-- Updated: 2026-11-29 -->

## Overview

The system consists of two distinct layers:

1. **CareerPath Application** — the full-stack career guidance platform
2. **Personal AI Brain** — the portable knowledge layer consumed by any AI model

These layers are designed to coexist and complement each other without tight coupling.

---

## Layer 1: CareerPath Application

```
┌─────────────────────────────────────────────────────────────────┐
│                     CAREERPATH APPLICATION                       │
│                                                                   │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │                    NEXT.JS FRONTEND                       │   │
│  │                                                           │   │
│  │  Landing │ Dashboard │ Chat │ Quiz │ Skills │ Challenges  │   │
│  │  Trends  │ Resume   │ Exams │ Profile │ Teacher          │   │
│  │                                                           │   │
│  │  React 19 · Tailwind v4 · Framer Motion · Zustand        │   │
│  │  TanStack Query · Radix UI · Monaco Editor                │   │
│  └────────────────────────┬──────────────────────────────────┘   │
│                           │ Next.js API Routes                    │
│  ┌────────────────────────▼──────────────────────────────────┐   │
│  │                    API LAYER (SERVER)                     │   │
│  │                                                           │   │
│  │  /api/chat  /api/assessment  /api/challenges              │   │
│  │  /api/resume  /api/skills  /api/trends  /api/exams        │   │
│  │  /api/account  /api/health  /api/proctoring               │   │
│  │                                                           │   │
│  │  Zod Validation · Rate Limiting · Request-ID Logging      │   │
│  └──────┬────────────────────┬────────────────────────────────┘   │
│         │                    │                                     │
│  ┌──────▼──────┐    ┌────────▼────────┐                           │
│  │  SUPABASE   │    │   AI PROVIDER   │                           │
│  │             │    │                 │                           │
│  │ PostgreSQL  │    │ Groq SDK        │                           │
│  │ Auth + RLS  │    │ → Groq Cloud    │                           │
│  │ Real-time   │    │   OR vLLM       │                           │
│  └─────────────┘    └─────────────────┘                           │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
```

---

## Layer 2: Personal AI Brain

```
┌─────────────────────────────────────────────────────────────────┐
│                    PERSONAL AI BRAIN                             │
│                                                                   │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │                 KNOWLEDGE BASE (Markdown)                 │   │
│  │                                                           │   │
│  │  knowledge/profile/    knowledge/learning/                │   │
│  │  knowledge/technical/  knowledge/projects/                │   │
│  │  knowledge/experiments/ knowledge/decisions/              │   │
│  └────────────────────────┬──────────────────────────────────┘   │
│                           │                                       │
│  ┌────────────────────────▼──────────────────────────────────┐   │
│  │                     RAG ENGINE (Planned)                  │   │
│  │                                                           │   │
│  │  Parsing → Chunking → Embedding → Vector Storage          │   │
│  │  Retrieval → Reranking → Context Assembly                 │   │
│  │                                                           │   │
│  │  Embedding: all-MiniLM-L6-v2 (local) or text-emb-004    │   │
│  │  Vector DB: pgvector (Supabase) or ChromaDB              │   │
│  └────────────────────────┬──────────────────────────────────┘   │
│                           │                                       │
│  ┌────────────────────────▼──────────────────────────────────┐   │
│  │                     MCP SERVER (Planned)                  │   │
│  │                                                           │   │
│  │  Tools: search_knowledge · get_profile                    │   │
│  │          get_learning_history · get_project_info          │   │
│  │  Resources: knowledge files as URI-addressed resources    │   │
│  │  Clients: Claude Desktop · Custom agents · TONY           │   │
│  └───────────────────────────────────────────────────────────┘   │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
```

---

## AI Provider Architecture

```
                    ┌──────────────────────────┐
                    │   AI CLIENT (Shared)      │
                    │  src/lib/groq/client.ts   │
                    └────────────┬─────────────┘
                                 │
              ┌──────────────────┼──────────────────┐
              │                  │                  │
       AI_BASE_URL not set  AI_BASE_URL set     Future
              │                  │                  │
       ┌──────▼──────┐  ┌────────▼────────┐  ┌─────▼──────┐
       │  GROQ CLOUD  │  │  SELF-HOSTED    │  │  PROVIDER  │
       │              │  │  vLLM           │  │  REGISTRY  │
       │ Llama 3.3    │  │ Qwen/CodeLlama  │  │ (Planned)  │
       │ Mixtral      │  │ Any OpenAI-     │  │            │
       │ Gemma        │  │ compatible      │  │            │
       └──────────────┘  └─────────────────┘  └────────────┘
```

---

## Database Schema Overview

```
auth.users (Supabase Auth)
     │
     ├── profiles           (user profile, education, role)
     ├── career_selections  (chosen career paths)
     ├── assessment_sessions (quiz sessions + scores)
     ├── assessment_answers  (individual answers)
     ├── skills_gap_analysis (readiness scores, strengths/weaknesses)
     ├── coding_challenges   (challenge library)
     ├── challenge_submissions (code + execution results)
     ├── resume_analyses    (ATS scores, recommendations)
     ├── chat_messages      (conversation history)
     ├── skills_quiz_results (skills quiz data)
     └── exam_sessions      (exam attempt records)
```

---

## Request Flow: AI Chat

```
Browser
  │ POST /api/chat {message, history}
  ▼
Next.js Route Handler
  │ 1. Authenticate (Supabase middleware)
  │ 2. Validate input (Zod)
  │ 3. Rate limit check
  │ 4. Build system prompt (hardcoded, no user content)
  │ 5. Assemble messages array
  ▼
Groq SDK (src/lib/groq/client.ts)
  │ → Groq Cloud or vLLM
  ▼
LLM Response
  │ 1. Stream or buffer
  │ 2. Validate output (Zod for structured; passthrough for chat)
  │ 3. Persist to chat_messages table
  ▼
Browser
  └── Display response
```

---

## Security Architecture

```
Request → [Supabase Auth Middleware] → [Route Handler]
                                              │
                                    ┌─────────▼──────────┐
                                    │ Zod Input Validation│
                                    └─────────┬───────────┘
                                              │
                                    ┌─────────▼──────────┐
                                    │ Rate Limit Check    │
                                    └─────────┬───────────┘
                                              │
                                    ┌─────────▼──────────┐
                                    │ DB Access (RLS)     │
                                    │ User sees own data  │
                                    │ only               │
                                    └─────────┬───────────┘
                                              │
                                    ┌─────────▼──────────┐
                                    │ AI Call (server)    │
                                    │ System prompts are  │
                                    │ hardcoded          │
                                    └─────────────────────┘
```

---

## Deployment Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     PRODUCTION SETUP                             │
│                                                                   │
│  Internet → Vercel (Frontend + API Routes)                       │
│                │                                                  │
│                │  NEXT_PUBLIC_SUPABASE_URL                       │
│                │  GROQ_API_KEY / AI_BASE_URL                     │
│                │                                                  │
│  User's PC/Server:                                               │
│    ┌───────────────────────────────────────────┐                 │
│    │ Docker Desktop                            │                 │
│    │  ├── vLLM (GPU model serving)             │                 │
│    │  ├── Supabase (PostgreSQL + Auth)         │                 │
│    │  └── Judge0 (code execution sandbox)      │                 │
│    └───────────────────────────────────────────┘                 │
│                │                                                  │
│    Cloudflare Tunnel (trycloudflare.com or named)                │
│         → Secure public URLs for Vercel to reach                │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
```
