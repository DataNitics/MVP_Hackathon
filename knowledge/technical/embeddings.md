# Embeddings

<!-- Updated: 2026-11-29 -->

## What Are Embeddings?

Embeddings are **dense numerical representations** of text (or other data) that capture semantic meaning. Words or sentences with similar meanings have vectors that are close together in the embedding space.

**Key idea:** Convert symbolic text → geometric space → enable mathematical operations on meaning.

---

## Types of Embeddings

| Type | Granularity | Model Examples |
|---|---|---|
| Word embeddings | Per word | Word2Vec, GloVe, FastText |
| Subword embeddings | Per BPE token | Tokenizer outputs |
| Sentence embeddings | Per sentence | sentence-transformers, USE |
| Document embeddings | Per document | Averaged sentence or special [CLS] token |
| Contextual embeddings | Per token (context-aware) | BERT, RoBERTa |

---

## Word Embeddings

### Word2Vec
- Trains on predicting neighboring words
- Two architectures: **CBOW** (predict center from context) and **Skip-gram** (predict context from center)
- Produces static embeddings (one vector per word regardless of context)
- Famous analogy: `king - man + woman ≈ queen`

### GloVe
- Global Vectors for Word Representation
- Uses global co-occurrence statistics across the entire corpus
- Also produces static embeddings

---

## Sentence Embeddings (What We Use for RAG)

### sentence-transformers (all-MiniLM-L6-v2)
- Fine-tuned BERT for semantic similarity
- 384-dimensional vectors
- Very fast, runs locally
- Best for: semantic search, RAG retrieval

### OpenAI text-embedding-3-small
- 1536-dimensional vectors
- High quality, requires API
- Best for: production RAG, high accuracy requirements

### Google text-embedding-004
- 768-dimensional vectors  
- Free via Gemini API
- Good quality, requires Google API key

---

## Similarity Metrics

### Cosine Similarity
Measures the angle between two vectors (ignores magnitude).
```
cos_sim(A, B) = (A · B) / (|A| × |B|)
```
- Range: [-1, 1]
- 1 = identical direction (most similar)
- 0 = orthogonal (unrelated)
- -1 = opposite

**Use for:** RAG retrieval, semantic search (most common)

### Euclidean Distance
Measures straight-line distance between vectors.
```
dist(A, B) = sqrt(Σ(Aᵢ - Bᵢ)²)
```
- Range: [0, ∞)
- 0 = identical
- Lower = more similar

**Use for:** When magnitude matters (normalized embeddings → cosine ≈ Euclidean)

### Dot Product
Raw inner product, sensitive to vector magnitude.
```
A · B = Σ(Aᵢ × Bᵢ)
```

---

## Embedding Dimensionality

| Model | Dimensions | Notes |
|---|---|---|
| all-MiniLM-L6-v2 | 384 | Fast, good quality |
| all-mpnet-base-v2 | 768 | Slower, better quality |
| text-embedding-3-small | 1536 | OpenAI, high quality |
| text-embedding-3-large | 3072 | OpenAI, highest quality |
| text-embedding-004 | 768 | Google |

**More dimensions ≠ always better.** Higher dimensions = more storage + slower search.

---

## Practical Implementation

```python
from sentence_transformers import SentenceTransformer
import numpy as np

# Load model (downloads on first use, ~90MB)
model = SentenceTransformer('all-MiniLM-L6-v2')

# Single sentence
embedding = model.encode("What is RAG?")
print(embedding.shape)  # (384,)

# Batch of sentences (more efficient)
sentences = [
    "RAG stands for Retrieval-Augmented Generation",
    "Vector databases store embeddings for similarity search",
    "The cat sat on the mat"
]
embeddings = model.encode(sentences)
print(embeddings.shape)  # (3, 384)

# Compute cosine similarity
def cosine_similarity(a, b):
    return np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b))

query = model.encode("How does RAG work?")
similarities = [cosine_similarity(query, emb) for emb in embeddings]
# Result: [0.82, 0.71, 0.21] — first two are more similar
```

---

## Why Embeddings Enable RAG

1. Encode all knowledge documents into vectors → store in vector DB
2. At query time: encode the user question into a vector
3. Find the K documents whose vectors are closest to the query vector
4. Those documents are semantically related to the question
5. Include them in the LLM prompt → grounded answer

This works because **similar meanings → similar vectors → close in space**.
