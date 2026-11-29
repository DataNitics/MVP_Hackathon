# Architecture Decisions

<!-- Updated: 2026-11-29 -->

## ADR-001: Use Groq SDK as Universal AI Client

**Date:** 2026-09 (CareerPath development)  
**Status:** Accepted  

**Context:** Need to support both Groq cloud (for Vercel deployment) and self-hosted vLLM (for Hackathon demo with GPU).

**Decision:** Use the Groq SDK for all AI calls. When `AI_BASE_URL` is set, transparently rewrite the URL path to point at vLLM. This requires a custom `fetch` adapter that changes `/openai/v1/` → `/v1/`.

**Consequences:**
- ✅ Single code path for cloud and self-hosted
- ✅ No code changes needed to switch providers
- ✅ Fallback gracefully (remove `AI_BASE_URL` → back to Groq)
- ⚠️ Locked to OpenAI-compatible API format
- ⚠️ Future non-OpenAI-compatible providers (e.g., native Anthropic) need a different approach

---

## ADR-002: Supabase for All Persistence

**Date:** 2026-09 (CareerPath development)  
**Status:** Accepted  

**Context:** Need authentication, a relational database, and real-time capabilities at zero cost.

**Decision:** Use Supabase (self-hosted via Docker) for all persistence: auth, user profiles, chat history, assessments, challenges, resumes.

**Consequences:**
- ✅ No separate auth service needed
- ✅ RLS handles data isolation without application code
- ✅ Free tier for Vercel + self-hosted
- ✅ pgvector available for future vector storage
- ⚠️ Requires Docker Desktop for local/server setup
- ⚠️ Self-hosted Supabase is complex to operate

---

## ADR-003: Next.js with --webpack Flag

**Date:** 2026-09 (CareerPath development)  
**Status:** Accepted  

**Context:** Next.js 16 ships Turbopack as default bundler, but it had instability issues with the dependency set (Monaco Editor, GSAP, Recharts).

**Decision:** Use `--webpack` flag on both `dev` and `build` commands.

**Consequences:**
- ✅ Stable builds
- ✅ All existing webpack plugins work
- ⚠️ Slower build than Turbopack
- ⚠️ May need revisiting when Turbopack matures

---

## ADR-004: Zod v4 for All Validation

**Date:** 2026-09 (CareerPath development)  
**Status:** Accepted  

**Context:** Need runtime type safety for both API inputs (from browser) and AI outputs (from LLM).

**Decision:** Use Zod v4 for all validation. API route handlers validate input before processing. AI outputs are validated after generation.

**Consequences:**
- ✅ Type-safe API contracts enforced at runtime
- ✅ AI hallucinations caught before they reach the database
- ✅ Clear error messages for invalid inputs
- ⚠️ Zod v4 has breaking changes from v3; some ecosystem tools haven't caught up

---

## ADR-005: Knowledge Base as Markdown Files

**Date:** 2026-11-29 (Personal AI Brain layer)  
**Status:** Accepted  

**Context:** Need a portable, model-agnostic knowledge base that any AI model can consume.

**Decision:** Store all personal knowledge as Markdown files in `knowledge/`. This format is:
- Human-readable and editable
- Supported by all AI context injection methods
- Version-controllable
- Parseable by any RAG implementation

**Consequences:**
- ✅ Works immediately — no infrastructure needed
- ✅ Any AI model can read Markdown
- ✅ Easy to version and diff
- ✅ No lock-in to any particular vector DB
- ⚠️ No semantic search without adding a RAG layer
- ⚠️ Manual curation required

---

## ADR-006: Personal AI Brain Separate from CareerPath Database

**Date:** 2026-11-29 (Personal AI Brain layer)  
**Status:** Accepted  

**Context:** The Personal AI Brain knowledge base should be portable across projects, not locked to CareerPath's Supabase schema.

**Decision:** Keep knowledge files in `knowledge/` directory (Markdown, file-based). The RAG layer can optionally use pgvector in Supabase for vector storage, but the source of truth is always the Markdown files.

**Consequences:**
- ✅ Knowledge is portable — take it anywhere
- ✅ No dependency on Supabase availability for basic read access
- ✅ Works offline
- ⚠️ No real-time sync between files and vector store
- ⚠️ Must re-index when files change

---

## ADR-007: MCP Server as Separate Python Process

**Date:** 2026-11-29 (Personal AI Brain layer)  
**Status:** Proposed  

**Context:** The MCP server needs to expose knowledge tools to AI hosts (Claude Desktop, custom agents).

**Decision:** Implement MCP server as a standalone Python script using the `mcp` Python SDK. Use `stdio` transport for local use. This keeps MCP completely independent of the Next.js application.

**Consequences:**
- ✅ MCP server works with any MCP host
- ✅ No coupling to Next.js or Supabase
- ✅ Can be run locally on any machine
- ⚠️ Separate process to manage
- ⚠️ Python dependency (not in current Node.js-only stack)
