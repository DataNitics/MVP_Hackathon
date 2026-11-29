# LLMs — Large Language Models

<!-- Updated: 2026-11-29 -->

## What is an LLM?

A **Large Language Model** is a neural network with billions of parameters, trained on massive text datasets to predict the next token given previous tokens. Through this simple training objective, LLMs acquire a broad range of capabilities.

---

## How LLMs Are Built

### 1. Pre-training
- Collect massive text corpus (internet, books, code — typically 1-15 trillion tokens)
- Train the model to predict the next token on this corpus
- Billions of parameters are optimized via gradient descent
- Takes weeks/months on thousands of GPUs
- Result: a base model with broad language capabilities

### 2. Instruction Tuning (SFT)
- Fine-tune the base model on instruction-following examples
- Format: `{"instruction": "...", "output": "..."}`
- Teaches the model to follow user instructions
- Result: an instruction-following model

### 3. RLHF / DPO (Alignment)
- Collect human preferences: for two responses, which is better?
- Train a reward model from preferences
- Use RL (PPO) or DPO to optimize the LLM toward higher reward
- Result: a helpful, harmless, honest model

---

## Model Families

| Family | Creator | Open | Size Range |
|---|---|---|---|
| GPT-4o / o3 | OpenAI | ❌ | Unknown |
| Claude 3.5 / 4 | Anthropic | ❌ | Unknown |
| Gemini 1.5 / 2 | Google | ❌ | Unknown |
| Llama 3.3 | Meta | ✅ | 8B, 70B, 405B |
| Qwen 2.5 | Alibaba | ✅ | 0.5B–72B |
| Mistral / Mixtral | Mistral | ✅ | 7B–8×22B |
| DeepSeek R1/V3 | DeepSeek | ✅ | 7B–671B |
| Gemma 3 | Google | ✅ | 1B–27B |
| CodeLlama | Meta | ✅ | 7B–70B |

---

## Context Window

The context window is the **maximum number of tokens** an LLM can process in a single inference.

| Model | Context |
|---|---|
| GPT-4o | 128K tokens |
| Claude 3.5 | 200K tokens |
| Gemini 1.5 Pro | 1M tokens |
| Llama 3.3 70B | 128K tokens |
| Qwen 2.5 7B | 128K tokens |

~4 chars per token → 128K tokens ≈ 100,000 words ≈ a full novel.

---

## Quantization

Reduces model size for deployment on consumer hardware:

| Format | Precision | VRAM (7B) | Quality Loss |
|---|---|---|---|
| FP32 | 32-bit float | 28 GB | None (reference) |
| BF16 / FP16 | 16-bit | 14 GB | Minimal |
| INT8 (GPTQ/AWQ) | 8-bit | 7 GB | Very small |
| INT4 (GGUF Q4) | 4-bit | 4 GB | Moderate |

**CareerPath uses AWQ-quantized models** (e.g., `Qwen2.5-Coder-7B-Instruct-AWQ`) for the self-hosted vLLM setup.

---

## Inference

**Key-Value (KV) Cache:**
- During generation, attention keys/values from previous tokens are cached
- Avoids recomputing them for each new token
- Major performance optimization
- Memory scales with sequence length

**Batching:**
- Process multiple requests in parallel
- vLLM uses continuous batching for high throughput

**Speculative Decoding:**
- Use a small "draft" model to propose tokens
- Verify with the large model in parallel
- 2-3× speedup for free

---

## LLMs Used in This Project

| Context | Model | Provider |
|---|---|---|
| CareerPath (cloud) | `llama-3.3-70b-versatile` | Groq |
| CareerPath (self-hosted) | `Qwen2.5-Coder-7B-Instruct-AWQ` | vLLM |
| Test / fast mode | `Qwen/Qwen2.5-Coder-7B-Instruct-AWQ` | vLLM |
| Personal AI Brain | Configurable via provider.ts | Any |
| TONY (planned) | Local Qwen or Llama | Ollama / vLLM |

---

## Choosing a Model

| Task | Recommended Model |
|---|---|
| General reasoning | Llama 3.3 70B, Claude 3.5, GPT-4o |
| Coding | Qwen 2.5 Coder, DeepSeek Coder |
| Fast / cheap | Llama 3.1 8B, Qwen 2.5 7B |
| Long context | Gemini 1.5 Pro, Claude 3 Haiku |
| Local (no GPU) | Llama 3.2 3B (CPU), Phi-3 mini |
| Embedding | text-embedding-3-small, all-MiniLM-L6-v2 |

---

## Hallucination

LLMs generate text that is statistically plausible, not necessarily factually true.

**Causes:**
- Training data contains errors
- Model generalizes from patterns, not facts
- Generation is probabilistic — it fills gaps with likely-sounding text

**Mitigations:**
- RAG: ground responses in retrieved documents
- Structured output + Zod validation
- Lower temperature for factual tasks
- Cite sources and ask the model to only answer from given context
- Human review for high-stakes decisions
