# Future Projects

<!-- Updated: 2026-11-29 -->

## Project Pipeline

This file tracks planned future projects beyond TONY and CareerPath.

---

## Project 1: Personal AI Brain MCP Server (Immediate)

**Goal:** A production-ready MCP server that exposes the knowledge base to any AI host.

**Status:** Code written (`knowledge/mcp_server.py`) — needs testing with Claude Desktop.

**Next steps:**
1. Install `mcp` Python package: `pip install mcp`
2. Test with Claude Desktop
3. Add vector search to `search_knowledge` tool
4. Package as a proper Python module

---

## Project 2: RAG Pipeline (1-2 months)

**Goal:** Full semantic search over the knowledge base.

**Status:** `knowledge/rag_pipeline.py` written — needs dependency install and indexing.

**Next steps:**
1. `pip install sentence-transformers chromadb`
2. `python knowledge/rag_pipeline.py index`
3. Test query quality
4. Integrate with MCP server for semantic search

---

## Project 3: TONY Voice Agent (3-6 months)

**Goal:** Voice-driven autonomous AI employee.

See `knowledge/projects/tony.md` for full details.

---

## Project 4: CareerPath RAG Enhancement

**Goal:** Add RAG to the CareerPath chat endpoint to ground career advice in real documents.

**Components needed:**
- Curated career guidance document corpus (PDFs, articles)
- pgvector setup in Supabase
- Modified `/api/chat` route with retrieval step
- Source citation in chat UI

**Impact:** Major quality improvement for career counseling answers.

---

## Project 5: AI Evaluation Framework

**Goal:** Build a systematic evaluation suite for the Personal AI Brain.

**Components:**
- Golden test set (questions with known answers in knowledge base)
- Automated RAGAS evaluation
- Regression testing when knowledge base changes
- Dashboard showing eval scores over time

---

## Project 6: Multi-Model Context Switcher

**Goal:** A tool to automatically format and inject the Personal AI Brain context into any AI platform's conversation.

**Use cases:**
- Paste context into ChatGPT at session start
- Configure Claude Desktop with up-to-date knowledge
- Inject profile into API calls for any model

**Output:** A simple CLI tool:
```bash
# Generate context for ChatGPT
python brain_context.py --format chatgpt --max-tokens 4000

# Generate context for Gemini system instruction
python brain_context.py --format gemini --category profile,learning
```

---

## Project 7: Learning Tracker Web UI

**Goal:** A simple dashboard to track learning progress and add new knowledge.

**Features:**
- View all knowledge files in the browser
- Mark lessons as complete (updates `learning_history.md`)
- Add experiment notes
- Trigger RAG re-indexing when files change
- Export knowledge to various formats

**Stack:** Already integrated into CareerPath at `/brain`.

---

## Evaluation Criteria for Future Projects

Before starting a new project:
1. Does it advance the core goal (build advanced AI products)?
2. Does it teach me a practical skill I need?
3. Can it be completed incrementally?
4. Is the scope well-defined?
5. Does it produce a real artifact (code, deployed app, trained model)?
