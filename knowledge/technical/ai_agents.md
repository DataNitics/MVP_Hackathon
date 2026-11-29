# AI Agents

<!-- Updated: 2026-11-29 -->

## What is an AI Agent?

An AI agent is a system that **perceives its environment, makes decisions, and takes actions** to achieve a goal — going beyond single-turn question answering into multi-step, autonomous task execution.

**Key distinction:**
- **LLM (chain):** Input → LLM → Output (one shot)
- **AI Agent:** Input → LLM → Action → Observation → LLM → Action → ... → Final Output

---

## Core Agent Components

```
┌─────────────────────────────────────────────────────┐
│                    AI AGENT                         │
│                                                     │
│  ┌─────────┐    ┌─────────┐    ┌─────────────────┐ │
│  │  BRAIN  │───▶│ PLANNER │───▶│    EXECUTOR     │ │
│  │  (LLM)  │    │         │    │  (Tool Runner)  │ │
│  └────▲────┘    └────┬────┘    └────────┬────────┘ │
│       │              │                  │           │
│  ┌────┴────┐    ┌────▼────┐    ┌────────▼────────┐ │
│  │ MEMORY  │    │ TOOLS   │    │  ENVIRONMENT    │ │
│  │         │    │         │    │  (Files, APIs,  │ │
│  └─────────┘    └─────────┘    │   Browser...)   │ │
│                                └─────────────────┘ │
└─────────────────────────────────────────────────────┘
```

### 1. Brain (LLM)
The reasoning engine. Receives observations, plans next actions, generates final output.

### 2. Memory
- **Working memory:** Current conversation + observations in context
- **Long-term memory:** External storage (vector DB, files)
- **Episodic memory:** Past interactions recalled by similarity

### 3. Tools
Functions the agent can call:
- Web search, code execution, file read/write
- Database queries, API calls
- Other agents (multi-agent)

### 4. Planning
How the agent decomposes complex tasks:
- **ReAct:** Interleave reasoning traces and actions
- **Plan-and-Execute:** Plan all steps first, then execute
- **Tree-of-Thought:** Explore multiple reasoning paths

---

## ReAct Pattern

The most common agent pattern — **Re**asoning + **Act**ing:

```
User: "What is the capital of France and what's the weather there today?"

Thought: I need to find the capital of France and get current weather there.
Action: search("capital of France")
Observation: "Paris is the capital of France."

Thought: Now I need current weather in Paris.
Action: get_weather(city="Paris")
Observation: "Weather in Paris: 18°C, partly cloudy."

Thought: I have both pieces of information.
Final Answer: The capital of France is Paris. Current weather: 18°C, partly cloudy.
```

**Key properties:**
- Reasoning is explicit (Thought steps)
- Actions are tool calls with specific parameters
- Observations are tool outputs
- Loop continues until task is complete

---

## Agent Types for Personal AI Brain

### Research Agent
**Purpose:** Gather information on a topic  
**Tools:** web_search, fetch_url, summarize_document  
**Permissions:** Read-only web access, no file writes  

### Coding Agent
**Purpose:** Write, debug, and test code  
**Tools:** read_file, write_file, execute_code, run_tests  
**Permissions:** Sandboxed code execution, project files only  

### Learning Agent
**Purpose:** Track learning progress, explain concepts  
**Tools:** read_knowledge, update_learning_progress, fetch_documentation  
**Permissions:** Knowledge base read + write  

### Knowledge Agent
**Purpose:** Manage and query the Personal AI Brain  
**Tools:** search_knowledge, add_knowledge, update_knowledge  
**Permissions:** Knowledge base full access  

### Documentation Agent
**Purpose:** Generate and maintain documentation  
**Tools:** read_file, write_file, search_codebase  
**Permissions:** Read all, write docs/ and knowledge/  

### Security Agent
**Purpose:** Audit code and configurations for vulnerabilities  
**Tools:** read_file, search_codebase, check_secrets  
**Permissions:** Read-only  

---

## Agent Security Principles

| Principle | Implementation |
|---|---|
| Least privilege | Each agent has a minimal tool set |
| Human-in-the-loop | Destructive actions require approval |
| Sandboxing | Code execution is containerized |
| Audit logging | Every tool call is logged |
| Input validation | Agent inputs are sanitized |
| Output validation | Agent outputs are type-checked |

**Prompt injection defense:**
- System prompts are hardcoded, not assembled from user input
- Retrieved documents are clearly delimited as "external content"
- Agent cannot escalate its own permissions

---

## Popular Agent Frameworks

| Framework | Language | Style |
|---|---|---|
| LangGraph | Python | Graph-based, stateful |
| AutoGen | Python | Conversational multi-agent |
| CrewAI | Python | Role-based multi-agent |
| OpenAI Assistants | Any | Hosted, managed |
| Anthropic Claude tools | Any | Built-in tool use |
| Antigravity SDK | Python/TypeScript | Google's agent SDK |

---

## Multi-Step Tool Use Example (Python)

```python
from openai import OpenAI  # or Groq SDK (OpenAI-compatible)

client = OpenAI(api_key="...", base_url="https://api.groq.com/openai/v1")

tools = [
    {
        "type": "function",
        "function": {
            "name": "search_knowledge",
            "description": "Search the personal knowledge base",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {"type": "string"},
                    "category": {"type": "string"}
                },
                "required": ["query"]
            }
        }
    }
]

def run_agent(user_message: str):
    messages = [
        {"role": "system", "content": "You are a helpful assistant with access to the user's knowledge base."},
        {"role": "user", "content": user_message}
    ]
    
    while True:
        response = client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=messages,
            tools=tools,
            tool_choice="auto"
        )
        
        message = response.choices[0].message
        
        if message.tool_calls:
            # Execute tool calls
            messages.append(message)
            for tool_call in message.tool_calls:
                result = execute_tool(tool_call.function.name, 
                                     tool_call.function.arguments)
                messages.append({
                    "role": "tool",
                    "tool_call_id": tool_call.id,
                    "content": result
                })
        else:
            # No more tool calls — final answer
            return message.content
```

---

## Connection to TONY Project

TONY will use an agent architecture:
1. **Voice input** → Whisper STT → text query
2. **Agent loop** → planning, tool use, memory retrieval
3. **Tools:** web search, code execution, calendar, files, CareerPath data
4. **Memory:** Conversation history + long-term knowledge base
5. **Voice output** → TTS → spoken response

The Personal AI Brain knowledge base serves as TONY's core long-term memory.
