# Multi-Agent Systems

<!-- Updated: 2026-11-29 -->

## What is a Multi-Agent System?

A **Multi-Agent System (MAS)** is a collection of AI agents that collaborate, compete, or coordinate to achieve goals that would be difficult for a single agent.

**Single agent:** One LLM + tools + memory  
**Multi-agent:** Multiple LLMs with different roles, capabilities, and memory — coordinated toward a shared goal

---

## Why Multi-Agent?

| Problem | Multi-Agent Solution |
|---|---|
| Task too long for one context window | Split across agents with handoffs |
| Specialized knowledge needed | Use specialized agents for each domain |
| Parallelism needed | Multiple agents work concurrently |
| Cross-checking needed | Critic agent reviews primary agent's work |
| Reliability needed | Multiple agents vote on the same question |

---

## Multi-Agent Patterns

### 1. Orchestrator + Workers
One orchestrator agent decomposes the task and delegates to specialist workers.
```
Orchestrator → Task decomposition
    ├── Research Agent → "Find information about X"
    ├── Coding Agent  → "Write code to do Y"
    └── Writer Agent  → "Summarize everything into a report"
```

### 2. Sequential Pipeline
Agents in a chain, each processing the previous agent's output.
```
Researcher → Analyst → Writer → Reviewer → Final Output
```

### 3. Parallel Fan-Out + Merge
Multiple agents run simultaneously, results are aggregated.
```
           ┌─ Agent A ─┐
Input ─────┼─ Agent B ─┼──► Aggregator ──► Final
           └─ Agent C ─┘
```

### 4. Critique + Refine
One agent produces output; another critiques it; the first refines.
```
Generator ──► Critic ──► Generator (refined) ──► Final
```

### 5. Debate / Voting
Multiple agents independently answer, then vote or debate.
```
Agent 1: "Answer is X"
Agent 2: "Answer is Y"
Agent 3: "Answer is X"
Arbitrator: "Majority says X → Final Answer: X"
```

---

## Popular Multi-Agent Frameworks

### LangGraph (Python)
- Graph-based: nodes are agents/functions, edges define flow
- Explicit state machine — you control what happens
- Best for: reliable, predictable multi-agent workflows
- Used by: production LangChain applications

### AutoGen (Python)
- Conversational agents that talk to each other
- Easy to prototype multi-agent conversations
- Used by: Microsoft research, rapid prototyping

### CrewAI (Python)
- Role-based agents with defined responsibilities
- Higher-level abstraction than LangGraph
- Used by: Business workflow automation

### OpenAI Swarm (Python, experimental)
- Lightweight, minimal framework
- Handoffs between agents
- Used by: OpenAI internal experiments

---

## Communication Between Agents

### Shared State (LangGraph)
```python
# State passed between nodes
state = {
    "task": "Research and summarize AI agents",
    "research_results": "",
    "summary": "",
    "approved": False
}
```

### Message Passing (AutoGen)
```python
# Agents exchange natural language messages
researcher.send_message("Research AI agent frameworks")
writer.receive_message("Write a summary of this research: ...")
```

### Blackboard / Shared Memory
All agents read/write to a shared data store (database, file, in-memory dict).

---

## Agent Communication Protocol

For TONY's multi-agent system, agents communicate via:

```
Orchestrator
    │  Task: {type, params, priority}
    │
    ▼
Worker Agent
    │  Result: {status, output, evidence, next_action}
    │
    ▼
Orchestrator
    │  Aggregates results
    │  Decides next step
    ▼
Final Output
```

Each message should include:
- `agent_id`: who sent it
- `task_id`: which task this relates to
- `timestamp`: when it was sent
- `status`: success/failure/partial
- `content`: the actual payload

---

## Security in Multi-Agent Systems

| Risk | Mitigation |
|---|---|
| Agent A injects malicious instruction into Agent B | Treat inter-agent messages as untrusted |
| Runaway agent loops | Maximum iteration limits |
| Unauthorized tool use | Explicit tool whitelists per agent |
| Data leakage across agents | Compartmentalize data access |
| Prompt injection via retrieved content | Sanitize external content before passing |

**Key rule:** Even if Agent A is "trusted," validate its outputs before executing actions.

---

## Multi-Agent Design for TONY

```
Voice Input
    │
    ▼
TONY Orchestrator
    │
    ├──── When task needs research:
    │         Research Agent
    │         → web_search, fetch_url
    │         → Returns: summary + sources
    │
    ├──── When task needs code:
    │         Coding Agent
    │         → read_file, write_file, execute_code
    │         → Returns: code + test results
    │
    ├──── When task needs knowledge lookup:
    │         Knowledge Agent
    │         → search_knowledge (MCP)
    │         → Returns: relevant knowledge + source files
    │
    └──── When task needs communication:
              Communication Agent
              → draft_email, send_message
              → Returns: draft for user approval
    │
    ▼
Voice Output
```

**Shared memory:** All agents read from the Personal AI Brain (via MCP or RAG).  
**Coordination:** Orchestrator manages task queue and agent lifecycle.  
**Human-in-the-loop:** Destructive actions (send email, execute code) require explicit user approval.
