# Completed Lessons

<!-- Updated: 2026-11-29 -->

## Lesson Log

Each entry represents a formally completed lesson with verified understanding.

---

### Lesson 1: AI Fundamentals
**Score:** 10/10  
**Key concepts covered:**
- What is AI, ML, and deep learning
- History of AI: from rule-based systems to neural networks
- Narrow AI vs. General AI vs. Superintelligence
- Current state of AI (2024-2026): LLMs, diffusion models, multimodal
- Practical applications and limitations

---

### Lesson 2: Tokenization
**Score:** 10/10  
**Key concepts covered:**
- Why text must be tokenized before LLMs can process it
- Byte Pair Encoding (BPE): merge rules, vocabulary building
- WordPiece tokenization (BERT-style)
- SentencePiece: language-agnostic tokenization
- Tokenizer vocabulary sizes and their trade-offs
- Token counting and cost implications
- Subword tokenization handling of unknown words

---

### Lesson 3: Embeddings
**Score:** 10/10  
**Key concepts covered:**
- Word embeddings vs. sentence embeddings vs. document embeddings
- Word2Vec: CBOW and Skip-gram
- GloVe: global co-occurrence statistics
- Contextual embeddings (BERT, sentence-transformers)
- Embedding dimensions and their meaning
- Semantic similarity search using embeddings
- Dense vs. sparse embeddings

---

### Lesson 4: Vector Mathematics
**Score:** 10/10  
**Key concepts covered:**
- Vectors and vector spaces
- Dot product and its geometric interpretation
- Cosine similarity: measuring angle between vectors
- Euclidean distance vs. cosine similarity (when to use each)
- Vector norms (L1, L2)
- Dimensionality reduction concepts (PCA overview)
- Matrix multiplication fundamentals

---

### Lesson 5: Transformers
**Score:** 10/10  
**Key concepts covered:**
- "Attention Is All You Need" paper overview
- Encoder vs. decoder architectures
- Encoder-decoder (BERT, T5): bidirectional, good for understanding
- Decoder-only (GPT family): autoregressive, good for generation
- Positional encoding: why transformers need position information
- Layer normalization, residual connections
- Feed-forward sublayers
- Transformer scaling laws

---

### Lesson 6: Attention Mechanisms
**Score:** 10/10  
**Key concepts covered:**
- Self-attention: how tokens attend to each other
- Query, Key, Value (Q, K, V) matrices
- Scaled dot-product attention formula
- Multi-head attention: parallel attention with different heads
- Masked attention in decoders (causal masking)
- Cross-attention in encoder-decoder models
- Computational complexity: O(n²) in sequence length
- Flash Attention and efficient attention variants (overview)

---

### Lesson 7: Prompt Engineering
**Score:** 10/10  
**Key concepts covered:**
- Zero-shot prompting
- Few-shot prompting: in-context learning
- Chain-of-thought (CoT) prompting
- System prompts vs. user prompts
- Role-playing prompts
- Temperature and sampling parameters
- Top-p and top-k sampling
- Prompt injection risks
- ReAct pattern (reasoning + acting)
- Structured prompt formats

---

### Lesson 8: Structured Outputs
**Score:** 10/10  
**Key concepts covered:**
- Why structured output matters for AI applications
- JSON mode and function calling in OpenAI-compatible APIs
- Guided generation (guided_json, guided_regex)
- Zod schemas for runtime AI output validation
- Retry logic for failed structured generation
- Schema design for reliable AI responses
- Pydantic (Python equivalent of Zod)

---

### Lesson 9: LLM Architecture
**Score:** 10/10  
**Key concepts covered:**
- GPT architecture (decoder-only transformer)
- Pre-training on massive text corpora
- Instruction tuning (RLHF, DPO)
- Model sizes: parameters, layers, hidden dimensions
- Context window limits and their implications
- Quantization: INT8, INT4, GPTQ, AWQ
- Inference: KV cache, batching
- MoE (Mixture of Experts) overview
- Open-source vs. proprietary models

---

### Lesson 10: RAG (Retrieval-Augmented Generation)
**Score:** 10/10  
**Key concepts covered:**
- Why RAG: solving hallucination and knowledge cutoff problems
- RAG pipeline: ingest → chunk → embed → store → retrieve → generate
- Chunking strategies: fixed-size, sentence, semantic, hierarchical
- Embedding generation for documents
- Vector similarity search (ANN algorithms)
- Hybrid search: dense + sparse (BM25)
- Reranking: cross-encoders for precision
- Context assembly: how retrieved chunks become prompts
- Naive RAG vs. Advanced RAG vs. Modular RAG
- Evaluation: faithfulness, relevance, groundedness

---

### Lesson 11: Vector Databases
**Score:** 10/10  
**Key concepts covered:**
- What vector databases do (ANN search)
- Approximate Nearest Neighbor algorithms: HNSW, IVF, PQ
- Popular vector DBs: Pinecone, Weaviate, Chroma, Qdrant, Milvus
- pgvector: vector search in PostgreSQL
- Metadata filtering alongside vector search
- Index types and their trade-offs
- Dimensionality and its effect on performance
- When to use vector DBs vs. keyword search vs. hybrid

---

### Lesson 12: MCP (Model Context Protocol)
**Score:** 10/10  
**Key concepts covered:**
- What MCP is and why it was created (by Anthropic)
- MCP architecture: host, client, server
- MCP primitives: tools, resources, prompts
- Tool calling through MCP
- Resource access patterns
- Security model: permission-controlled tool access
- MCP vs. function calling vs. plugins
- Implementing an MCP server
- MCP in multi-agent systems

---

### Lesson 13: AI Agents
**Score:** 10/10  
**Key concepts covered:**
- What makes a system an "agent" (perception → decision → action)
- ReAct pattern: reasoning traces + action execution
- Tool use: search, code execution, file access
- Planning: task decomposition, goal-directed behavior
- Memory in agents: working memory, episodic, semantic
- Agent loops and stopping conditions
- Error recovery and fallback strategies
- Security: tool permissions and sandboxing
- Popular frameworks: LangGraph, AutoGen, CrewAI

---

### Lesson 14: Context Windows
**Score:** 10/10  
**Key concepts covered:**
- What a context window is (the LLM's "working memory")
- Token counting and context limits by model
- Context window evolution: 4K → 128K → 1M+ tokens
- Lost-in-the-middle problem: attention drops for middle content
- Chunking strategies to fit context limits
- Sliding window approaches
- Retrieval vs. long context: trade-offs
- KV cache and its memory implications

---

### Lesson 15: AI Memory
**Score:** 10/10  
**Key concepts covered:**
- Types of AI memory: in-context, external, parametric
- Short-term memory: conversation history in context
- Long-term memory: external databases (RAG, vector DBs)
- Episodic memory: event-specific stored memories
- Semantic memory: factual knowledge storage
- Memory management: when to store, retrieve, forget
- Memory in multi-session agents
- MemGPT / MemoryOS patterns

---

### Lesson 16: Overfitting
**Score:** 10/10  
**Key concepts covered:**
- What overfitting is: memorizing training data vs. generalizing
- Bias-variance trade-off
- Regularization techniques: L1 (Lasso), L2 (Ridge)
- Dropout in neural networks
- Early stopping
- Data augmentation
- Cross-validation
- In the context of LLMs: catastrophic forgetting, memorization risks

---

### Lesson 17: AI Evaluation
**Score:** 10/10  
**Key concepts covered:**
- Why evaluation is hard for generative AI
- Reference-based metrics: BLEU, ROUGE, METEOR
- Perplexity as a language model metric
- Human evaluation: preference studies, Likert scales
- LLM-as-judge: using AI to evaluate AI
- RAG-specific: faithfulness, relevance, context precision/recall
- Benchmark suites: MMLU, HumanEval, GSM8K
- Building custom evaluation sets
- Evaluation for safety and alignment
