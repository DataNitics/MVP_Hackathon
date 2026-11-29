#!/usr/bin/env python3
"""
Personal AI Brain — RAG Pipeline
==================================
Implements the full RAG (Retrieval-Augmented Generation) pipeline for
searching the knowledge base with semantic similarity.

Requirements:
    pip install sentence-transformers chromadb

Usage:
    # Index all knowledge files
    python knowledge/rag_pipeline.py index

    # Query the knowledge base
    python knowledge/rag_pipeline.py query "How does RAG work?"

    # Interactive query mode
    python knowledge/rag_pipeline.py interactive

Design:
    - Embedding model: all-MiniLM-L6-v2 (local, 384-dim, ~90MB, free)
    - Vector store: ChromaDB (local, embedded, no server needed)
    - Chunking: paragraph-based with 100-char overlap
    - Retrieval: cosine similarity, top-5 results

Security:
    - Only reads from KNOWLEDGE_BASE_PATH
    - No network calls (embedding model runs locally)
    - ChromaDB stored locally at CHROMA_DB_PATH
"""

import argparse
import json
import logging
import os
import re
import sys
from pathlib import Path
from typing import Generator

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s"
)
logger = logging.getLogger("rag-pipeline")

# ─────────────────────────────────────────────────────────────────────────────
# Configuration
# ─────────────────────────────────────────────────────────────────────────────

_script_dir = Path(__file__).parent.resolve()
KNOWLEDGE_BASE_PATH = Path(
    os.environ.get("KNOWLEDGE_BASE_PATH", str(_script_dir))
).resolve()

CHROMA_DB_PATH = str(KNOWLEDGE_BASE_PATH / ".chroma_db")
COLLECTION_NAME = "personal_knowledge_base"
EMBEDDING_MODEL = "all-MiniLM-L6-v2"

VALID_CATEGORIES = ["profile", "learning", "technical", "projects", "experiments", "decisions"]

# Chunk configuration
CHUNK_SIZE_CHARS = 800       # Target chunk size in characters
CHUNK_OVERLAP_CHARS = 100    # Overlap between consecutive chunks


# ─────────────────────────────────────────────────────────────────────────────
# Chunking
# ─────────────────────────────────────────────────────────────────────────────

def chunk_markdown(text: str, source: str) -> Generator[dict, None, None]:
    """
    Split Markdown text into overlapping chunks.
    
    Strategy:
    1. Split on double newlines (paragraph boundaries)
    2. If a paragraph exceeds CHUNK_SIZE_CHARS, split further
    3. Accumulate paragraphs into chunks up to CHUNK_SIZE_CHARS
    4. Maintain overlap by repeating the last paragraph in the next chunk
    
    Yields dicts: {text, source, chunk_index, start_char}
    """
    # Strip HTML comments (like <!-- Updated: ... -->)
    text = re.sub(r"<!--.*?-->", "", text, flags=re.DOTALL)
    
    # Split into paragraphs
    paragraphs = [p.strip() for p in re.split(r"\n{2,}", text) if p.strip()]
    
    current_chunk = []
    current_size = 0
    chunk_index = 0
    start_char = 0

    for para in paragraphs:
        para_size = len(para)

        # If a single paragraph exceeds chunk size, split it by sentences
        if para_size > CHUNK_SIZE_CHARS:
            sentences = re.split(r"(?<=[.!?])\s+", para)
            for sentence in sentences:
                if current_size + len(sentence) > CHUNK_SIZE_CHARS and current_chunk:
                    chunk_text = "\n\n".join(current_chunk)
                    yield {
                        "text": chunk_text,
                        "source": source,
                        "chunk_index": chunk_index,
                        "start_char": start_char,
                    }
                    chunk_index += 1
                    start_char += current_size
                    # Keep last item for overlap
                    current_chunk = [current_chunk[-1]] if current_chunk else []
                    current_size = len(current_chunk[0]) if current_chunk else 0

                current_chunk.append(sentence)
                current_size += len(sentence)
            continue

        # If adding this paragraph would exceed chunk size, flush
        if current_size + para_size > CHUNK_SIZE_CHARS and current_chunk:
            chunk_text = "\n\n".join(current_chunk)
            yield {
                "text": chunk_text,
                "source": source,
                "chunk_index": chunk_index,
                "start_char": start_char,
            }
            chunk_index += 1
            start_char += current_size
            # Keep last paragraph for overlap
            current_chunk = [current_chunk[-1]] if current_chunk else []
            current_size = len(current_chunk[0]) if current_chunk else 0

        current_chunk.append(para)
        current_size += para_size

    # Flush remaining
    if current_chunk:
        chunk_text = "\n\n".join(current_chunk)
        yield {
            "text": chunk_text,
            "source": source,
            "chunk_index": chunk_index,
            "start_char": start_char,
        }


# ─────────────────────────────────────────────────────────────────────────────
# RAG Pipeline Class
# ─────────────────────────────────────────────────────────────────────────────

class KnowledgeRAG:
    """
    RAG pipeline for the Personal AI Brain knowledge base.
    
    Provides:
    - index(): Build/rebuild the vector index from Markdown files
    - query(): Retrieve relevant chunks for a query
    - format_context(): Format retrieved chunks for LLM context injection
    """

    def __init__(self):
        self._model = None
        self._client = None
        self._collection = None

    def _ensure_dependencies(self):
        """Lazy-load heavy dependencies."""
        if self._model is None:
            try:
                from sentence_transformers import SentenceTransformer
                import chromadb
            except ImportError:
                print(
                    "\nMissing dependencies. Install them with:\n"
                    "  pip install sentence-transformers chromadb\n"
                )
                sys.exit(1)

            logger.info(f"Loading embedding model: {EMBEDDING_MODEL}")
            self._model = SentenceTransformer(EMBEDDING_MODEL)
            logger.info("Embedding model loaded")

            self._client = chromadb.PersistentClient(path=CHROMA_DB_PATH)
            self._collection = self._client.get_or_create_collection(
                name=COLLECTION_NAME,
                metadata={"hnsw:space": "cosine"},
            )

    def index(self, force_rebuild: bool = False) -> dict:
        """
        Index all Markdown files in the knowledge base.
        
        Args:
            force_rebuild: If True, delete existing index first
        
        Returns:
            Dict with indexing statistics
        """
        self._ensure_dependencies()

        if force_rebuild:
            logger.info("Rebuilding index from scratch...")
            self._client.delete_collection(COLLECTION_NAME)
            self._collection = self._client.get_or_create_collection(
                name=COLLECTION_NAME,
                metadata={"hnsw:space": "cosine"},
            )

        stats = {"files_processed": 0, "chunks_added": 0, "chunks_skipped": 0}

        for category in VALID_CATEGORIES:
            cat_dir = KNOWLEDGE_BASE_PATH / category
            if not cat_dir.is_dir():
                continue

            for filepath in cat_dir.glob("*.md"):
                try:
                    content = filepath.read_text(encoding="utf-8")
                    source = f"{category}/{filepath.name}"

                    chunks = list(chunk_markdown(content, source))
                    if not chunks:
                        continue

                    # Check which chunks are already indexed
                    ids_to_add = []
                    texts_to_add = []
                    metadatas_to_add = []

                    for chunk in chunks:
                        chunk_id = f"{source}::{chunk['chunk_index']}"

                        # Skip if already exists (unless force rebuild)
                        if not force_rebuild:
                            existing = self._collection.get(ids=[chunk_id])
                            if existing["ids"]:
                                stats["chunks_skipped"] += 1
                                continue

                        ids_to_add.append(chunk_id)
                        texts_to_add.append(chunk["text"])
                        metadatas_to_add.append({
                            "source": source,
                            "category": category,
                            "file": filepath.name,
                            "chunk_index": chunk["chunk_index"],
                            "start_char": chunk["start_char"],
                        })

                    if ids_to_add:
                        logger.info(f"Embedding {len(ids_to_add)} chunks from {source}")
                        embeddings = self._model.encode(texts_to_add).tolist()

                        self._collection.add(
                            ids=ids_to_add,
                            documents=texts_to_add,
                            embeddings=embeddings,
                            metadatas=metadatas_to_add,
                        )
                        stats["chunks_added"] += len(ids_to_add)

                    stats["files_processed"] += 1

                except (OSError, UnicodeDecodeError) as e:
                    logger.error(f"Error processing {filepath}: {e}")

        logger.info(f"Indexing complete: {stats}")
        return stats

    def query(
        self,
        query_text: str,
        n_results: int = 5,
        category_filter: str | None = None,
    ) -> list[dict]:
        """
        Retrieve the most relevant knowledge chunks for a query.
        
        Args:
            query_text: The query or question
            n_results: Number of results to return (default: 5)
            category_filter: Optional category to restrict search
        
        Returns:
            List of dicts: {text, source, category, file, score}
        """
        self._ensure_dependencies()

        if self._collection.count() == 0:
            logger.warning("Knowledge base is empty. Run: python rag_pipeline.py index")
            return []

        # Build where clause for category filtering
        where = {"category": category_filter} if category_filter else None

        # Embed the query
        query_embedding = self._model.encode([query_text]).tolist()

        # Retrieve from ChromaDB
        results = self._collection.query(
            query_embeddings=query_embedding,
            n_results=min(n_results, self._collection.count()),
            where=where,
            include=["documents", "metadatas", "distances"],
        )

        # Format results
        formatted = []
        if results["ids"] and results["ids"][0]:
            for doc, meta, dist in zip(
                results["documents"][0],
                results["metadatas"][0],
                results["distances"][0],
            ):
                # ChromaDB cosine distance: 0 = identical, 2 = opposite
                # Convert to similarity score: 1 = identical
                similarity_score = max(0.0, 1.0 - (dist / 2.0))

                formatted.append({
                    "text": doc,
                    "source": meta["source"],
                    "category": meta["category"],
                    "file": meta["file"],
                    "chunk_index": meta["chunk_index"],
                    "similarity": round(similarity_score, 4),
                })

        return formatted

    def format_context(self, results: list[dict], max_chars: int = 4000) -> str:
        """
        Format retrieved chunks into a prompt-ready context block.
        
        Args:
            results: Retrieved chunks from query()
            max_chars: Maximum total context size in characters
        
        Returns:
            Formatted context string with source citations
        """
        if not results:
            return "No relevant knowledge found."

        lines = ["# Retrieved Knowledge Context\n"]
        total_chars = 0

        for i, result in enumerate(results, 1):
            header = f"## Source {i}: {result['source']} (relevance: {result['similarity']:.2f})\n\n"
            text = result["text"]

            if total_chars + len(header) + len(text) > max_chars:
                # Truncate last result if needed
                remaining = max_chars - total_chars - len(header) - 50
                if remaining > 100:
                    text = text[:remaining] + "...[truncated]"
                    lines.append(header + text + "\n")
                break

            lines.append(header + text + "\n")
            total_chars += len(header) + len(text)

        return "\n---\n".join(lines)

    def collection_stats(self) -> dict:
        """Get statistics about the indexed knowledge base."""
        self._ensure_dependencies()
        count = self._collection.count()
        return {
            "total_chunks": count,
            "embedding_model": EMBEDDING_MODEL,
            "db_path": CHROMA_DB_PATH,
            "collection": COLLECTION_NAME,
        }


# ─────────────────────────────────────────────────────────────────────────────
# CLI Interface
# ─────────────────────────────────────────────────────────────────────────────

def cmd_index(args):
    rag = KnowledgeRAG()
    print(f"Indexing knowledge base at: {KNOWLEDGE_BASE_PATH}")
    stats = rag.index(force_rebuild=args.rebuild)
    print(f"\n✅ Indexing complete:")
    print(f"   Files processed: {stats['files_processed']}")
    print(f"   Chunks added:    {stats['chunks_added']}")
    print(f"   Chunks skipped:  {stats['chunks_skipped']} (already indexed)")
    db_stats = rag.collection_stats()
    print(f"   Total in index:  {db_stats['total_chunks']} chunks")


def cmd_query(args):
    rag = KnowledgeRAG()
    query = " ".join(args.query)
    print(f"\nSearching for: {query!r}\n")

    results = rag.query(query, n_results=args.n, category_filter=args.category)

    if not results:
        print("No results found. Make sure you've run: python rag_pipeline.py index")
        return

    print(f"Found {len(results)} result(s):\n")
    for i, r in enumerate(results, 1):
        print(f"{'─' * 60}")
        print(f"Result {i}: {r['source']} (similarity: {r['similarity']:.4f})")
        print(f"{'─' * 60}")
        print(r["text"][:600])
        if len(r["text"]) > 600:
            print("...[truncated]")
        print()


def cmd_interactive(args):
    rag = KnowledgeRAG()
    print("Personal AI Brain — Interactive Query Mode")
    print("Type 'quit' to exit, 'stats' for index statistics\n")

    while True:
        try:
            query = input("Query> ").strip()
        except (KeyboardInterrupt, EOFError):
            print("\nGoodbye!")
            break

        if not query:
            continue
        if query.lower() == "quit":
            break
        if query.lower() == "stats":
            stats = rag.collection_stats()
            print(json.dumps(stats, indent=2))
            continue

        results = rag.query(query)
        if not results:
            print("No results found.\n")
            continue

        context = rag.format_context(results)
        print(context)
        print()


def main():
    parser = argparse.ArgumentParser(
        description="Personal AI Brain — RAG Pipeline",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
    python rag_pipeline.py index
    python rag_pipeline.py index --rebuild
    python rag_pipeline.py query "How does RAG work?"
    python rag_pipeline.py query "MCP server tools" --n 3
    python rag_pipeline.py query "tokenization" --category technical
    python rag_pipeline.py interactive
        """,
    )

    subparsers = parser.add_subparsers(dest="command", required=True)

    # index subcommand
    index_parser = subparsers.add_parser("index", help="Index knowledge base files")
    index_parser.add_argument(
        "--rebuild", action="store_true", help="Force rebuild (delete existing index)"
    )
    index_parser.set_defaults(func=cmd_index)

    # query subcommand
    query_parser = subparsers.add_parser("query", help="Query the knowledge base")
    query_parser.add_argument("query", nargs="+", help="Query text")
    query_parser.add_argument("--n", type=int, default=5, help="Number of results (default: 5)")
    query_parser.add_argument(
        "--category",
        choices=VALID_CATEGORIES,
        help="Filter by category",
    )
    query_parser.set_defaults(func=cmd_query)

    # interactive subcommand
    interactive_parser = subparsers.add_parser("interactive", help="Interactive query mode")
    interactive_parser.set_defaults(func=cmd_interactive)

    args = parser.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
