# CHANGELOG.md

All notable changes to CareerPath × Personal AI Brain are documented here.

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

---

## [Unreleased] — Personal AI Brain Layer

### Added
- `CLAUDE.md` — Full development instructions for Claude and all AI agents (replaces stub `@AGENTS.md`)
- `GEMINI.md` — Gemini-specific development instructions
- `CHATGPT_CONTEXT.md` — Reusable project context for ChatGPT
- `SECURITY.md` — Comprehensive security policy
- `CONTRIBUTING.md` — Contribution guidelines
- `knowledge/` directory — Personal AI Brain knowledge base structure
  - `knowledge/profile/profile.md` — Personal AI profile
  - `knowledge/profile/skills.md` — Programming skills inventory
  - `knowledge/profile/preferences.md` — Development preferences
  - `knowledge/learning/learning_history.md` — Completed lessons and progress
  - `knowledge/learning/completed_lessons.md` — Detailed lesson log
  - `knowledge/learning/assessments.md` — Assessment results
  - `knowledge/learning/learning_roadmap.md` — Future learning goals
  - `knowledge/technical/ai_fundamentals.md` — AI concepts reference
  - `knowledge/technical/llms.md` — LLM architecture notes
  - `knowledge/technical/transformers.md` — Transformer architecture
  - `knowledge/technical/tokenization.md` — Tokenization concepts
  - `knowledge/technical/embeddings.md` — Embedding concepts
  - `knowledge/technical/rag.md` — RAG architecture and patterns
  - `knowledge/technical/vector_databases.md` — Vector DB concepts
  - `knowledge/technical/mcp.md` — Model Context Protocol
  - `knowledge/technical/ai_agents.md` — AI agent patterns
  - `knowledge/technical/multi_agent_systems.md` — Multi-agent coordination
  - `knowledge/technical/model_evaluation.md` — Evaluation metrics
  - `knowledge/technical/inference_optimization.md` — Optimization techniques
  - `knowledge/projects/tony.md` — TONY AI employee project
  - `knowledge/projects/future_projects.md` — Planned projects
  - `knowledge/experiments/experiments.md` — Experiment log
  - `knowledge/decisions/architecture_decisions.md` — ADRs
- `docs/` directory — Project documentation
  - `docs/PROJECT_AUDIT.md` — Full repository audit findings
  - `docs/ARCHITECTURE.md` — System architecture documentation
  - `docs/SECURITY_AUDIT.md` — Security assessment
  - `docs/IMPLEMENTATION_PLAN.md` — Feature implementation tracker
  - `docs/ROADMAP.md` — Product roadmap
  - `docs/API_DOCUMENTATION.md` — Complete API reference
  - `docs/USER_GUIDE.md` — End-user documentation
  - `docs/TEST_REPORT.md` — Test results and coverage
  - `docs/CLAUDE_REVIEW.md` — Claude's architecture review

---

## [0.9.0] — Sep 30, 2026 (CareerPath Production Release)

### Added
- `SERVER_DEPLOYMENT_GUIDE.md` — Complete deployment walkthrough
- `server/daily-start.ps1` — One-command daily startup
- `server/register-autostart.ps1` — 9 AM Scheduled Task registration
- `server/tunnel/start-named-tunnel.ps1` — Named tunnel for permanent URLs

### Changed
- `AI_BASE_URL` standardized to root form (no `/v1` suffix) across all docs

### Fixed
- Vercel install: bumped `@types/node` to `^22` to resolve vitest peer conflict
- 6 bugs found and fixed in `daily-start.ps1` during live testing

---

## [0.8.0] — Sep 29, 2026 (Accuracy + Operations Hardening)

### Added
- Account self-deletion: `/privacy` → `/api/account/delete` (password-confirmed)
- Question deduplication for quiz and exam routes
- `AI_TIMEOUT_MS` environment variable
- Request-ID structured logging on all AI routes
- `server/golden-set.ps1` — AI accuracy scorecard (≥80% gate)
- `server/backup-db.ps1` — pg_dump backup + restore drill
- `server/create-demo-accounts.ps1` — Demo student accounts
- `RUNBOOK.md` — Operations runbook

### Changed
- Schema made fully idempotent (`CREATE TABLE IF NOT EXISTS` + policy drops)
- Seed data: 3 public coding challenges ship with schema

### Verified
- 21/21 vitest tests passing
- TypeScript: 0 errors
- ESLint: 0 errors, 119 documented warnings
- Production build: OK
- CI parity: tested in Linux container

---

## [0.7.0] — Earlier Cycles

### Added
- Structured AI output: `guided_json` + Zod + retry logic
- Rate limiting and concurrency caps (verified live)
- `/api/health` endpoint
- vLLM + Judge0 auth token support
- Signup autoconfirm fix
- Privacy page
- CI workflow
- 21 unit tests (dedupe, limits, structured output)
- All 11 route integration tests
