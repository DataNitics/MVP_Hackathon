# Model Evaluation

<!-- Updated: 2026-11-29 -->

## Why AI Evaluation is Hard

Traditional software is deterministic — same input → same output, easy to test.

LLMs are **probabilistic and generative** — same input can produce different outputs, and "correct" is often subjective. Evaluation requires specialized techniques.

---

## Evaluation Categories

### 1. Automated Metrics (Reference-Based)

Compare model output to a "gold standard" reference answer.

**BLEU (Bilingual Evaluation Understudy)**
- Measures n-gram overlap between generated and reference text
- Range: 0–1 (1 = perfect overlap)
- Best for: translation, where reference quality is high
- Weakness: doesn't capture meaning, only surface similarity

**ROUGE (Recall-Oriented Understudy for Gisting Evaluation)**
- ROUGE-1: unigram overlap
- ROUGE-2: bigram overlap  
- ROUGE-L: longest common subsequence
- Best for: summarization evaluation
- Weakness: same as BLEU

**BERTScore**
- Computes semantic similarity using BERT embeddings
- More meaningful than n-gram overlap
- Captures paraphrases that BLEU misses

**Perplexity**
- Measures how "surprised" the model is by a text
- Lower perplexity = model finds the text more probable
- Used for: comparing language model quality on a test set
- Not useful for: evaluating instruction-following quality

---

### 2. LLM-as-Judge

Use a capable LLM (GPT-4, Claude) to evaluate another LLM's output.

```python
prompt = """
You are evaluating an AI response.

Question: {question}
Reference answer: {reference}
AI response: {response}

Rate the AI response on:
1. Accuracy (1-5): Does it contain factual errors?
2. Completeness (1-5): Does it cover all key points?
3. Clarity (1-5): Is it well-organized and readable?

Respond with JSON: {"accuracy": N, "completeness": N, "clarity": N, "explanation": "..."}
"""
```

**Strengths:** Flexible, human-like judgment, handles open-ended tasks  
**Weaknesses:** Expensive, biased toward verbose/confident responses, not reproducible

---

### 3. Human Evaluation

**Preference studies:** Show two responses; ask "which is better?"  
**Likert scale:** Rate 1–5 on specific dimensions  
**Task completion:** Did the response allow the user to complete their goal?

Gold standard for alignment. Expensive and slow at scale.

---

### 4. RAG-Specific Evaluation (RAGAS)

For RAG systems, evaluate the full pipeline:

| Metric | Measures | How |
|---|---|---|
| **Context Precision** | Are retrieved chunks relevant? | LLM-as-judge |
| **Context Recall** | Did retrieval find all relevant docs? | Needs ground truth |
| **Faithfulness** | Does answer stay within retrieved context? | LLM-as-judge |
| **Answer Relevance** | Does answer address the question? | Embedding similarity |

```python
# RAGAS evaluation (Python)
from ragas import evaluate
from ragas.metrics import faithfulness, answer_relevancy, context_precision

result = evaluate(
    dataset=eval_dataset,  # questions, contexts, answers, ground truths
    metrics=[faithfulness, answer_relevancy, context_precision]
)
```

---

### 5. Benchmarks

Standardized test sets to compare models:

| Benchmark | Tests | Notes |
|---|---|---|
| **MMLU** | Knowledge across 57 subjects | Undergraduate-level |
| **HumanEval** | Python coding | Function completion |
| **GSM8K** | Grade school math | Multi-step arithmetic |
| **HellaSwag** | Common sense reasoning | Completion |
| **TruthfulQA** | Truthfulness | Avoids common misconceptions |
| **MATH** | Advanced math | Competition-level |

---

## Evaluation for CareerPath

### Assessment Scoring (`server/golden-set.ps1`)
- Tests AI-generated assessments against known-good outputs
- Minimum gate: ≥80% structural accuracy
- Checks: question count, category distribution, MCQ format correctness

### Question Deduplication (`tests/dedupe.test.ts`)
- Unit tests verify that dedupe algorithm removes near-duplicate questions
- Tests both exact and semantic similarity

### Resume Analysis
- No automated eval — manual spot-check against sample resumes
- Future: build a golden set of resumes with known expected scores

---

## Building a Custom Evaluation Set

For the Personal AI Brain RAG:

1. **Create test questions** that have known answers in the knowledge base
2. **Run the RAG pipeline** on each question
3. **Score with LLM-as-judge**: Is the retrieved context relevant? Is the answer faithful?
4. **Track metrics** over time as the knowledge base grows

```python
# Simple RAG eval structure
eval_set = [
    {
        "question": "What is the user's Python level?",
        "expected_in_context": "Advanced",
        "expected_source": "profile/skills.md"
    },
    {
        "question": "What topics have been completed in AI?",
        "expected_in_context": "17",
        "expected_source": "learning/learning_history.md"
    }
]
```

---

## Overfitting in LLM Context

In traditional ML: model memorizes training data, fails to generalize.

In LLM/RAG context:
- **RAG overfitting:** Retrieval always finds the same few chunks regardless of query
- **Prompt overfitting:** System prompt is so specific it fails on edge cases
- **Evaluation overfitting:** Model benchmarks well because test data leaked into training

**Signs of RAG retrieval problems:**
- Same chunks retrieved for very different queries
- Low context recall (missing relevant chunks)
- Low faithfulness (answer contradicts retrieved context)
