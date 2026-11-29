# Experiment Log

<!-- Updated: 2026-11-29 -->

## How to Use This File

Document experiments here as you try different approaches, tools, or configurations. Each entry should capture:
- What you tried
- Why you tried it
- What happened
- What you learned
- What decision you made

---

## Experiment Template

```markdown
### EXP-NNN: [Name]
**Date:** YYYY-MM-DD  
**Goal:** What are you trying to find out?  
**Setup:** What did you configure or build?  
**Result:** What happened? (Be honest — failed experiments are valuable)  
**Learning:** What did you learn?  
**Decision:** What will you do with this knowledge?  
```

---

## EXP-001: Groq Cloud vs. Self-Hosted vLLM Performance

**Date:** 2026-09  
**Goal:** Compare response quality and latency between Groq cloud and self-hosted vLLM  
**Setup:** CareerPath deployed to Vercel; vLLM running Qwen 2.5-Coder-7B-AWQ on local GPU  
**Result:**
- Groq cloud: 2-5s for most routes; very high quality (uses larger models)
- vLLM local 7B: 1-3s; good quality but less coherent for complex tasks
- vLLM local 13B: 3-8s; comparable to Groq quality  
**Learning:** Model size matters more than raw latency. Groq's llama-3.3-70b beats local 7B in quality. For simple structured tasks (quiz generation), 7B is sufficient. For career counseling (nuanced reasoning), 70B is better.  
**Decision:** Use Groq cloud as primary; self-hosted vLLM as optional override for demos

---

## EXP-002: Zod v4 Migration

**Date:** 2026-09  
**Goal:** Assess impact of migrating from Zod v3 to v4  
**Setup:** Updated package.json dependency; ran full build  
**Result:** Minor breaking changes in some method names. `z.string().trim()` behavior changed. All affected tests updated.  
**Learning:** Zod v4 is more strict about schema composition. Keep schemas simple and flat where possible.  
**Decision:** Stay on Zod v4; document breaking changes in CHANGELOG

---

## Future Experiments to Run

| ID | Experiment | Goal |
|---|---|---|
| EXP-003 | RAG vs. no RAG for chat quality | Measure if RAG improves counseling accuracy |
| EXP-004 | ChromaDB vs. pgvector performance | Choose vector store for RAG |
| EXP-005 | all-MiniLM-L6-v2 vs. text-embedding-004 | Compare embedding quality for knowledge search |
| EXP-006 | MCP stdio vs. HTTP transport latency | Choose transport for MCP server |
| EXP-007 | Whisper local vs. cloud STT for TONY | Evaluate STT options |
| EXP-008 | Reranking impact on RAG precision | Measure if reranking is worth the overhead |
