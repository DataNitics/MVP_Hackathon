#!/usr/bin/env python3
"""
Personal AI Brain — MCP Server
===============================
Exposes knowledge base files as searchable tools for any MCP-compatible
AI host (Claude Desktop, custom agents, TONY, etc.)

Transport: stdio (run as subprocess)
Protocol: MCP 1.0 (JSON-RPC 2.0)

Usage:
    python knowledge/mcp_server.py

Claude Desktop config (~/.claude/claude_desktop_config.json):
    {
      "mcpServers": {
        "personal-ai-brain": {
          "command": "python",
          "args": ["path/to/knowledge/mcp_server.py"],
          "env": {
            "KNOWLEDGE_BASE_PATH": "path/to/knowledge"
          }
        }
      }
    }

Security notes:
    - All file access is restricted to KNOWLEDGE_BASE_PATH
    - Path traversal is prevented (no ../ allowed)
    - Write operations require explicit confirmation (not implemented in Phase 1)
    - No network access or database connection in this server
"""

import asyncio
import json
import logging
import os
import re
import sys
from pathlib import Path
from typing import Any

# Configure logging to stderr (stdout is used for MCP protocol)
logging.basicConfig(
    stream=sys.stderr,
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s"
)
logger = logging.getLogger("personal-ai-brain-mcp")

# ─────────────────────────────────────────────────────────────────────────────
# Configuration
# ─────────────────────────────────────────────────────────────────────────────

# Resolve knowledge base path from env or default to sibling directory
_script_dir = Path(__file__).parent.resolve()
KNOWLEDGE_BASE_PATH = Path(
    os.environ.get("KNOWLEDGE_BASE_PATH", str(_script_dir))
).resolve()

# Valid knowledge categories (directory names under KNOWLEDGE_BASE_PATH)
VALID_CATEGORIES = ["profile", "learning", "technical", "projects", "experiments", "decisions"]

logger.info(f"Knowledge base: {KNOWLEDGE_BASE_PATH}")


# ─────────────────────────────────────────────────────────────────────────────
# Security Utilities
# ─────────────────────────────────────────────────────────────────────────────

def safe_path(relative_path: str) -> Path | None:
    """
    Resolve a relative path safely within KNOWLEDGE_BASE_PATH.
    Returns None if the path would escape the knowledge base directory.
    """
    # Reject any path containing traversal sequences
    if ".." in relative_path or relative_path.startswith("/") or "\\" in relative_path:
        logger.warning(f"Path traversal attempt blocked: {relative_path!r}")
        return None

    resolved = (KNOWLEDGE_BASE_PATH / relative_path).resolve()

    # Ensure the resolved path is still within the knowledge base
    try:
        resolved.relative_to(KNOWLEDGE_BASE_PATH)
        return resolved
    except ValueError:
        logger.warning(f"Path escape attempt blocked: {relative_path!r} -> {resolved}")
        return None


# ─────────────────────────────────────────────────────────────────────────────
# Knowledge Operations
# ─────────────────────────────────────────────────────────────────────────────

def _try_rag_search(query: str, category: str | None = None) -> list[dict] | None:
    """Use ChromaDB semantic search when indexed and dependencies are installed."""
    chroma_dir = KNOWLEDGE_BASE_PATH / ".chroma_db"
    if not chroma_dir.is_dir():
        return None
    try:
        if str(_script_dir) not in sys.path:
            sys.path.insert(0, str(_script_dir))
        from rag_pipeline import KnowledgeRAG

        rag = KnowledgeRAG()
        hits = rag.query(query, n_results=8, category_filter=category if category in VALID_CATEGORIES else None)
        if not hits:
            return None
        return [
            {
                "file": h.get("file", ""),
                "category": h.get("category", ""),
                "path": h.get("source", ""),
                "excerpt": h.get("text", ""),
                "score": h.get("score", 0.0),
                "occurrences": 1,
            }
            for h in hits
        ]
    except Exception as exc:
        logger.debug(f"RAG search unavailable, falling back to keyword search: {exc}")
        return None


def search_knowledge_files(query: str, category: str | None = None) -> list[dict]:
    """
    Search knowledge files for a query string.
    Uses semantic RAG search when indexed, otherwise falls back to keyword search.
    
    Args:
        query: Search term (case-insensitive)
        category: Optional category to restrict search (e.g., "technical")
    
    Returns:
        List of dicts: {file, category, excerpt, relevance_score}
    """
    if not query or len(query.strip()) < 2:
        return [{"error": "Query must be at least 2 characters"}]

    rag_results = _try_rag_search(query.strip(), category)
    if rag_results is not None:
        return rag_results

    query_lower = query.lower().strip()
    results = []

    # Determine which directories to search
    if category and category in VALID_CATEGORIES:
        search_dirs = [KNOWLEDGE_BASE_PATH / category]
    else:
        search_dirs = [KNOWLEDGE_BASE_PATH / cat for cat in VALID_CATEGORIES]

    for search_dir in search_dirs:
        if not search_dir.is_dir():
            continue

        cat_name = search_dir.name

        for filepath in search_dir.glob("*.md"):
            try:
                content = filepath.read_text(encoding="utf-8")
                content_lower = content.lower()

                if query_lower not in content_lower:
                    continue

                # Find all occurrences and extract best excerpt
                occurrences = [m.start() for m in re.finditer(re.escape(query_lower), content_lower)]
                relevance_score = len(occurrences)

                # Extract excerpt around the first occurrence
                idx = occurrences[0]
                start = max(0, idx - 150)
                end = min(len(content), idx + 400)

                # Try to start at a paragraph boundary
                paragraph_start = content.rfind("\n\n", 0, idx)
                if paragraph_start > start:
                    start = paragraph_start + 2

                excerpt = content[start:end].strip()
                if start > 0:
                    excerpt = "..." + excerpt
                if end < len(content):
                    excerpt = excerpt + "..."

                results.append({
                    "file": filepath.name,
                    "category": cat_name,
                    "path": f"{cat_name}/{filepath.name}",
                    "excerpt": excerpt,
                    "occurrences": relevance_score,
                })

            except (OSError, UnicodeDecodeError) as e:
                logger.error(f"Error reading {filepath}: {e}")

    # Sort by relevance (number of occurrences)
    results.sort(key=lambda x: x.get("occurrences", 0), reverse=True)
    return results[:10]  # Return top 10 results


def read_knowledge_file(path: str) -> str:
    """
    Read a knowledge file by its relative path (e.g., "profile/profile.md").
    
    Args:
        path: Relative path within knowledge base (e.g., "technical/rag.md")
    
    Returns:
        File contents as string, or error message
    """
    resolved = safe_path(path)
    if resolved is None:
        return f"Error: Invalid path {path!r}. Path must be within the knowledge base."

    if not resolved.exists():
        return f"Error: File not found: {path}"

    if not resolved.is_file():
        return f"Error: {path} is not a file."

    if resolved.suffix != ".md":
        return f"Error: Only Markdown (.md) files can be read."

    try:
        return resolved.read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError) as e:
        return f"Error reading file: {e}"


def list_knowledge_files(category: str | None = None) -> list[dict]:
    """
    List all knowledge files, optionally filtered by category.
    
    Args:
        category: Optional category name to filter by
    
    Returns:
        List of dicts: {file, category, path, size_chars}
    """
    files = []

    if category and category in VALID_CATEGORIES:
        search_dirs = [KNOWLEDGE_BASE_PATH / category]
    else:
        search_dirs = [KNOWLEDGE_BASE_PATH / cat for cat in VALID_CATEGORIES]

    for search_dir in search_dirs:
        if not search_dir.is_dir():
            continue

        cat_name = search_dir.name
        for filepath in sorted(search_dir.glob("*.md")):
            try:
                size = len(filepath.read_text(encoding="utf-8"))
                files.append({
                    "file": filepath.name,
                    "category": cat_name,
                    "path": f"{cat_name}/{filepath.name}",
                    "size_chars": size,
                })
            except (OSError, UnicodeDecodeError):
                pass

    return files


def get_profile_summary() -> str:
    """
    Get a concise summary of the user's profile for quick context injection.
    """
    parts = []

    profile_path = KNOWLEDGE_BASE_PATH / "profile" / "profile.md"
    if profile_path.exists():
        content = profile_path.read_text(encoding="utf-8")
        # Extract up to 1500 chars from the profile
        parts.append("## User Profile\n" + content[:1500])

    skills_path = KNOWLEDGE_BASE_PATH / "profile" / "skills.md"
    if skills_path.exists():
        content = skills_path.read_text(encoding="utf-8")
        # Extract the overview section
        lines = content.split("\n")
        summary_lines = []
        for line in lines[:40]:  # First 40 lines
            summary_lines.append(line)
        parts.append("## Skills Summary\n" + "\n".join(summary_lines))

    return "\n\n---\n\n".join(parts) if parts else "Profile not found."


# ─────────────────────────────────────────────────────────────────────────────
# MCP Protocol Implementation (stdio transport)
# ─────────────────────────────────────────────────────────────────────────────

TOOL_DEFINITIONS = [
    {
        "name": "search_knowledge",
        "description": (
            "Search the Personal AI Brain knowledge base for information about "
            "the user's skills, learning history, technical topics, projects, and decisions. "
            "Returns relevant excerpts from matching files."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "query": {
                    "type": "string",
                    "description": "Search query (keywords or phrases)",
                },
                "category": {
                    "type": "string",
                    "enum": VALID_CATEGORIES,
                    "description": "Optional: restrict search to a specific category",
                },
            },
            "required": ["query"],
        },
    },
    {
        "name": "read_knowledge_file",
        "description": (
            "Read the full contents of a specific knowledge file. "
            "Use this after search_knowledge identifies a relevant file."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "path": {
                    "type": "string",
                    "description": "Relative path to the file (e.g., 'technical/rag.md')",
                },
            },
            "required": ["path"],
        },
    },
    {
        "name": "list_knowledge_files",
        "description": (
            "List all knowledge files in the Personal AI Brain, "
            "optionally filtered by category."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "category": {
                    "type": "string",
                    "enum": VALID_CATEGORIES,
                    "description": "Optional: filter to a specific category",
                },
            },
        },
    },
    {
        "name": "get_profile_summary",
        "description": (
            "Get a quick summary of the user's profile, background, and skills. "
            "Use this at the start of a session to understand who you are helping."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {},
        },
    },
]

RESOURCE_DEFINITIONS = [
    {
        "uri": f"knowledge://{cat}/{filename}",
        "name": f"{cat.title()}: {filename}",
        "mimeType": "text/markdown",
    }
    for cat in VALID_CATEGORIES
    for filename in (
        [f.name for f in (KNOWLEDGE_BASE_PATH / cat).glob("*.md")]
        if (KNOWLEDGE_BASE_PATH / cat).is_dir()
        else []
    )
]


def handle_request(request: dict) -> dict:
    """
    Dispatch a JSON-RPC 2.0 request to the appropriate handler.
    Returns a JSON-RPC 2.0 response dict.
    """
    req_id = request.get("id")
    method = request.get("method", "")
    params = request.get("params", {})

    def success(result: Any) -> dict:
        return {"jsonrpc": "2.0", "id": req_id, "result": result}

    def error(code: int, message: str, data: Any = None) -> dict:
        err = {"code": code, "message": message}
        if data is not None:
            err["data"] = data
        return {"jsonrpc": "2.0", "id": req_id, "error": err}

    # ── MCP lifecycle ──────────────────────────────────────────────────────
    if method == "initialize":
        return success({
            "protocolVersion": "2024-11-05",
            "capabilities": {
                "tools": {"listChanged": False},
                "resources": {"listChanged": False},
            },
            "serverInfo": {
                "name": "personal-ai-brain",
                "version": "1.0.0",
            },
        })

    if method == "notifications/initialized":
        return None  # No response for notifications

    if method == "ping":
        return success({})

    # ── Tool operations ────────────────────────────────────────────────────
    if method == "tools/list":
        return success({"tools": TOOL_DEFINITIONS})

    if method == "tools/call":
        tool_name = params.get("name", "")
        arguments = params.get("arguments", {})

        logger.info(f"Tool call: {tool_name}({json.dumps(arguments)[:100]})")

        if tool_name == "search_knowledge":
            query = arguments.get("query", "")
            category = arguments.get("category")
            results = search_knowledge_files(query, category)

            if not results:
                text = f"No results found for query: {query!r}"
            elif results and "error" in results[0]:
                text = results[0]["error"]
            else:
                lines = [f"Found {len(results)} result(s) for '{query}':\n"]
                for r in results:
                    lines.append(f"**{r['path']}** ({r['occurrences']} mention(s)):")
                    lines.append(r["excerpt"])
                    lines.append("")
                text = "\n".join(lines)

            return success({
                "content": [{"type": "text", "text": text}],
                "isError": False,
            })

        if tool_name == "read_knowledge_file":
            path = arguments.get("path", "")
            content = read_knowledge_file(path)
            is_error = content.startswith("Error:")
            return success({
                "content": [{"type": "text", "text": content}],
                "isError": is_error,
            })

        if tool_name == "list_knowledge_files":
            category = arguments.get("category")
            files = list_knowledge_files(category)
            if not files:
                text = "No knowledge files found."
            else:
                lines = [f"Knowledge base contains {len(files)} file(s):\n"]
                for f in files:
                    lines.append(f"- `{f['path']}` ({f['size_chars']:,} chars)")
                text = "\n".join(lines)
            return success({
                "content": [{"type": "text", "text": text}],
                "isError": False,
            })

        if tool_name == "get_profile_summary":
            summary = get_profile_summary()
            return success({
                "content": [{"type": "text", "text": summary}],
                "isError": False,
            })

        return error(-32601, f"Unknown tool: {tool_name}")

    # ── Resource operations ────────────────────────────────────────────────
    if method == "resources/list":
        return success({"resources": RESOURCE_DEFINITIONS})

    if method == "resources/read":
        uri = params.get("uri", "")
        # Parse knowledge://category/filename.md
        match = re.match(r"^knowledge://([^/]+)/(.+)$", uri)
        if not match:
            return error(-32602, f"Invalid resource URI: {uri}")

        cat, filename = match.group(1), match.group(2)
        path = f"{cat}/{filename}"
        content = read_knowledge_file(path)

        return success({
            "contents": [
                {
                    "uri": uri,
                    "mimeType": "text/markdown",
                    "text": content,
                }
            ]
        })

    # ── Prompts (not implemented in Phase 1) ──────────────────────────────
    if method == "prompts/list":
        return success({"prompts": []})

    # ── Unknown method ─────────────────────────────────────────────────────
    return error(-32601, f"Method not found: {method}")


async def run_stdio_server() -> None:
    """
    Main server loop — reads JSON-RPC requests from stdin, writes responses to stdout.
    """
    logger.info("Personal AI Brain MCP server started (stdio transport)")
    logger.info(f"Serving {len(RESOURCE_DEFINITIONS)} resources from {KNOWLEDGE_BASE_PATH}")

    while True:
        try:
            line = await asyncio.to_thread(sys.stdin.buffer.readline)
            if not line:
                logger.info("stdin closed — shutting down")
                break

            line_str = line.decode("utf-8").strip()
            if not line_str:
                continue

            try:
                request = json.loads(line_str)
            except json.JSONDecodeError as e:
                response = {
                    "jsonrpc": "2.0",
                    "id": None,
                    "error": {"code": -32700, "message": f"Parse error: {e}"},
                }
                _write_response(response)
                continue

            response = handle_request(request)

            # Notifications return None — no response
            if response is not None:
                _write_response(response)

        except asyncio.CancelledError:
            break
        except Exception as e:
            logger.exception(f"Unexpected error: {e}")


def _write_response(response: dict) -> None:
    """Write a JSON-RPC response to stdout (newline-delimited JSON)."""
    data = json.dumps(response, ensure_ascii=False) + "\n"
    sys.stdout.buffer.write(data.encode("utf-8"))
    sys.stdout.buffer.flush()


# ─────────────────────────────────────────────────────────────────────────────
# Entry point
# ─────────────────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    try:
        asyncio.run(run_stdio_server())
    except KeyboardInterrupt:
        logger.info("Server stopped by user")
