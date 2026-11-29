# Transformers Architecture

<!-- Updated: 2026-11-29 -->

## The Transformer Architecture

Introduced in "Attention Is All You Need" (Vaswani et al., 2017). The transformer replaced RNNs and LSTMs as the dominant sequence modeling architecture.

**Core innovation:** Replace sequential processing with **parallelizable self-attention**.

---

## High-Level Architecture

```
Input Tokens → [Token Embedding + Positional Encoding]
                              │
                     ┌────────▼────────┐
                     │   Transformer   │
                     │   Block × N     │
                     │                 │
                     │  ┌───────────┐  │
                     │  │Multi-Head │  │
                     │  │ Attention │  │
                     │  └─────┬─────┘  │
                     │        │ + residual
                     │  ┌─────▼─────┐  │
                     │  │   Layer   │  │
                     │  │   Norm    │  │
                     │  └─────┬─────┘  │
                     │        │        │
                     │  ┌─────▼─────┐  │
                     │  │  Feed-    │  │
                     │  │  Forward  │  │
                     │  └─────┬─────┘  │
                     │        │ + residual
                     │  ┌─────▼─────┐  │
                     │  │   Layer   │  │
                     │  │   Norm    │  │
                     │  └───────────┘  │
                     └────────┬────────┘
                              │
                         Output logits
```

---

## Three Architecture Variants

### 1. Encoder-Only (BERT-style)
- Bidirectional: each token attends to all others
- Good for: understanding, classification, embeddings
- Examples: BERT, RoBERTa, DistilBERT

### 2. Decoder-Only (GPT-style)
- Causal: each token only attends to previous tokens
- Good for: text generation (autoregressive)
- Examples: GPT-4, Llama 3, Claude, Gemini, Qwen

### 3. Encoder-Decoder (T5-style)
- Encoder processes input, decoder generates output
- Good for: translation, summarization, seq2seq
- Examples: T5, BART, mT5

**Modern LLMs use decoder-only** (simpler, scales better for generation).

---

## Key Components

### Positional Encoding
Transformers process tokens in parallel (no inherent order). Position must be explicitly encoded.

**Absolute PE:** Add fixed sinusoidal values to token embeddings (original paper)

**RoPE (Rotary Position Embedding):** Rotate Q and K vectors based on position (Llama, Qwen). Better for long contexts.

**ALiBi:** Add position bias to attention scores (some models). Zero extra parameters.

### Layer Normalization
Normalizes activations for training stability. Applied before or after attention sublayers.

**Pre-LN** (modern): normalize BEFORE attention → more stable training
**Post-LN** (original): normalize AFTER → original paper convention

### Residual Connections
Every sublayer has a skip connection: `output = sublayer(x) + x`

Prevents gradient vanishing, enables training very deep networks.

### Feed-Forward Network (FFN)
Two linear layers with activation:
```
FFN(x) = max(0, xW₁ + b₁)W₂ + b₂   # ReLU
# or
FFN(x) = SiLU(xW₁)⊗(xW_gate)W₂     # SwiGLU (modern)
```

FFN dimension is typically 4× the model hidden dimension.

---

## Scaling Laws

Chinchilla scaling laws (Hoffmann et al., 2022):
- Optimal training: tokens ≈ 20× parameters
- 7B model → train on ~140B tokens
- Performance scales predictably with compute

**Implications for model selection:**
- 7B well-trained > 70B poorly-trained
- Instruct models (fine-tuned) >> base models for most tasks

---

## Modern LLM Improvements Over Original Transformer

| Improvement | Purpose |
|---|---|
| RoPE | Better position encoding for long contexts |
| GQA (Grouped Query Attention) | Faster inference, less memory |
| SwiGLU activation | Better FFN performance |
| RMSNorm instead of LayerNorm | More efficient normalization |
| Flash Attention | Memory-efficient attention computation |
| Mixture of Experts (MoE) | More parameters, same compute cost |

---

## Parameters in a 7B Model

For a ~7 billion parameter decoder-only model (e.g., Llama 3 8B):
- 32 transformer layers
- Hidden dimension: 4096
- Attention heads: 32 (grouped query: 8 KV heads)
- FFN intermediate: ~11,000
- Vocabulary: 128,000

**Memory requirement:** 7B × 2 bytes (fp16) = ~14 GB VRAM minimum
