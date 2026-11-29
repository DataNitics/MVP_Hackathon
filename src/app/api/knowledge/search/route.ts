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
import { searchKnowledge, VALID_CATEGORIES } from "@/lib/knowledge/search";

const SearchQuerySchema = z.object({
  q: z.string().min(2).max(200),
  category: z.enum(VALID_CATEGORIES).optional(),
  limit: z.coerce.number().int().min(1).max(20).default(10),
});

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
    const matches = await searchKnowledge(q, { category, limit });
    const results = matches.map(({ file, category: cat, path: relPath, excerpt, occurrences }) => ({
      file,
      category: cat,
      path: relPath,
      excerpt,
      occurrences,
    }));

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
