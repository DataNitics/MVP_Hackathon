# Roadmap

<!-- Updated: 2026-11-29 -->

## Vision

Build a **Personal AI Brain** that serves as a universal, portable knowledge layer enabling any AI model — GPT, Claude, Gemini, Ollama, or custom agents — to understand the developer's background, skills, projects, and goals, and collaborate effectively.

The long-term goal is to use this as the central memory for TONY: an autonomous AI employee.

---

## Phase 1: Foundation (✅ Complete — Nov 2026)

### Delivered
- Complete repository audit and security assessment
- Full CLAUDE.md, GEMINI.md, CHATGPT_CONTEXT.md documentation
- SECURITY.md, CONTRIBUTING.md, CHANGELOG.md
- Full knowledge base structure (`knowledge/` with 20+ files)
- Personal profile, skills, preferences files
- Learning history with all 17 completed lessons documented
- Technical reference files: AI, LLMs, Transformers, Tokenization, Embeddings, RAG, Vector DBs, MCP, Agents, Multi-agent, Evaluation, Inference
- Project documentation: TONY, Future Projects
- Experiment log and ADRs
- Complete project documentation (docs/ with 9 files)
- MCP server implementation (`knowledge/mcp_server.py`)
- RAG pipeline implementation (`knowledge/rag_pipeline.py`)
- Multi-model provider abstraction (`src/lib/ai/provider.ts`)
- Knowledge API routes (search, file read, list, provider test)
- `/brain` page — knowledge browser UI
- Design tokens added to globals.css
- "AI Brain" added to header navigation

---

## Phase 2: RAG and MCP Integration (Q4 2026 — Q1 2027)

### Goals
- [ ] Install and test MCP server with Claude Desktop
- [ ] Install RAG pipeline dependencies and build first index
- [ ] Evaluate retrieval quality with custom test set
- [ ] Add pgvector schema to Supabase for production vector storage
- [ ] MCP write tools with user confirmation flow

### Success Criteria
- MCP server lists and searches knowledge via Claude Desktop
- RAG pipeline achieves >80% context recall on test set
- Knowledge indexing runs in <30 seconds for current file set

---

## Phase 3: TONY Agent Core (Q1–Q2 2027)

### Goals
- [ ] Basic agent loop (ReAct) in Python
- [ ] Tool registry: web search, code execution
- [ ] In-context memory (conversation history)
- [ ] Long-term memory via RAG/MCP
- [ ] Multi-turn task execution

### Success Criteria
- TONY can complete a 3-step research task autonomously
- TONY remembers user preferences across sessions
- TONY escalates to user when unsure

---

## Phase 4: Voice and Interface (Q2 2027)

### Goals
- [ ] STT pipeline (Faster-Whisper or Whisper.cpp)
- [ ] TTS pipeline (Coqui or OpenAI TTS)
- [ ] Wake word detection
- [ ] Streaming voice response (<2s latency)
- [ ] Simple UI for TONY control

### Success Criteria
- Voice-to-voice round trip in <2 seconds
- TONY understands and responds to 10 standard task types
- Works offline (local STT + local LLM + local TTS)

---

## Phase 5: Multi-Agent TONY (Q3 2027)

### Goals
- [ ] Orchestrator + specialist agent architecture
- [ ] Research, Coding, Knowledge, Communication agents
- [ ] Human-in-the-loop for sensitive actions
- [ ] Audit log for all agent actions
- [ ] Multi-user authentication

### Success Criteria
- TONY delegates correctly to specialist agents
- Sensitive actions (file writes, emails) require approval
- Full audit trail of every action

---

## Phase 6: Commercial-Ready (Q4 2027)

### Goals
- [ ] Identify commercial problem domain
- [ ] Production deployment (cloud + local hybrid)
- [ ] User authentication and multi-tenant
- [ ] Pricing and billing layer
- [ ] Public API

---

## Non-Goals

| Item | Reason |
|---|---|
| Fine-tuning custom models | Too expensive; focus on inference and RAG instead |
| Data center GPU cluster | Use Groq cloud or consumer GPU |
| Building a new LLM | Use existing models |
| Breaking CareerPath to build AI Brain | They coexist in the same repo |

---

## Decision Points

| Decision | Timeline | Criteria |
|---|---|---|
| pgvector vs ChromaDB for production | Phase 2 | Performance test results |
| LangGraph vs custom agent loop for TONY | Phase 3 | Complexity vs control trade-off |
| Whisper local vs cloud STT | Phase 4 | Latency and accuracy comparison |
| Self-host everything vs managed cloud | Phase 6 | Cost and reliability analysis |
