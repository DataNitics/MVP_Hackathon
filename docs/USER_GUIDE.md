# User Guide — Personal AI Brain

<!-- Updated: 2026-11-29 -->

## Overview

This guide explains how to use the Personal AI Brain — the knowledge layer that enables any AI model to understand your background, skills, and projects.

---

## 1. What You Can Do

| Feature | How |
|---|---|
| Browse your knowledge files | Go to `/brain` in CareerPath |
| Search knowledge | Use the search bar on `/brain` |
| Read a knowledge file | Click any file in the browser |
| Update your profile | Edit `knowledge/profile/profile.md` directly |
| Add a learning entry | Add to `knowledge/learning/learning_history.md` |
| Log an experiment | Add to `knowledge/experiments/experiments.md` |
| Use with Claude Desktop | Configure the MCP server |
| Use with any AI as context | Copy relevant knowledge files into AI's context |

---

## 2. Knowledge Browser (/brain)

Navigate to `http://localhost:3000/brain` (or your deployed URL).

### Browsing by Category
Click a category pill at the top:
- **Profile** — your personal AI profile, skills, preferences
- **Learning** — study history, completed lessons, assessments
- **Technical** — AI, ML, RAG, agents, embeddings reference notes
- **Projects** — TONY, future project plans
- **Experiments** — experiment logs
- **Decisions** — architecture decision records

### Searching
Type in the search bar. Results show file name, category, and an excerpt with your query highlighted.

### Reading a File
Click any file to view its full Markdown content in the right panel.

---

## 3. Using Your Knowledge with AI Models

### With ChatGPT
1. Open `CHATGPT_CONTEXT.md`
2. Copy the contents
3. Paste as the first message in a new ChatGPT conversation
4. ChatGPT now has your full project context

### With Claude Desktop (via MCP)
1. Install Python and the MCP package:
   ```bash
   pip install mcp sentence-transformers chromadb
   ```
2. Configure Claude Desktop:
   ```json
   // ~/.claude/claude_desktop_config.json
   {
     "mcpServers": {
       "personal-ai-brain": {
         "command": "python",
         "args": ["d:/Hackathon JMSIT/New folder/MVP_Hackathon/knowledge/mcp_server.py"],
         "env": {
           "KNOWLEDGE_BASE_PATH": "d:/Hackathon JMSIT/New folder/MVP_Hackathon/knowledge"
         }
       }
     }
   }
   ```
3. Restart Claude Desktop
4. Claude can now search your knowledge base using tools

### With Any AI via File Attachment
Attach any `knowledge/` Markdown file directly to AI conversations. The files are designed to be self-contained and readable by any AI.

### With Gemini
Read `GEMINI.md` for Gemini-specific instructions. Paste relevant knowledge files as context at the start of your conversation.

---

## 4. Keeping Knowledge Up to Date

### After Completing a Lesson
Add an entry to `knowledge/learning/completed_lessons.md`:
```markdown
### Lesson N: [Topic Name]
**Score:** X/10  
**Key concepts covered:**
- Concept 1
- Concept 2
```

Also update `knowledge/learning/learning_history.md` to mark the lesson complete.

### After Starting a New Project
Create a new file in `knowledge/projects/`:
```markdown
# Project Name
<!-- Updated: YYYY-MM-DD -->

## Project Overview
...
```

### After Making an Architecture Decision
Add an entry to `knowledge/decisions/architecture_decisions.md`:
```markdown
## ADR-NNN: Title
**Date:** YYYY-MM-DD  
**Status:** Proposed / Accepted / Rejected  
**Context:** Why is this decision needed?  
**Decision:** What was decided?  
**Consequences:** What are the trade-offs?
```

### After an Experiment
Add to `knowledge/experiments/experiments.md`:
```markdown
### EXP-NNN: [Name]
**Date:** YYYY-MM-DD  
**Goal:** What you were testing  
**Result:** What happened  
**Learning:** What you learned  
**Decision:** What you will do with this knowledge
```

---

## 5. Building the RAG Index

For semantic search (find related content even without exact keyword matches):

```powershell
# Install dependencies (once)
pip install sentence-transformers chromadb

# Build the index
python knowledge/rag_pipeline.py index

# Test a query
python knowledge/rag_pipeline.py query "How does attention work in transformers?"

# Interactive mode
python knowledge/rag_pipeline.py interactive
```

Rebuild the index after adding or significantly changing knowledge files:
```powershell
python knowledge/rag_pipeline.py index --rebuild
```

---

## 6. Portable Knowledge Export

Your knowledge files are plain Markdown — take them anywhere:

```powershell
# Copy all knowledge files to a portable location
Copy-Item -Recurse "knowledge" "$env:USERPROFILE\Documents\AI-Brain"

# View any file without CareerPath
Get-Content "knowledge\profile\profile.md"
```

The knowledge files work independently of the CareerPath application — they don't require a database, server, or any dependencies to read.

---

## 7. Backup

Since there is no git repository yet, manually back up important files:

```powershell
# Backup knowledge base
Compress-Archive -Path "knowledge" -DestinationPath "backup_knowledge_$(Get-Date -Format 'yyyyMMdd').zip"

# Backup docs
Compress-Archive -Path "docs" -DestinationPath "backup_docs_$(Get-Date -Format 'yyyyMMdd').zip"
```

**After initializing git:**
```bash
git add .
git commit -m "Knowledge base update: $(date)"
```

---

## 8. Troubleshooting

### `/brain` page shows "Unauthorized"
You need to be signed in to CareerPath. Go to `/login` first.

### Search returns no results
- Try shorter queries (1-2 keywords)
- Try different category filter
- Check that the knowledge files exist in `knowledge/`

### MCP server not connecting
- Verify Python is installed: `python --version`
- Verify the path in `claude_desktop_config.json` is correct
- Check the error in Claude Desktop's MCP logs
- Run the server manually: `python knowledge/mcp_server.py`

### RAG index empty
Run `python knowledge/rag_pipeline.py index` to build it.

### File not found in browser
The browser only shows `.md` files in the valid categories. Check the file is in `knowledge/{category}/filename.md`.
