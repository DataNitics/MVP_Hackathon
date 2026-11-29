# API Documentation

<!-- Updated: 2026-11-29 -->

## Base URL

- **Local development:** `http://localhost:3000`
- **Production (Vercel):** `https://your-project.vercel.app`

All API routes require authentication via Supabase session cookies unless noted otherwise.

---

## Authentication

Authentication is handled by Supabase Auth. Sessions are managed via HTTP-only cookies through `@supabase/ssr`.

- **Login:** `POST /auth/callback` (Supabase OAuth callback)
- **Session check:** Automatic via middleware in `src/lib/supabase/middleware.ts`
- **Logout:** Client-side Supabase signOut call

---

## Health Check

### `GET /api/health`

No authentication required.

**Response:**
```json
{
  "status": "ok",
  "timestamp": "2026-11-29T07:56:12Z",
  "ai": "connected",
  "db": "connected"
}
```

---

## Chat

### `POST /api/chat`

Send a message to the AI career counselor.

**Request:**
```typescript
{
  message: string;      // User message (max 2000 chars)
  history?: Array<{
    role: "user" | "assistant";
    content: string;
  }>;
}
```

**Response:** Streaming text (`text/event-stream`) or JSON:
```typescript
{
  reply: string;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
  }
}
```

---

## Assessment

### `POST /api/assessment/generate`

Generate a personalized career assessment.

**Request:**
```typescript
{
  career: string;         // Target career path
  numQuestions?: number;  // Default: 50
}
```

**Response:**
```typescript
{
  questions: Array<{
    id: string;
    question: string;
    options: string[];
    category: "technical" | "personality" | "interest" | "aptitude";
  }>;
  sessionId: string;
}
```

### `POST /api/assessment/submit`

Submit completed assessment answers.

**Request:**
```typescript
{
  sessionId: string;
  answers: Array<{
    questionId: string;
    selectedOption: number;
  }>;
}
```

**Response:**
```typescript
{
  score: number;          // 0-100
  readiness: "low" | "medium" | "high";
  strengths: string[];
  gaps: string[];
  recommendations: string[];
}
```

---

## Skills Quiz

### `POST /api/skills/quiz/generate`

Generate a skills assessment quiz.

**Request:**
```typescript
{
  career: string;
  skills: string[];  // Skills to test
}
```

**Response:**
```typescript
{
  questions: Array<{
    id: string;
    skill: string;
    question: string;
    options: string[];
    correctIndex: number;
  }>;
}
```

### `POST /api/skills/quiz/analyze`

Analyze quiz results and generate gap analysis.

**Request:**
```typescript
{
  career: string;
  answers: Array<{
    questionId: string;
    selectedIndex: number;
    correctIndex: number;
    skill: string;
  }>;
}
```

**Response:**
```typescript
{
  overallScore: number;
  skillScores: Record<string, number>;
  strengths: string[];
  gaps: string[];
  learningResources: Array<{
    skill: string;
    resources: string[];
  }>;
}
```

---

## Challenges

### `GET /api/challenges/categories`

Get available challenge categories.

**Response:**
```typescript
{
  categories: string[];
}
```

### `POST /api/challenges/generate`

Generate a new coding challenge.

**Request:**
```typescript
{
  career?: string;
  difficulty?: "easy" | "medium" | "hard";
  category?: string;
}
```

**Response:**
```typescript
{
  id: string;
  title: string;
  description: string;
  starterCode: string;
  language: string;
  testCases: Array<{
    input: string;
    expected: string;
  }>;
  hints: string[];
}
```

### `POST /api/challenges/run`

Execute code against test cases.

**Request:**
```typescript
{
  code: string;
  language: string;
  testCases: Array<{ input: string; expected: string }>;
}
```

**Response:**
```typescript
{
  results: Array<{
    passed: boolean;
    output: string;
    expected: string;
    executionTime: number;
  }>;
  allPassed: boolean;
}
```

### `POST /api/challenges/verify`

Verify challenge solution (server-side truth).

**Request:**
```typescript
{
  challengeId: string;
  code: string;
  language: string;
}
```

**Response:**
```typescript
{
  passed: boolean;
  score: number;
  feedback: string;
}
```

### `POST /api/challenges/bulk-generate`

Generate multiple challenges (teacher use).

---

## Resume

### `POST /api/resume/analyze`

Analyze a resume document.

**Request:** `multipart/form-data`
```
file: File  // PDF, image, or text file (max 10MB)
```

**Response:**
```typescript
{
  isResume: boolean;        // AI validation result
  atsScore: number;         // 0-100
  strengths: string[];
  improvements: string[];
  keywords: {
    found: string[];
    missing: string[];
  };
  formatting: {
    score: number;
    suggestions: string[];
  };
}
```

---

## Trends

### `GET /api/trends/booming`

Get booming career roles.

**Response:**
```typescript
{
  roles: Array<{
    title: string;
    growth: string;
    demand: string;
    avgSalary: string;
  }>;
}
```

### `GET /api/trends/[career]`

Get detailed trends for a specific career.

**Response:**
```typescript
{
  career: string;
  demand: "low" | "medium" | "high" | "very_high";
  salaryRange: { min: number; max: number; currency: string };
  skills: string[];
  outlook: string;
  companies: string[];
}
```

---

## Exams

### `POST /api/exams/generate`

Generate exam practice questions.

**Request:**
```typescript
{
  examType: string;  // "JEE" | "GATE" | "UPSC" | custom
  subject: string;
  numQuestions?: number;
}
```

### `POST /api/exams/evaluate`

Evaluate exam answers.

### `GET /api/exams/updates`

Get latest exam news and updates.

---

## Account

### `POST /api/account/delete`

Delete user account and all associated data. Requires password confirmation.

**Request:**
```typescript
{
  password: string;  // Current account password (confirmed server-side)
}
```

**Response:**
```typescript
{
  success: boolean;
  message: string;
}
```

---

## Proctoring

### `POST /api/proctoring/violation`

Report a proctoring violation (tab switch, focus loss).

**Request:**
```typescript
{
  sessionId: string;
  violationType: "tab_switch" | "focus_loss" | "copy_paste";
  timestamp: string;
}
```

---

## Force Teacher (Admin)

### `POST /api/force-teacher`

Assign teacher role to a user (admin only).

---

## Error Format

All API errors return:
```typescript
{
  error: string;    // Human-readable error message (no internal details)
  code?: string;    // Optional error code
}
```

**HTTP Status Codes:**
- `400` — Invalid request (Zod validation failure)
- `401` — Not authenticated
- `403` — Forbidden (not authorized for this resource)
- `429` — Rate limited (too many requests)
- `500` — Internal server error

---

## Rate Limits

| Route | Limit |
|---|---|
| `/api/chat` | 10 concurrent requests |
| `/api/assessment/generate` | 5 concurrent requests |
| `/api/challenges/generate` | 5 concurrent requests |
| `/api/resume/analyze` | 3 concurrent requests |
| Other AI routes | 5 concurrent requests |
