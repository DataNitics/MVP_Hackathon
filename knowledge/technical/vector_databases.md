# Vector Databases

<!-- Updated: 2026-11-29 -->

## What is a Vector Database?

A vector database stores **embedding vectors** alongside their source content and metadata, and provides **approximate nearest neighbor (ANN) search** — finding the most similar vectors to a query vector.

Traditional databases search by exact match or range queries. Vector databases search by **semantic similarity** — "which stored vectors are most similar to this query vector?"

---

## Why ANN Instead of Exact Search?

Finding the exact nearest vector requires comparing the query to every stored vector — `O(n)` operations. For millions of vectors, this is too slow.

**ANN algorithms** trade a small accuracy loss for massive speed gains:
- HNSW: graph-based, very fast, good recall
- IVF (Inverted File Index): cluster-based, scalable
- PQ (Product Quantization): compresses vectors for memory efficiency

---

## Popular Vector Databases

| DB | Type | Key Feature |
|---|---|---|
| **ChromaDB** | Local embedded | Zero setup, Python-native, great for dev |
| **pgvector** | PostgreSQL extension | No extra infrastructure; works with Supabase |
| **Qdrant** | Standalone server | High performance, rich filtering |
| **Weaviate** | Standalone server | Built-in modules, schema-based |
| **Pinecone** | Cloud managed | Fully managed, serverless tier |
| **Milvus** | Standalone/cloud | Billion-scale, complex but powerful |
| **FAISS** | In-memory library | Research, batch offline tasks |
| **LanceDB** | Local embedded | Columnar storage, good for local RAG |

---

## Recommended for This Project

| Use Case | Recommendation | Reason |
|---|---|---|
| Development/testing | ChromaDB | Zero setup, runs local |
| Production (Supabase) | pgvector | Already on Supabase, no extra cost |
| Production (scale) | Qdrant | Best price/performance ratio |
| Offline/no server | LanceDB | Embedded, no server process |

---

## pgvector with Supabase

Since CareerPath already uses Supabase (PostgreSQL), pgvector is the natural choice for production RAG.

### Setup
```sql
-- Enable the pgvector extension
create extension if not exists vector;

-- Create embeddings table for knowledge base
create table if not exists knowledge_embeddings (
    id          uuid    default gen_random_uuid() primary key,
    source      text    not null,         -- e.g., "technical/rag.md"
    category    text    not null,
    chunk_index integer not null,
    content     text    not null,
    embedding   vector(384),              -- 384 dims for all-MiniLM-L6-v2
    created_at  timestamptz default now()
);

-- Create index for fast ANN search (HNSW)
create index if not exists knowledge_embeddings_embedding_idx
    on knowledge_embeddings
    using hnsw (embedding vector_cosine_ops)
    with (m = 16, ef_construction = 64);
```

### Query
```sql
-- Find top-5 chunks similar to a query embedding
select
    source,
    category,
    content,
    1 - (embedding <=> $1::vector) as similarity
from knowledge_embeddings
order by embedding <=> $1::vector
limit 5;
```

---

## ChromaDB Quick Start

```python
import chromadb
from sentence_transformers import SentenceTransformer

# Initialize
client = chromadb.PersistentClient(path="./chroma_db")
model = SentenceTransformer("all-MiniLM-L6-v2")
collection = client.get_or_create_collection(
    name="knowledge_base",
    metadata={"hnsw:space": "cosine"}
)

# Add documents
texts = ["RAG stands for Retrieval-Augmented Generation", "MCP is the Model Context Protocol"]
embeddings = model.encode(texts).tolist()
collection.add(
    documents=texts,
    embeddings=embeddings,
    ids=["doc_0", "doc_1"],
    metadatas=[{"source": "rag.md"}, {"source": "mcp.md"}]
)

# Query
query_embedding = model.encode(["How does RAG work?"]).tolist()
results = collection.query(query_embeddings=query_embedding, n_results=2)
print(results["documents"])
```

---

## Metadata Filtering

Vector DBs allow filtering by metadata alongside similarity search:

```python
# ChromaDB: only search in "technical" category
results = collection.query(
    query_embeddings=query_embedding,
    n_results=5,
    where={"category": "technical"}
)
```

```sql
-- pgvector: filter by category
select content, 1 - (embedding <=> $1::vector) as similarity
from knowledge_embeddings
where category = 'technical'
order by embedding <=> $1::vector
limit 5;
```

---

## Key Metrics

| Metric | Description | Target |
|---|---|---|
| Recall@K | Fraction of true nearest neighbors found in top-K | >0.90 |
| Latency (p95) | Time for a query | <50ms |
| QPS | Queries per second | Depends on scale |
| Index build time | Time to build HNSW index | Offline operation |

---

## When to Use Vector Search vs. Keyword Search

| Situation | Recommendation |
|---|---|
| "Find documents about machine learning" | Vector search (semantic) |
| "Find documents containing exactly 'GROQ_API_KEY'" | Keyword search (exact) |
| Mixed — best of both | Hybrid search (BM25 + vector, RRF fusion) |
| Small knowledge base (<1000 docs) | Keyword search is fine |
| Large knowledge base (>10,000 docs) | Vector search pays off |

For the Personal AI Brain (small, ~20-50 files), **keyword search is sufficient** initially. Add vector search when the knowledge base grows or when you need semantic retrieval.
