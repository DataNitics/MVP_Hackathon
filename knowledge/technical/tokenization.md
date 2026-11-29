# Tokenization

<!-- Updated: 2026-11-29 -->

## What is Tokenization?

Tokenization is the process of converting raw text into the **discrete units (tokens)** that LLMs process. LLMs cannot process raw text characters — they operate on tokens.

**Key insight:** A token is roughly 3-4 characters or 0.75 words in English. This varies significantly by language and content type.

---

## Why Tokenization Matters

- **Context window limits** are measured in tokens, not characters
- **API costs** are based on input + output token count
- **Generation speed** scales with token count
- **Model behavior** depends on how text is tokenized

---

## Tokenization Algorithms

### Byte Pair Encoding (BPE)
Used by: GPT family, Llama, Mistral, Qwen

**Algorithm:**
1. Start with individual characters as the vocabulary
2. Count all adjacent character pairs in the corpus
3. Merge the most frequent pair into a new token
4. Repeat until vocabulary size is reached

**Example evolution:**
```
"hello" → ["h","e","l","l","o"]
           → ["he","l","l","o"]    (after merging h+e)
           → ["he","ll","o"]       (after merging l+l)
           → ["hell","o"]          (after merging hell)
           → ["hello"]             (after merging hello+o)
```

**Properties:** Handles rare and unknown words by falling back to byte-level subwords.

### WordPiece
Used by: BERT, DistilBERT

Similar to BPE but maximizes the likelihood of training data given the vocabulary.

Marks non-first subwords with `##`:
```
"unhappiness" → ["un", "##happi", "##ness"]
```

### SentencePiece
Used by: T5, Llama (v1), mT5

Language-agnostic. Works directly on raw bytes, no pre-tokenization needed. Good for multilingual models and non-space-separated languages (Chinese, Japanese, Thai).

---

## Token Counting

```python
# Using tiktoken (OpenAI's tokenizer, also used by many compatible models)
import tiktoken

enc = tiktoken.get_encoding("cl100k_base")  # GPT-4 tokenizer
tokens = enc.encode("Hello, how are you?")
print(len(tokens))   # 6
print(tokens)        # [9906, 11, 1268, 527, 499, 30]

# Different text, different counts:
print(len(enc.encode("Hello")))          # 1 token
print(len(enc.encode("supercalifragilistic")))  # 5 tokens
print(len(enc.encode("你好世界")))       # Chinese: more tokens per character
```

---

## Token Vocabulary Sizes

| Model | Vocabulary Size |
|---|---|
| GPT-4 | 100,277 |
| Llama 3 | 128,000 |
| Mistral | 32,000 |
| Qwen 2.5 | 151,936 |
| BERT | 30,522 |

Larger vocabulary → fewer tokens per word → more efficient (but larger embedding table).

---

## Tokenization Quirks

### Code is expensive in tokens
```python
# This Python code takes ~15 tokens
def hello():
    print("Hello, World!")
```

### Numbers are inconsistent
- `1` → 1 token
- `100` → 1 token  
- `12345` → may be 1-3 tokens depending on tokenizer

### Spaces matter
- `" hello"` ≠ `"hello"` in tokens (leading space is part of the token)

### Non-English text uses more tokens
- English: ~1 token per word
- Chinese: ~2-3 tokens per character
- Code: varies greatly by language

---

## Token Limits (Context Windows)

| Model | Context Window |
|---|---|
| GPT-3.5-turbo | 16K tokens |
| GPT-4 | 128K tokens |
| Claude 3.5 Sonnet | 200K tokens |
| Gemini 1.5 Pro | 1M tokens |
| Llama 3.3 70B | 128K tokens |
| Qwen 2.5 7B | 128K tokens |

**Practical implication:** At ~4 chars/token, 128K tokens ≈ 512KB of text. That's roughly 300 pages.

---

## Connection to RAG

Chunking in RAG must respect token limits:
- Each retrieved chunk must fit in the context window along with the question
- Typical chunk size: 256-512 tokens (leaves room for multiple chunks + query)
- Overlap between chunks: ~50 tokens (preserve context at boundaries)
