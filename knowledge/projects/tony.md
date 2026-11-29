# TONY — AI Employee Project

<!-- Updated: 2026-11-29 -->

## Project Overview

**TONY** is a planned autonomous AI employee designed to handle tasks through voice interaction, tool execution, persistent memory, and intelligent multi-step reasoning.

**Goal:** A personal AI assistant that can genuinely execute work — not just answer questions.

---

## Core Capabilities (Planned)

### 1. Voice Interaction
- **Speech-to-text:** Whisper (OpenAI) or Faster-Whisper (local)
- **Text-to-speech:** ElevenLabs, OpenAI TTS, or Coqui (local)
- **Wake word detection:** Custom or openWakeWord
- **Streaming:** Low-latency pipeline for natural conversation

### 2. Tool Execution
- Web search (Tavily or SerpAPI)
- Code execution (sandboxed Judge0 or local Docker)
- File management (read, write, organize)
- Calendar and task management
- API integrations (custom tools)

### 3. Memory Architecture
- **Short-term:** Current session conversation history (in-context)
- **Long-term:** Knowledge base in Personal AI Brain (RAG retrieval)
- **Episodic:** Past task summaries stored in vector DB
- **Semantic:** Facts about the user (profile, preferences, skills)

### 4. Task Execution
- Multi-step planning with LLM
- ReAct agent loop (reason → act → observe → repeat)
- Subtask delegation to specialized agents
- Progress tracking and error recovery

### 5. Multi-Agent Coordination
- **Orchestrator:** Plans and delegates tasks
- **Research sub-agent:** Information gathering
- **Coding sub-agent:** Code writing and debugging
- **Communication sub-agent:** Email drafting, messaging

---

## Architecture Design

```
                    ┌─────────────────┐
                    │  VOICE LAYER    │
                    │  STT  ◄──►  TTS │
                    └────────┬────────┘
                             │
                    ┌────────▼────────┐
                    │  ORCHESTRATOR   │
                    │  (Main Agent)   │
                    └──┬──────────┬───┘
                       │          │
            ┌──────────▼──┐  ┌────▼──────────┐
            │  MEMORY      │  │  TOOL ROUTER  │
            │  MANAGER     │  │               │
            └──┬──────┬────┘  └──┬────────┬───┘
               │      │          │        │
        ┌──────▼─┐ ┌──▼──────┐ ┌▼──────┐ ┌▼──────┐
        │SHORT-  │ │ LONG-   │ │ WEB   │ │ CODE  │
        │TERM    │ │ TERM    │ │SEARCH │ │ EXEC  │
        │(context│ │ (vector │ │       │ │       │
        │window) │ │  DB)    │ │       │ │       │
        └────────┘ └─────────┘ └───────┘ └───────┘
```

---

## Technology Stack (Planned)

| Component | Technology | Rationale |
|---|---|---|
| Core LLM | Qwen 2.5 / Llama 3.3 (vLLM) | Fast, capable, local |
| STT | Faster-Whisper (local) | No API cost, offline |
| TTS | Coqui TTS or OpenAI TTS | Quality voice output |
| Agent framework | LangGraph or custom | Graph-based state machine |
| Memory store | pgvector / ChromaDB | Vector search for RAG |
| Tool execution | Custom Python + Judge0 | Sandboxed, secure |
| API framework | FastAPI (Python) | Async, OpenAI-compatible |
| Frontend | React / Next.js | Familiar tech stack |

---

## Development Phases

### Phase 0: Foundation (Now)
- [x] Personal AI Brain knowledge base
- [ ] Basic LLM chat with Groq API
- [ ] Simple tool calling (web search)
- [ ] In-context memory (conversation history)

### Phase 1: Core Agent
- [ ] ReAct agent loop
- [ ] Tool registry (pluggable tools)
- [ ] Basic memory persistence
- [ ] Error handling and recovery

### Phase 2: Voice
- [ ] STT pipeline (Faster-Whisper)
- [ ] TTS pipeline (Coqui or OpenAI TTS)
- [ ] Voice activity detection
- [ ] Latency optimization (<2s response)

### Phase 3: Advanced Memory
- [ ] Long-term memory with vector DB
- [ ] Episodic memory (past task summaries)
- [ ] User preference learning
- [ ] Memory consolidation

### Phase 4: Multi-Agent
- [ ] Sub-agent orchestration
- [ ] Specialized agents (research, coding)
- [ ] Agent communication protocol
- [ ] Task handoff and coordination

### Phase 5: Commercial-Ready
- [ ] Authentication and multi-user
- [ ] Permission system
- [ ] Cost tracking
- [ ] Deployment automation

---

## Connection to CareerPath

TONY can consume CareerPath data:
- Student's assessment results → personalized advice
- Skills gap analysis → targeted learning suggestions
- Coding challenge performance → practice recommendations
- Resume scores → career development guidance

CareerPath's Groq client (`src/lib/groq/client.ts`) serves as a template for TONY's AI integration.

---

## Key Design Decisions

| Decision | Rationale |
|---|---|
| Local LLM preference | Privacy, cost, offline capability |
| Modular architecture | Easy to swap components |
| Human-in-the-loop for sensitive actions | Safety and trust |
| Personal AI Brain as core memory | Portable, model-agnostic |
| OpenAI-compatible APIs | Work with any compatible model |

---

## Risks and Mitigations

| Risk | Mitigation |
|---|---|
| High latency for voice | Stream responses, optimize STT/TTS |
| Incorrect tool execution | Sandboxing, dry-run mode |
| Memory retrieval failure | Fallback to in-context only |
| Agent loops indefinitely | Maximum iteration limits |
| Security vulnerabilities | Tool permission system, audit logs |
