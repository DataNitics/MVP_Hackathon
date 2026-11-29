/**
 * Knowledge Search API — Personal AI Brain
 * ==========================================
 * GET /api/knowledge/search?q=...&category=...
 * 
 * Server-side keyword search across knowledge Markdown files.
 * No vector DB required — works immediately on any deployment.
 * 
 * Security:
 * - Requires Supabase authentication
 * - Path traversal is fully prevented
 * - File access is restricted to the knowledge/ directory
 * - No user content is written
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";
import path from "path";
import fs from "fs/promises";

// ─────────────────────────────────────────────────────────────────────────────
// Config
// ─────────────────────────────────────────────────────────────────────────────

const KNOWLEDGE_BASE_PATH = path.resolve(process.cwd(), "knowledge");
const VALID_CATEGORIES = ["profile", "learning", "technical", "projects", "experiments", "decisions"] as const;
type Category = (typeof VALID_CATEGORIES)[number];

// ─────────────────────────────────────────────────────────────────────────────
// Input validation
// ─────────────────────────────────────────────────────────────────────────────

const SearchQuerySchema = z.object({
  q: z.string().min(2).max(200),
  category: z.enum(VALID_CATEGORIES).optional(),
  limit: z.coerce.number().int().min(1).max(20).default(10),
});

// ─────────────────────────────────────────────────────────────────────────────
// Security: safe path resolution
// ─────────────────────────────────────────────────────────────────────────────

function safePath(relative: string): string | null {
  // Reject traversal sequences
  if (relative.includes("..") || relative.startsWith("/") || relative.includes("\\")) {
    return null;
  }
  const resolved = path.resolve(KNOWLEDGE_BASE_PATH, relative);
  // Ensure the resolved path is still inside knowledge/
  if (!resolved.startsWith(KNOWLEDGE_BASE_PATH + path.sep) && resolved !== KNOWLEDGE_BASE_PATH) {
    return null;
  }
  return resolved;
}

// ─────────────────────────────────────────────────────────────────────────────
// Search logic
// ─────────────────────────────────────────────────────────────────────────────

interface SearchResult {
  file: string;
  category: string;
  path: string;
  excerpt: string;
  occurrences: number;
}

async function searchKnowledge(
  query: string,
  category?: Category,
  limit = 10
): Promise<SearchResult[]> {
  const queryLower = query.toLowerCase();
  const results: SearchResult[] = [];

  const categoriesToSearch: Category[] = category
    ? [category]
    : [...VALID_CATEGORIES];

  for (const cat of categoriesToSearch) {
    const catPath = safePath(cat);
    if (!catPath) continue;

    let entries: string[] = [];
    try {
      entries = await fs.readdir(catPath);
    } catch {
      continue; // Directory doesn't exist — skip
    }

    for (const entry of entries) {
      if (!entry.endsWith(".md")) continue;

      const filePath = safePath(`${cat}/${entry}`);
      if (!filePath) continue;

      let content: string;
      try {
        content = await fs.readFile(filePath, "utf-8");
      } catch {
        continue;
      }

      const contentLower = content.toLowerCase();
      if (!contentLower.includes(queryLower)) continue;

      // Count occurrences for relevance ranking
      const occurrences = (contentLower.match(new RegExp(queryLower.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g")) ?? []).length;

      // Find the best excerpt around the first match
      const idx = contentLower.indexOf(queryLower);
      const start = Math.max(0, idx - 150);
      const end = Math.min(content.length, idx + 450);
      let excerpt = content.slice(start, end).trim();
      if (start > 0) excerpt = "…" + excerpt;
      if (end < content.length) excerpt = excerpt + "…";

      results.push({
        file: entry,
        category: cat,
        path: `${cat}/${entry}`,
        excerpt,
        occurrences,
      });
    }
  }

  // Sort by relevance descending
  results.sort((a, b) => b.occurrences - a.occurrences);
  return results.slice(0, limit);
}

// ─────────────────────────────────────────────────────────────────────────────
// Route Handler
// ─────────────────────────────────────────────────────────────────────────────

export async function GET(req: NextRequest): Promise<NextResponse> {
  // Authentication check
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Parse and validate query params
  const url = new URL(req.url);
  const raw = {
    q: url.searchParams.get("q") ?? "",
    category: url.searchParams.get("category") ?? undefined,
    limit: url.searchParams.get("limit") ?? "10",
  };

  const parsed = SearchQuerySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid query parameters", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { q, category, limit } = parsed.data;

  try {
    const results = await searchKnowledge(q, category, limit);
    return NextResponse.json({
      query: q,
      category: category ?? "all",
      count: results.length,
      results,
    });
  } catch (error) {
    console.error("[/api/knowledge/search] Error:", error);
    return NextResponse.json({ error: "Search failed" }, { status: 500 });
  }
}
