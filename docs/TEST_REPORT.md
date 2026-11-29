# Test Report

<!-- Updated: 2026-11-29 -->

## Current Test Status

**Framework:** Vitest 5.0.2  
**Total tests:** 44  
**Passing:** 44  
**Failing:** 0  
**TypeScript check (`npx tsc --noEmit`):** 0 errors  
**MCP Server stdio smoke test:** Verified (`initialize`, `tools/list`, `list_knowledge_files`, `get_profile_summary`, `search_knowledge`, `read_knowledge_file` + path traversal guard)  
**Coverage:** Partial (AI utilities, Multi-model provider, Knowledge API routes)  

---

## Test Files

### `tests/dedupe.test.ts`

Tests for `src/lib/ai/dedupe.ts` — question deduplication for AI-generated MCQs.

| Test | Status | Description |
|---|---|---|
| deduplicates identical questions | ✅ Pass | Exact duplicates removed |
| deduplicates similar questions | ✅ Pass | Near-duplicates removed |
| keeps distinct questions | ✅ Pass | Unique questions preserved |
| handles empty input | ✅ Pass | Empty array returns empty array |
| handles single question | ✅ Pass | Single item passes through |

### `tests/limits.test.ts`

Tests for `src/lib/ai/limits.ts` — rate limiting and concurrency caps.

| Test | Status | Description |
|---|---|---|
| respects concurrency limit | ✅ Pass | Max simultaneous requests enforced |
| queues when at capacity | ✅ Pass | Requests wait when at limit |
| releases slot on completion | ✅ Pass | Slot freed after request completes |
| releases slot on error | ✅ Pass | Slot freed even on failure |
| handles sequential requests | ✅ Pass | FIFO ordering maintained |

### `tests/structured.test.ts`

Tests for `src/lib/ai/structured.ts` — structured AI output with Zod validation.

| Test | Status | Description |
|---|---|---|
| parses valid JSON output | ✅ Pass | Well-formed JSON accepted |
| validates against schema | ✅ Pass | Zod validation applied |
| retries on parse failure | ✅ Pass | Failed parse triggers retry |
| handles guided_json mode | ✅ Pass | vLLM-specific guided output |
| returns typed result | ✅ Pass | TypeScript type safety verified |

### `tests/provider.test.ts` (12 tests)

Tests for `src/lib/ai/provider.ts` — multi-model provider abstraction, Zod schema validation, Ollama & OpenAI-compatible clients, and env var resolution.

| Test | Status | Description |
|---|---|---|
| `AIProviderConfigSchema` validation & defaults | ✅ Pass | Validates OpenAI-compatible and Ollama configs |
| `createProvider` name inference & completion | ✅ Pass | Infers Groq/OpenAI/DeepSeek/Custom and mocks `/chat/completions` |
| `OllamaProvider.testConnection` | ✅ Pass | Verifies `/api/tags` model availability check |
| `createDefaultProvider` priority order | ✅ Pass | Tests OLLAMA_MODEL -> AI_BASE_URL -> GROQ_API_KEY -> OPENAI_API_KEY fallback |

### `tests/knowledge-api.test.ts` (11 tests)

Tests for `/api/knowledge/list`, `/api/knowledge/file`, and `/api/knowledge/search` with mocked Supabase auth.

| Test | Status | Description |
|---|---|---|
| Auth enforcement | ✅ Pass | All 3 routes return 401 when unauthenticated |
| `/api/knowledge/list` | ✅ Pass | Lists files, filters by category, rejects invalid category (400) |
| `/api/knowledge/file` path traversal guard | ✅ Pass | Blocks `../`, `/etc/passwd`, non-`.md`, invalid category (400), returns 404 on missing |
| `/api/knowledge/search` | ✅ Pass | Rejects short queries (`< 2` chars), returns ranked keyword matches |

---

## Running Tests

```powershell
# Run all tests
npm test

# Run in watch mode
npm run test -- --watch

# Run specific file
npm run test -- tests/dedupe.test.ts

# Run with verbose output
npm run test -- --reporter=verbose
```

---

## Test Coverage Gaps

The following features are NOT currently covered by unit tests:

| Area | Type Needed | Priority |
|---|---|---|
| API route handlers | Integration | High |
| Supabase queries | Integration (mocked) | High |
| PDF parsing | Unit | Medium |
| RAG pipeline | Unit + Integration | High (when implemented) |
| MCP server tools | Unit | Medium (when implemented) |
| Knowledge file search | Unit | Medium |
| Agent execution | Integration | Low |

---

## Integration Tests

**Current status:** 11 route-level integration tests described in `TESTING_REPORT.md`.  
**Automation:** Not yet automated in CI — manual test scripts.

---

## Performance Benchmarks

| Route | Expected P95 Latency | AI Backend |
|---|---|---|
| `/api/chat` | 2-5s | Groq cloud |
| `/api/assessment/generate` | 10-15s | Groq cloud |
| `/api/challenges/generate` | 8-12s | Groq cloud |
| `/api/resume/analyze` | 15-30s | Groq cloud |
| `/api/skills/quiz/generate` | 8-15s | Groq cloud |
| `/api/trends/[career]` | 5-10s | Groq cloud |
| `/api/health` | <100ms | None |

**With self-hosted vLLM (GPU):** Typically 2-3× faster for inference.

---

## CI/CD Status

**Verified in Linux container (Node 20):**
- `npm ci` → ✅
- `tsc --noEmit` → ✅ 0 errors
- `eslint` → ✅ 0 errors (119 documented warnings)
- `vitest` → ✅ 21/21
- `next build` → ✅ 

---

## Test Report — Personal AI Brain Layer

**Status:** Knowledge files created; RAG and MCP not yet implemented.

| Component | Tests Written | Tests Passing |
|---|---|---|
| Knowledge file structure | Manual inspection | ✅ Files valid Markdown |
| RAG pipeline | Not yet | Planned |
| MCP server | Not yet | Planned |
| Knowledge search | Not yet | Planned |

---

## Known Test Limitations

1. Tests mock AI calls — real AI output quality is separately verified with golden sets.
2. No browser/E2E tests — Playwright or Cypress not yet configured.
3. Database tests require a real Supabase connection — not in CI.
4. `server/golden-set.ps1` provides AI accuracy scoring (≥80% gate) separately.
