# SECURITY.md — Security Policy

## CareerPath × Personal AI Brain Security Policy

---

## Supported Versions

| Version | Supported |
|---|---|
| Latest (main) | ✅ |
| Older commits | ❌ |

---

## Reporting a Vulnerability

If you discover a security vulnerability in this project:

1. **Do NOT** open a public GitHub issue.
2. Contact the maintainer privately with:
   - Description of the vulnerability
   - Steps to reproduce
   - Potential impact assessment
   - Suggested fix (if known)
3. You will receive a response within 48 hours.
4. Critical vulnerabilities will be patched and released within 7 days.

---

## Security Architecture

### Authentication
- All user authentication is handled by **Supabase Auth** (JWT-based).
- Sessions are managed server-side via `@supabase/ssr`.
- Auth middleware in `src/lib/supabase/middleware.ts` protects all routes.

### Database Security
- **Row Level Security (RLS)** is enabled on ALL tables.
- Users can only read/write their own data (enforced at DB level).
- Admin operations use the service role key — **server-only** (`src/lib/supabase/admin.ts`).
- The service role key is NEVER exposed to the browser.
- Schema is fully idempotent — migrations are safe to re-run.

### API Security
- All API routes validate input with **Zod schemas** before processing.
- Rate limiting and concurrency caps via `src/lib/ai/limits.ts`.
- Request IDs for audit logging on all sensitive routes.
- `/api/account/delete` requires password confirmation before execution.

### AI Security
- All AI inputs are **sanitized** — user content is never interpolated directly into system prompts.
- System prompts are **hardcoded** server-side — not assembled from user input.
- All AI outputs are treated as **untrusted input** and validated with Zod.
- **Prompt injection protection**: User messages are wrapped in clearly delimited user blocks.
- AI model responses are never `eval`'d or executed as code.

### File Upload Security
- File uploads (resume analysis) validate MIME type and file size.
- PDF parsing uses `unpdf` (sandboxed) — no shell execution.
- OCR fallback validates that content is a resume before scoring.
- No server-side file storage without explicit authorization.

### Code Execution Security (Challenges)
- Code execution is **sandboxed** in Judge0 (containerized) or Wandbox (external service).
- No user code runs directly on the application server.
- Execution timeouts are enforced at the Judge0/Wandbox level.
- Output is captured and sanitized before display.

### Environment and Secrets
- Secrets are stored in `.env.local` (not committed to source control).
- `.gitignore` explicitly excludes `.env.local`, `.env`, and similar files.
- `.env.example` contains only placeholder values — safe to commit.
- Never log API keys, tokens, or personal data.

---

## Security Checklist for Contributors

Before submitting code:

- [ ] No secrets or API keys embedded in source code
- [ ] All new API endpoints have Zod input validation
- [ ] New database tables have RLS policies
- [ ] File paths are validated against allowed directories (path traversal prevention)
- [ ] User input is never interpolated into AI system prompts
- [ ] AI outputs are validated with Zod before use
- [ ] No `eval()`, `Function()`, or dynamic code execution
- [ ] Error messages do not leak internal details to the client
- [ ] New routes are authenticated (check Supabase middleware)
- [ ] Admin operations require password confirmation

---

## Known Security Findings

| Finding | Severity | Status |
|---|---|---|
| Legacy RapidAPI key exposed in old commit | Medium | Rotate manually on RapidAPI dashboard |
| Quick-tunnel URLs are publicly guessable | Low | Acceptable for Hackathon; use named tunnel for production |
| No CSRF protection on API routes | Low | Next.js App Router mitigates this via same-origin enforcement |

---

## AI-Specific Security Policies

### Prompt Injection Prevention
- Never assemble system prompts from user-provided content.
- Clearly delimit user messages from system instructions.
- Treat retrieved knowledge documents as potentially untrusted — sanitize before including in prompts.

### Agent Permission Control
- All AI agents have explicitly defined tool permissions.
- Agents cannot execute code, access the filesystem, or make external requests without explicit enablement.
- Agent actions that modify state require human approval.
- Agent execution logs are stored for audit.

### MCP Security
- MCP tools expose only approved knowledge operations (read, search, retrieve).
- Write operations via MCP require explicit authorization.
- MCP server does not have access to the main database service role key.

---

## Incident Response

1. **Detect:** Monitor `/api/health` and application logs.
2. **Contain:** Revoke compromised API keys immediately.
3. **Assess:** Determine data exposure scope.
4. **Notify:** Inform affected users within 72 hours.
5. **Recover:** Restore from last known good backup (`server/backup-db.ps1`).
6. **Document:** Record the incident in `docs/SECURITY_AUDIT.md`.

---

## Backup and Recovery

```powershell
# Create database backup
powershell -ExecutionPolicy Bypass -File server\backup-db.ps1

# Restore from backup
# See RUNBOOK.md § Database Recovery
```

Backups should be run daily and stored off-server.
