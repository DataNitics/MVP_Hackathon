# CareerPath

**AI-powered career guidance, skills assessment, coding practice, and proctored examination platform built for students and educators.**

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Auth%20%26%20PostgreSQL-3ECF8E?logo=supabase&logoColor=white)](https://supabase.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

---

## Project Links

| Resource | Link |
|---|---|
| **Live Website** | http://mvp-hackathon-ashy.vercel.app/ |
| **GitHub Repository** | https://github.com/DataNitics/MVP_Hackathon |
| **Demo Video / Walkthrough** | https://drive.google.com/drive/folders/1-OygEs2wUkfU6M9aNHE-uTUtVLemgusg?usp=sharing |

---

## Overview

**CareerPath** is a full-stack career readiness and assessment platform designed for students and educators. It combines personalized AI career counseling, structured onboarding assessments, skills-gap analysis, ATS resume evaluation, interactive coding challenges, live market trend insights, and teacher-managed proctored exams in a single unified workspace.

---

## Problem Statement

Students—especially across colleges and early-career programs—often face fragmented tools when preparing for placements and higher studies:
- Generic career advice that ignores individual strengths, academic background, and current skill gaps.
- Disconnected platforms for aptitude quizzes, coding practice, resume screening, and market research.
- Lack of structured, proctored assessment workflows where educators can generate, deliver, and evaluate tests with AI-assisted grading.

---

## Proposed Solution

CareerPath brings career discovery, skill building, and verified assessment into one cohesive Next.js + Supabase platform:
1. **Guided Onboarding & Career Discovery:** Captures educational context and evaluates aptitude + career alignment to recommend tailored career tracks.
2. **Continuous Skill & Resume Readiness:** Identifies skill gaps via adaptive quizzes, analyzes resumes for ATS compatibility, and provides an AI Career Advisor with user context.
3. **Hands-On Coding & Proctored Exams:** Offers multi-language coding challenges and a dedicated Teacher Portal for creating AI-generated or custom exams with proctoring logs and automated evaluation.

---

## Core Features

- **Personalized AI Career Advisor (`/chat`)** — Context-aware career counseling powered by Groq (with optional OpenAI-compatible provider support).
- **Onboarding & Career Assessment (`/onboarding/career`, `/onboarding/assessment`)** — AI-generated aptitude and career-fit evaluation.
- **Skills Gap Analysis & Adaptive Quizzes (`/skills`, `/quiz`)** — Identifies strengths, weaknesses, and a targeted learning roadmap.
- **ATS Resume Analyzer (`/resume`)** — Extracts text from PDFs (`unpdf`) or scanned images (optional OCR.space fallback) and scores resumes against target roles.
- **Interactive Coding Challenges (`/challenges`)** — Monaco Editor workspace with test-case verification via remote execution providers (Wandbox / optional Judge0).
- **Career & Job Market Trends (`/trends`)** — Demand levels, salary ranges, and industry insights (enriched via optional Tavily web search).
- **Teacher Portal & Proctored Exams (`/teacher`, `/test`, `/exams`)** — Role-protected exam builder, unique test join codes, live student proctoring violation tracking, and AI-assisted evaluation.
- **Personal AI Brain (`/brain`)** — Built-in searchable Markdown knowledge base (`/api/knowledge/*`) with optional local Python RAG (`knowledge/rag_pipeline.py`) and MCP stdio server (`knowledge/mcp_server.py`) for local workflows.
- **Privacy & Account Control (`/privacy`)** — Self-service full account and storage deletion protected by password re-authentication.

---

## Technology Stack

- **Framework:** Next.js 16 (App Router), React 19, TypeScript (strict mode)
- **Styling & UI:** Tailwind CSS v4, Radix UI, Lucide Icons, Framer Motion, Monaco Editor, Recharts
- **Database & Auth:** Supabase (PostgreSQL, Row Level Security, SSR Cookie Auth, Storage)
- **AI & Search:** `groq-sdk` (Groq Cloud default, optional OpenAI-compatible `AI_BASE_URL`), optional Tavily Search
- **Document & Code Processing:** `unpdf`, Zod v4, optional OCR.space, Wandbox / optional Judge0
- **Testing & Quality:** Vitest, ESLint 9, TypeScript Compiler (`tsc`)

---

## Architecture Overview

```
Browser (Next.js App Router + Tailwind v4 + Supabase SSR)
   │
   ├──► Next.js Middleware (src/middleware.ts)
   │       └─ Refreshes Supabase session & protects authenticated routes
   │
   ├──► Next.js API Routes (src/app/api/* — Node.js Runtime)
   │       ├─ Auth & Role Management (/api/auth/teacher-signup, /api/force-teacher)
   │       ├─ AI Workflows (/api/chat, /api/assessment/*, /api/skills/*, /api/resume/*, /api/trends/*)
   │       ├─ Exams & Code Execution (/api/exams/*, /api/challenges/*)
   │       ├─ Knowledge Base (/api/knowledge/* reading knowledge/*.md)
   │       └─ Health & Privacy (/api/health, /api/account/delete)
   │
   └──► External Managed Services
           ├─ Supabase Cloud (PostgreSQL + RLS + Auth + Avatars Storage)
           ├─ Groq Cloud / OpenAI-compatible LLM Endpoint
           ├─ Wandbox / Optional Judge0 (Remote Code Execution)
           └─ Optional Tavily & OCR.space APIs
```

---

## Screenshots

> `[TBD — Add screenshots of Landing Page, Student Dashboard, AI Career Chat, Coding Workspace, and Teacher Portal]`

| View | Preview |
|---|---|
| Student Dashboard | `[Screenshot placeholder]` |
| AI Career Advisor | `[Screenshot placeholder]` |
| Coding Challenge IDE | `[Screenshot placeholder]` |
| Teacher Exam Portal | `[Screenshot placeholder]` |

---

## Installation & Local Setup

### Prerequisites
- Node.js 20+ and `npm`
- A Supabase project (Cloud or local self-hosted)
- A Groq API key (or OpenAI-compatible endpoint)

### Steps

1. **Clone the repository**
   ```bash
   git clone https://github.com/DataNitics/MVP_Hackathon.git
   cd MVP_Hackathon
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   ```bash
   cp .env.example .env.local
   ```
   Fill in your Supabase, Groq, and `TEACHER_ACCESS_CODE` values in `.env.local` (never commit `.env.local`).

4. **Initialize Supabase database**
   - Run [`supabase/schema.sql`](supabase/schema.sql) in the Supabase SQL Editor.
   - Run [`supabase/grants.sql`](supabase/grants.sql) and [`supabase/security_hardening_migration.sql`](supabase/security_hardening_migration.sql) for production RLS and role protection.

5. **Start the development server**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

6. **Run verification checks**
   ```bash
   npx tsc --noEmit
   npm run lint
   npx vitest run
   npm run build
   ```

---

## Environment Configuration

Configure these variables in `.env.local` (local) or Vercel Project Settings (production). **Never commit real credentials.**

| Variable | Required | Description |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase publishable/anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-only Supabase secret key (used for grading, account deletion, role updates, health check) |
| `GROQ_API_KEY` | Yes* | Groq Cloud API key (*unless `AI_BASE_URL` is configured) |
| `TEACHER_ACCESS_CODE` | Yes | Server-side secret required for teacher signup and role elevation |
| `AI_BASE_URL` / `AI_API_KEY` / `AI_MODEL` | Optional | Self-hosted or custom OpenAI-compatible endpoint override |
| `TAVILY_API_KEY` | Optional | Live web search enrichment for career trends |
| `JUDGE0_URL` / `JUDGE0_AUTH_TOKEN` | Optional | Custom Judge0 instance for code execution (falls back to Wandbox) |
| `OCR_SPACE_API_KEY` | Optional | OCR fallback for scanned image/PDF resumes |

---

## Security & Privacy Notes

- **Row Level Security (RLS):** User profiles, assessments, chat history, submissions, and exam results are scoped by `auth.uid()`.
- **Answer-Key & Grading Protection:** `test_questions.answer` and grading fields are protected from client-side access/tampering; evaluation runs server-side via `service_role`.
- **Authenticated APIs:** All AI generation, resume analysis, and code execution routes require a verified Supabase user session.
- **Role Protection:** Teacher registration and role elevation require server-side verification of `TEACHER_ACCESS_CODE` (never exposed to browser JavaScript).
- **Self-Service Deletion:** Users can permanently delete their account, profile data, and uploaded avatars from `/privacy`.

---

## Future Scope

- Hosted vector database integration (e.g., pgvector in Supabase) to bring semantic RAG from local Python/ChromaDB directly to serverless deployments.
- Expanded institutional analytics and cohort reporting for faculty advisors.
- Additional regional language support for career counseling and assessments.

---

## Team & Acknowledgements

- **Repository Owner:** DataNitics ([GitHub](https://github.com/DataNitics))
- **Team Members:** `[TBD — Add verified contributor names and roles]`
- **Built With:** Next.js, Supabase, Groq, Tailwind CSS, Radix UI, and Monaco Editor.
