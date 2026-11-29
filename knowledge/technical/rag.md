# RAG — Retrieval-Augmented Generation

<!-- Updated: 2026-11-29 -->

## What is RAG?

RAG (Retrieval-Augmented Generation) is a technique that enhances LLM responses by grounding them in retrieved external documents. It addresses two core limitations of LLMs:

1. **Knowledge cutoff** — LLMs don't know about events after their training date
2. **Hallucination** — LLMs can confidently generate false information

**Core insight:** Instead of baking all knowledge into model weights, retrieve relevant information at inference time and include it in the prompt.

---

## Full RAG Pipeline

```
Documents (PDF, MD, DOCX, TXT)
         │
         ▼
   [1. PARSING]
   Extract raw text from each format
         │
         ▼
   [2. CLEANING]
   Remove noise, normalize whitespace, deduplicate
         │
         ▼
   [3. CHUNKING]
   Split into overlapping segments
   - Fixed-size: N tokens with K overlap
   - Sentence-based: split on sentence boundaries
   - Semantic: split at topic shifts
   - Hierarchical: document → section → paragraph
         │
         ▼
   [4. EMBEDDING]
   Convert each chunk to a dense vector
   - Model: text-embedding-3-small, text-embedding-004, etc.
   - Output: [1536] or [768] float32 vector per chunk
         │
         ▼
   [5. VECTOR STORAGE]
   Store chunks + embeddings + metadata in vector DB
   - Metadata: source file, page, section, timestamp
         │
         ▼
   [6. RETRIEVAL] (at query time)
   Embed query → ANN search → top-K chunks
   - Similarity: cosine similarity
   - Hybrid: dense + BM25 sparse
         │
         ▼
   [7. RERANKING] (optional but important)
   Cross-encoder reranks top-K chunks by relevance to query
   Reduces from K=20 to N=5 high-quality chunks
         │
         ▼
   [8. CONTEXT ASSEMBLY]
   Build prompt: system + retrieved chunks + query
   Include source citations for attribution
         │
         ▼
   [9. GENERATION]
   LLM generates response grounded in retrieved context
         │
         ▼
   [10. EVALUATION]
   - Faithfulness: does answer stay within retrieved context?
   - Relevance: does answer address the query?
   - Context recall: did retrieval find relevant docs?
```

---

## Chunking Strategies

| Strategy | Use Case | Trade-off |
|---|---|---|
| Fixed-size (512 tokens, 50 overlap) | General purpose | May split concepts across chunks |
| Sentence-based | Factual documents | Sentences can be too short or long |
| Paragraph-based | Structured documents | Good semantic coherence |
| Semantic chunking | Mixed content | Requires embedding model; slower |
| Hierarchical | Long documents with structure | Best for navigation; complex to implement |

**Recommended starting point:** 512 tokens with 50-token overlap for general knowledge bases.

---

## Embedding Models

| Model | Dimensions | Speed | Cost |
|---|---|---|---|
| `text-embedding-3-small` (OpenAI) | 1536 | Fast | Low |
| `text-embedding-004` (Google) | 768 | Fast | Free (Gemini API) |
| `all-MiniLM-L6-v2` (HuggingFace) | 384 | Very fast | Free (local) |
| `nomic-embed-text` (Nomic) | 768 | Fast | Free (local/API) |

**For this project:** Use `text-embedding-004` (Gemini) or `all-MiniLM-L6-v2` (local, no API needed).

---

## Vector Storage Options

| Option | Type | Best For |
|---|---|---|
| ChromaDB | Local embedded | Development, small datasets |
| pgvector | PostgreSQL extension | Already using Supabase |
| Qdrant | Standalone server | Production, filtered search |
| Pinecone | Cloud managed | No infrastructure |
| FAISS | In-memory | Research, batch operations |

**For this project:** `pgvector` via Supabase (no extra infrastructure needed).

---

## Retrieval Techniques

### Dense Retrieval
- Embed query → cosine similarity against all stored embeddings
- Top-K by similarity score
- Good for semantic meaning, bad for exact keyword match

### Sparse Retrieval (BM25)
- Traditional keyword-based ranking (TF-IDF variant)
- Good for exact terms, bad for semantic meaning

### Hybrid Retrieval
- Combine dense + sparse scores (Reciprocal Rank Fusion)
- Best of both worlds

### Reranking
- Cross-encoder model: takes (query, chunk) pair → relevance score
- Much more accurate than bi-encoder similarity
- Slower — use on top-K results only (K=20 → rerank → N=5)

---

## RAG Evaluation Metrics

| Metric | Measures | How |
|---|---|---|
| Context Precision | Are retrieved docs relevant? | LLM-as-judge or ground truth |
| Context Recall | Did retrieval find all relevant docs? | Needs ground truth |
| Faithfulness | Does answer only use retrieved context? | LLM-as-judge |
| Answer Relevance | Does answer address the question? | LLM-as-judge |

**Tools:** RAGAS framework (Python) for automated RAG evaluation.

---

## Advanced RAG Patterns

### Naive RAG
Retrieve → Augment → Generate. Simple but limited.

### Advanced RAG
- Query rewriting/expansion
- Hypothetical Document Embeddings (HyDE)
- Multi-query retrieval
- Parent-child chunk retrieval

### Modular RAG
- Pluggable components: custom retriever, reranker, generator
- Routing: different pipelines for different query types
- Adaptive RAG: decide whether retrieval is needed at all

---

## Implementation Plan for This Project

```python
# Target implementation using Python + ChromaDB + sentence-transformers

from sentence_transformers import SentenceTransformer
import chromadb

# 1. Load embedding model (local, no API needed)
model = SentenceTransformer('all-MiniLM-L6-v2')

# 2. Set up ChromaDB collection
client = chromadb.Client()
collection = client.create_collection("knowledge_base")

# 3. Chunk and embed documents
def process_document(text, source, chunk_size=512, overlap=50):
    chunks = chunk_text(text, chunk_size, overlap)
    embeddings = model.encode(chunks).tolist()
    collection.add(
        documents=chunks,
        embeddings=embeddings,
        metadatas=[{"source": source, "chunk": i} for i in range(len(chunks))],
        ids=[f"{source}_{i}" for i in range(len(chunks))]
    )

# 4. Query
def retrieve(query, n_results=5):
    query_embedding = model.encode([query]).tolist()
    results = collection.query(query_embeddings=query_embedding, n_results=n_results)
    return results
```

---

## Connection to CareerPath

The CareerPath platform currently does NOT use RAG. All AI responses are generated purely from model weights + system prompts.

**Opportunity:** Add RAG to the career counseling chat to ground responses in:
- Real job market data
- User's personal profile data
- Curated career guidance documents

This is a planned enhancement.
