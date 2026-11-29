# CONTRIBUTING.md — Contribution Guidelines

## Contributing to CareerPath × Personal AI Brain

---

## Code of Conduct

- Be respectful and constructive.
- Focus on the technical merit of contributions.
- Help others learn — this is a learning project.

---

## Development Setup

```powershell
# 1. Install dependencies
npm install

# 2. Set up environment
Copy-Item .env.example .env.local
# Edit .env.local with real values

# 3. Set up database
# Paste supabase/schema.sql into Supabase SQL Editor → Run

# 4. Start development
npm run dev
```

---

## Branch Strategy

```
main         → Production-ready code
dev          → Integration branch
feature/*    → New features
fix/*        → Bug fixes
docs/*       → Documentation only
```

---

## Contribution Workflow

1. Create a feature branch from `main`.
2. Write code following conventions in `CLAUDE.md § 6`.
3. Write or update tests in `tests/`.
4. Run `npm test` — all 21 tests must pass.
5. Run `npm run build` — zero TypeScript errors.
6. Run `npm run lint` — zero ESLint errors (warnings OK).
7. Update `CHANGELOG.md` (Unreleased section).
8. Update `docs/API_DOCUMENTATION.md` for new endpoints.
9. Submit a pull request with clear description.

---

## What NOT to Contribute

- Code that exposes API keys or secrets.
- Features that bypass Supabase RLS.
- Dependencies that add significant bundle size without clear benefit.
- Changes to `supabase/schema.sql` without migration plan.
- AI prompts assembled from raw user input (prompt injection risk).
- Code that removes or weakens existing security mechanisms.

---

## Knowledge Base Contributions

When adding content to `knowledge/`:
- Only document factual, verified information.
- Do not invent learning achievements or project capabilities.
- Use consistent Markdown formatting.
- Include a date stamp: `<!-- Updated: YYYY-MM-DD -->`.

---

## Documentation Standards

- Use GitHub Flavored Markdown.
- Code blocks with language identifiers (`typescript`, `powershell`, `sql`).
- Tables for structured comparisons.
- Keep lines under 120 characters where possible.
