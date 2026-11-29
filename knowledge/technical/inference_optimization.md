# Inference Optimization

<!-- Updated: 2026-11-29 -->

## Why Inference Optimization Matters

Training is a one-time cost. **Inference** runs at every user request — it determines latency, throughput, and cost. Optimizing inference is essential for production AI.

---

## Quantization

Reduces precision of model weights to save memory and speed up computation.

| Format | Bits | VRAM (7B model) | Speed | Quality |
|---|---|---|---|---|
| FP32 | 32 | 28 GB | Baseline | Reference |
| BF16 / FP16 | 16 | 14 GB | ~2× | Near-identical |
| INT8 (GPTQ) | 8 | 7 GB | ~2.5× | Very close |
| INT4 (AWQ/GGUF Q4) | 4 | 4 GB | ~3× | Slight degradation |
| INT3 (GGUF Q3) | 3 | 3 GB | ~4× | Noticeable loss |

**CareerPath uses AWQ (Activation-aware Weight Quantization):**
- Near-INT4 quality but better than naive INT4
- Specifically optimized for activation outliers
- Supported by vLLM natively

---

## KV Cache

The **Key-Value cache** stores computed attention keys and values for previously processed tokens.

**Without KV cache:** Each new token requires recomputing all previous tokens' attention → `O(n²)` cost per token.

**With KV cache:** Each new token only computes its own attention, reads previous values from cache → `O(n)` cost per token.

**Cost:** KV cache uses GPU memory:
- Size = `2 × num_layers × num_kv_heads × head_dim × seq_len × dtype_bytes`
- For 70B model, 4096 token context, FP16 ≈ ~5 GB extra VRAM

**vLLM's PagedAttention:** Manages KV cache in fixed-size pages (like OS virtual memory) — eliminates fragmentation, enables larger effective batch sizes.

---

## Batching

**Naive batching:** All requests in a batch wait for the longest one before returning.

**Continuous batching (iteration-level scheduling):**
- As soon as one sequence in a batch finishes, a new one takes its slot
- Dramatically improves GPU utilization
- Used by: vLLM, TensorRT-LLM

**Result:** vLLM continuous batching → 10-20× higher throughput vs. naive serving.

---

## Speculative Decoding

LLM generation is memory-bandwidth-bound, not compute-bound. GPU compute is underutilized during token generation.

**Speculative decoding:**
1. Small "draft" model generates K tokens quickly
2. Large "verifier" model checks all K tokens in parallel (one forward pass)
3. Accept tokens that match, reject the first mismatch
4. Result: 2-3× speedup with no quality loss (mathematically equivalent)

---

## Flash Attention

Standard attention: `O(n²)` memory, writes intermediate results to HBM (slow)

**Flash Attention:** Fused kernel that:
- Tiles the computation to fit in SRAM (fast)
- Never writes the full attention matrix to HBM
- Result: 2-4× speedup, 5-20× less memory for attention

Flash Attention 2 and 3 extend this further. All modern inference engines use it.

---

## Tensor Parallelism

Split model layers across multiple GPUs:
- Each GPU holds a shard of each weight matrix
- All-reduce operations synchronize after each layer
- Enables serving models too large for one GPU
- Used for 70B+ models typically needing 2-8 GPUs

**Pipeline parallelism:** Different GPUs handle different layers (sequential but stages can overlap).

---

## Inference Servers

| Server | Strengths | Use Case |
|---|---|---|
| **vLLM** | PagedAttention, continuous batching, OpenAI API | Production self-hosted |
| **Ollama** | Easy setup, model management, local use | Development, local |
| **llama.cpp** | CPU inference, quantized, minimal dependencies | Low-end hardware |
| **TGI** (HuggingFace) | HuggingFace native, streaming | Production |
| **TensorRT-LLM** | NVIDIA-optimized, fastest on NVIDIA | High-performance NVIDIA |

**CareerPath uses vLLM** for self-hosted GPU inference.

---

## Practical Optimization Checklist

For the CareerPath / Personal AI Brain stack:

- [x] Use quantized model (AWQ INT4) → 4× memory reduction
- [x] Set `AI_TIMEOUT_MS` appropriately → prevent hung requests
- [x] Use `maxRetries: 2` in Groq client → handle transient failures
- [x] Rate limiting (`src/lib/ai/limits.ts`) → prevent overload
- [ ] Add caching for deterministic queries (trends, common career questions)
- [ ] Enable streaming for chat routes → perceived latency reduction
- [ ] Add request deduplication → don't process identical concurrent requests

---

## Latency Budget for TONY (Voice AI)

For a voice assistant, end-to-end latency target is **<2 seconds**:

| Component | Target |
|---|---|
| STT (Whisper) | 200–500 ms |
| RAG retrieval | 50–100 ms |
| LLM generation (first token) | 300–600 ms |
| LLM streaming (remaining) | Concurrent with TTS |
| TTS (first audio chunk) | 200–400 ms |
| **Total to first audio** | **750 ms – 1.6 s** |

**Key tricks:**
- Stream LLM tokens to TTS as they arrive (don't wait for full response)
- Use a small fast model (7B) for TONY's main loop
- Cache common queries and responses
