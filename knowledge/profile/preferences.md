# Development Preferences

<!-- Updated: 2026-11-29 -->

## Code Style Preferences

- **Language:** TypeScript over JavaScript (always, for new code)
- **Formatting:** 2-space indentation, single quotes for strings
- **Comments:** Explain WHY not WHAT; avoid obvious comments
- **Variable naming:** Descriptive names; no single-letter variables except loop indices
- **Functions:** Small, single-responsibility; prefer pure functions
- **Error handling:** Explicit error types, never silent failures

---

## Architecture Preferences

- **Separation of concerns** — clear boundaries between layers (UI, logic, data)
- **Dependency injection** — avoid hardcoded dependencies; use env vars for config
- **Fail loudly in development, gracefully in production**
- **Minimal dependencies** — prefer native or well-maintained libraries
- **Local-first** — prefer local/self-hosted over paid cloud services where feasible
- **Incremental complexity** — start simple, add complexity only when justified

---

## AI Interaction Preferences

- **Show, don't just tell** — code examples over prose explanations
- **Explain trade-offs** — when suggesting approaches, explain the trade-offs
- **Warn about complexity** — flag when a solution is significantly complex
- **Be honest about uncertainty** — say "I'm not sure" rather than guessing
- **Connect to my projects** — relate new concepts to CareerPath or TONY where relevant
- **Ask clarifying questions** — when task is ambiguous, ask before implementing

---

## Learning Preferences

- **Bottom-up understanding** — I want to understand how things work, not just use them
- **Practical first** — show a working example before diving into theory
- **Analogies for new concepts** — use real-world analogies for genuinely new ideas
- **Progressive complexity** — start with the simplest version, then add features

---

## Tool Preferences

| Category | Preferred | Reason |
|---|---|---|
| AI Provider | Groq + self-hosted vLLM | Speed + cost + control |
| Database | Supabase (PostgreSQL) | Auth + RLS + real-time |
| Deployment | Vercel (frontend) + Docker (backend) | Free tier + control |
| Testing | Vitest | Fast, ESM-native |
| Styling | Tailwind CSS | Utility-first, design-token compatible |
| State | Zustand | Minimal API, no boilerplate |

---

## Project Management Preferences

- **Document as you go** — not after the fact
- **Small, testable changes** — no massive refactors
- **Working software first** — documentation second
- **Keep existing tests green** — never sacrifice test integrity for speed
- **Record decisions** — use ADRs (architecture decision records) in `knowledge/decisions/`
