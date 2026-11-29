# Learning Roadmap

<!-- Updated: 2026-11-29 -->

## Immediate Goals (Next 3 Months)

### Priority 1: RAG Implementation (Practical)
- [ ] Implement a local RAG pipeline with ChromaDB or pgvector
- [ ] Build chunking and embedding pipeline for Markdown files
- [ ] Implement retrieval with cosine similarity
- [ ] Add reranking with cross-encoder
- [ ] Evaluate retrieval quality with custom test set
- [ ] Integrate RAG into CareerPath knowledge layer

### Priority 2: MCP Server Development
- [ ] Read complete MCP specification
- [ ] Build a simple MCP server with knowledge search tools
- [ ] Expose `knowledge/` files as MCP resources
- [ ] Test with Claude Desktop / compatible clients
- [ ] Add write tools with approval mechanism

### Priority 3: AI Agent Architecture
- [ ] Study LangGraph agent loop patterns
- [ ] Build a simple ReAct agent with tool use
- [ ] Add memory (short-term + long-term) to agent
- [ ] Implement TONY's core agent loop
- [ ] Test multi-turn reasoning with tool calls

---

## Medium-Term Goals (3–6 Months)

### TypeScript Advanced Patterns
- [ ] Generic types and conditional types
- [ ] Discriminated unions for AI response types
- [ ] Type-safe API client generation

### System Design for AI Applications
- [ ] Study scalable RAG architectures
- [ ] Learn streaming and async patterns for AI
- [ ] Understand vector database scaling

### TONY Development
- [ ] Voice input pipeline (Whisper or similar)
- [ ] Voice output (TTS integration)
- [ ] Tool execution framework (sandboxed)
- [ ] Long-term memory module
- [ ] Multi-agent coordination for TONY's subtasks

---

## Long-Term Goals (6–12 Months)

### Commercial AI Product
- [ ] Identify a specific problem domain for a commercial AI product
- [ ] Design multi-agent system architecture
- [ ] Implement production deployment pipeline
- [ ] Build evaluation and monitoring

### Advanced Topics to Study
- [ ] Fine-tuning (LoRA, QLoRA)
- [ ] RLHF and alignment techniques
- [ ] Multimodal models (vision + language)
- [ ] Inference optimization (quantization, speculative decoding)
- [ ] Distributed inference and serving

---

## Resources Identified

| Resource | Topic | Priority |
|---|---|---|
| LangChain docs | RAG implementation | High |
| ChromaDB getting started | Vector DB | High |
| Anthropic MCP specification | MCP | High |
| LangGraph tutorials | Agent loops | High |
| Hugging Face course | Fine-tuning | Medium |
| Pinecone learning center | Vector DBs | Medium |
