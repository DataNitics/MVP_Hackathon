/**
 * Knowledge Files List API — Personal AI Brain
 * =============================================
 * GET /api/knowledge/list?category=...
 * 
 * Lists all knowledge files, optionally filtered by category.
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";
import path from "path";
import fs from "fs/promises";

const KNOWLEDGE_BASE_PATH = path.resolve(process.cwd(), "knowledge");
const VALID_CATEGORIES = ["profile", "learning", "technical", "projects", "experiments", "decisions"] as const;
type Category = (typeof VALID_CATEGORIES)[number];

const QuerySchema = z.object({
  category: z.enum(VALID_CATEGORIES).optional(),
});

export async function GET(req: NextRequest): Promise<NextResponse> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(req.url);
  const parsed = QuerySchema.safeParse({
    category: url.searchParams.get("category") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid parameters" }, { status: 400 });
  }

  const { category } = parsed.data;
  const categoriesToList: Category[] = category ? [category] : [...VALID_CATEGORIES];
  const files: Array<{
    file: string;
    category: string;
    path: string;
    sizeChars: number;
    lastModified: string;
  }> = [];

  for (const cat of categoriesToList) {
    const catPath = path.resolve(KNOWLEDGE_BASE_PATH, cat);

    // Safety: ensure we're still inside knowledge base
    if (!catPath.startsWith(KNOWLEDGE_BASE_PATH + path.sep)) continue;

    let entries: string[] = [];
    try {
      entries = await fs.readdir(catPath);
    } catch {
      continue;
    }

    for (const entry of entries) {
      if (!entry.endsWith(".md")) continue;
      // Skip hidden files
      if (entry.startsWith(".")) continue;

      const filePath = path.resolve(catPath, entry);
      // Safety check
      if (!filePath.startsWith(catPath + path.sep) && filePath !== catPath) continue;

      try {
        const content = await fs.readFile(filePath, "utf-8");
        const stat = await fs.stat(filePath);
        files.push({
          file: entry,
          category: cat,
          path: `${cat}/${entry}`,
          sizeChars: content.length,
          lastModified: stat.mtime.toISOString(),
        });
      } catch {
        // Skip files we can't read
      }
    }
  }

  return NextResponse.json({
    total: files.length,
    categories: VALID_CATEGORIES,
    files,
  });
}
