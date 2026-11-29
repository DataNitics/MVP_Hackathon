# MCP — Model Context Protocol

<!-- Updated: 2026-11-29 -->

## What is MCP?

The **Model Context Protocol (MCP)** is an open protocol created by Anthropic (Nov 2024) that standardizes how AI models connect to external tools, data sources, and services.

**Problem MCP solves:** Every AI application had a custom way to give models access to tools (databases, files, APIs). MCP standardizes this so any MCP-compatible host (Claude, ChatGPT, custom agents) can connect to any MCP server.

**Analogy:** MCP is to AI tools what USB is to hardware peripherals — a universal connector.

---

## MCP Architecture

```
┌─────────────────────────────────────────┐
│                MCP HOST                 │
│  (Claude Desktop, custom agent, IDE)    │
│                                         │
│   ┌──────────────────────────────────┐  │
│   │          MCP CLIENT              │  │
│   │  Manages connections to servers  │  │
│   └──────────────┬───────────────────┘  │
└──────────────────┼──────────────────────┘
                   │ JSON-RPC 2.0 (stdio / SSE / HTTP)
        ┌──────────┼──────────┐
        │          │          │
   ┌────▼────┐ ┌───▼───┐ ┌───▼───┐
   │ MCP     │ │ MCP   │ │ MCP   │
   │ Server  │ │Server │ │Server │
   │         │ │       │ │       │
   │ Files   │ │  DB   │ │ APIs  │
   └─────────┘ └───────┘ └───────┘
```

### Three Actors
- **Host:** The AI application (Claude Desktop, custom app)
- **Client:** Library inside the host that manages MCP connections
- **Server:** External program that exposes tools/resources

---

## MCP Primitives

### 1. Tools
Functions the AI can call to perform actions.
```json
{
  "name": "search_knowledge",
  "description": "Search the personal knowledge base",
  "inputSchema": {
    "type": "object",
    "properties": {
      "query": {"type": "string"},
      "limit": {"type": "number"}
    },
    "required": ["query"]
  }
}
```

### 2. Resources
Data sources the AI can read (like files or database rows).
```json
{
  "uri": "knowledge://profile/skills",
  "name": "Skills Inventory",
  "mimeType": "text/markdown"
}
```

### 3. Prompts
Reusable prompt templates the AI can use.
```json
{
  "name": "career_guidance_context",
  "description": "System prompt with user profile context",
  "arguments": [{"name": "user_id", "required": true}]
}
```

---

## Transport Layers

| Transport | Use Case |
|---|---|
| `stdio` | Local server run as subprocess |
| `SSE` (Server-Sent Events) | Remote server, one-way streaming |
| `HTTP + SSE` | Bidirectional remote server |

**Recommended for local development:** `stdio` transport.

---

## Implementing an MCP Server (Python)

```python
# server.py — Personal AI Brain MCP Server
from mcp.server import Server
from mcp.server.stdio import stdio_server
from mcp.types import Tool, TextContent
import asyncio
import os

server = Server("personal-ai-brain")

@server.list_tools()
async def list_tools():
    return [
        Tool(
            name="search_knowledge",
            description="Search the personal knowledge base files",
            inputSchema={
                "type": "object",
                "properties": {
                    "query": {"type": "string", "description": "Search query"},
                    "category": {
                        "type": "string",
                        "enum": ["profile", "learning", "technical", "projects"],
                        "description": "Knowledge category to search"
                    }
                },
                "required": ["query"]
            }
        ),
        Tool(
            name="get_profile",
            description="Get the user's personal AI profile",
            inputSchema={"type": "object", "properties": {}}
        )
    ]

@server.call_tool()
async def call_tool(name: str, arguments: dict):
    if name == "search_knowledge":
        query = arguments["query"]
        category = arguments.get("category", "technical")
        # Simple file-based search (replace with vector search later)
        results = search_knowledge_files(query, category)
        return [TextContent(type="text", text=results)]
    
    elif name == "get_profile":
        with open("knowledge/profile/profile.md", "r") as f:
            content = f.read()
        return [TextContent(type="text", text=content)]

def search_knowledge_files(query: str, category: str) -> str:
    """Simple keyword search across knowledge files."""
    knowledge_dir = f"knowledge/{category}"
    results = []
    
    if not os.path.exists(knowledge_dir):
        return f"Category '{category}' not found."
    
    for filename in os.listdir(knowledge_dir):
        if filename.endswith(".md"):
            filepath = os.path.join(knowledge_dir, filename)
            with open(filepath, "r") as f:
                content = f.read()
            if query.lower() in content.lower():
                # Return relevant excerpt
                idx = content.lower().find(query.lower())
                start = max(0, idx - 200)
                end = min(len(content), idx + 500)
                results.append(f"**{filename}:**\n...{content[start:end]}...\n")
    
    return "\n---\n".join(results) if results else f"No results for '{query}' in {category}."

async def main():
    async with stdio_server() as (read_stream, write_stream):
        await server.run(read_stream, write_stream, server.create_initialization_options())

if __name__ == "__main__":
    asyncio.run(main())
```

---

## MCP Security Model

| Principle | Implementation |
|---|---|
| Least privilege | Servers only expose explicitly declared tools |
| User consent | Hosts must show users what tools are being called |
| No ambient authority | Server can't access resources it wasn't given |
| Sandboxed | Each server runs in its own process |

**For this project:**
- Read tools: search, retrieve — open
- Write tools: update knowledge files — require user confirmation
- No access to: Supabase admin, production database, server credentials

---

## MCP Configuration for Claude Desktop

```json
// claude_desktop_config.json
{
  "mcpServers": {
    "personal-ai-brain": {
      "command": "python",
      "args": ["path/to/knowledge/mcp_server.py"],
      "env": {
        "KNOWLEDGE_BASE_PATH": "path/to/knowledge/"
      }
    }
  }
}
```

---

## MCP vs. Function Calling

| Feature | MCP | Function Calling |
|---|---|---|
| Standardized | ✅ Open protocol | ❌ Provider-specific |
| Multi-model | ✅ Any MCP host | ❌ Tied to one provider |
| Discovery | ✅ Dynamic tool listing | ❌ Hardcoded in prompt |
| Security | ✅ Explicit permissions | ⚠️ Trust the model |
| Complexity | Higher setup | Lower setup |

---

## Implementation Plan for This Project

**Phase 1 (Immediate):** File-based MCP server with read-only knowledge access
- Tools: `search_knowledge`, `get_profile`, `get_learning_history`, `get_project_info`
- Resources: Individual knowledge files

**Phase 2 (Next):** Add vector search to MCP tools
- Replace keyword search with embedding-based retrieval

**Phase 3 (Future):** Write tools with approval
- `update_learning_progress`, `add_experiment_note` (with user confirmation)
