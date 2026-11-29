# AI Fundamentals

<!-- Updated: 2026-11-29 -->

## What is Artificial Intelligence?

**Artificial Intelligence (AI)** is the field of computer science focused on building systems that can perform tasks that typically require human intelligence — such as understanding language, recognizing patterns, making decisions, and learning from experience.

---

## AI vs ML vs Deep Learning

```
Artificial Intelligence (AI)
└── Machine Learning (ML)
    └── Deep Learning (DL)
        └── Large Language Models (LLMs)
            └── Generative AI
```

| Term | Definition |
|---|---|
| AI | Broad field: any technique making machines act intelligently |
| ML | AI subset: systems that learn from data without explicit programming |
| Deep Learning | ML subset: neural networks with many layers |
| LLM | DL model: trained on text, capable of language understanding and generation |
| Generative AI | AI that creates new content (text, images, code, audio) |

---

## Brief History of AI

| Era | Milestone |
|---|---|
| 1950 | Turing Test proposed |
| 1956 | "Artificial Intelligence" coined at Dartmouth |
| 1960s-70s | Rule-based expert systems |
| 1980s | Neural networks revival, backpropagation |
| 1990s | Machine learning becomes practical |
| 2012 | AlexNet — deep learning breakthrough on ImageNet |
| 2017 | "Attention Is All You Need" — Transformers introduced |
| 2018 | BERT — bidirectional language model |
| 2020 | GPT-3 — 175B parameter language model |
| 2022 | ChatGPT — conversational AI goes mainstream |
| 2023 | GPT-4, Llama, Claude, Gemini — LLM proliferation |
| 2024–2026 | Agents, RAG, MCP, multimodal, reasoning models |

---

## Narrow AI vs General AI

| Type | Description | Current Status |
|---|---|---|
| Narrow AI (ANI) | Excels at one specific task | ✅ Exists today |
| General AI (AGI) | Matches human performance across all tasks | ❌ Not yet achieved |
| Superintelligence (ASI) | Surpasses human intelligence in all domains | ❌ Hypothetical |

Modern LLMs appear general but are fundamentally narrow — they excel at language tasks.

---

## Types of Machine Learning

| Type | Description | Example |
|---|---|---|
| Supervised | Learns from labeled examples (input → output) | Image classification |
| Unsupervised | Finds patterns in unlabeled data | Clustering |
| Reinforcement | Learns by reward/penalty signals | Game playing, RLHF |
| Self-supervised | Creates labels from data itself | LLM pre-training |

LLMs use **self-supervised learning** — they predict the next token from the previous tokens.

---

## Why LLMs Work

**Scale hypothesis:** With enough data, compute, and parameters, models learn increasingly general capabilities.

Key ingredients:
1. **Data:** Trillions of tokens of internet text
2. **Architecture:** Transformer (parallel processing, attention)
3. **Compute:** GPU clusters (thousands of GPUs for weeks/months)
4. **Training:** Predict next token → emerges understanding, reasoning, coding ability

**Emergent capabilities** appear only above certain scale thresholds — they aren't explicitly trained.

---

## Current Limitations of AI

| Limitation | Description |
|---|---|
| Hallucination | Generates false information confidently |
| Knowledge cutoff | Doesn't know events after training data |
| Context window | Limited working memory |
| Reasoning errors | Fails on multi-step math/logic without scaffolding |
| Bias | Reflects biases in training data |
| No persistent memory | Each session starts fresh (without external memory) |
| No real-world grounding | No direct perception of the physical world |

**Mitigations:** RAG (knowledge cutoff), agents (actions), memory systems (persistence), chain-of-thought (reasoning).

---

## Practical AI Applications

| Domain | Application |
|---|---|
| Career guidance | Personalized advice, skill gap analysis (CareerPath) |
| Coding | Code generation, debugging, review |
| Education | Tutoring, assessment, explanation |
| Healthcare | Medical record analysis, diagnosis support |
| Research | Literature review, hypothesis generation |
| Business | Document processing, customer support |
| Creative | Writing, image generation, music |

---

## Connection to This Project

CareerPath uses AI for:
- Career counseling chat (Groq/vLLM → Llama/Qwen)
- Assessment question generation (structured output)
- Skills gap analysis (structured output + scoring)
- Resume analysis (PDF parsing + AI evaluation)
- Trend insights (optional Tavily grounding)

TONY will use AI for:
- Voice understanding (STT → LLM → TTS)
- Autonomous task execution (agent loop)
- Long-term memory (RAG over Personal AI Brain)
