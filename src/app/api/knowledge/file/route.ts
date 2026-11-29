/**
 * Knowledge File Read API — Personal AI Brain
 * ============================================
 * GET /api/knowledge/file?path=technical/rag.md
 * 
 * Returns the full content of a knowledge file.
 * Path traversal is fully prevented.
 * 
 * Security:
 * - Requires authentication
 * - Only .md files in knowledge/ are accessible
 * - Path traversal blocked at multiple layers
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";
import path from "path";
import fs from "fs/promises";

const KNOWLEDGE_BASE_PATH = path.resolve(process.cwd(), "knowledge");
const VALID_CATEGORIES = ["profile", "learning", "technical", "projects", "experiments", "decisions"] as const;

const FilePathSchema = z.string()
  .min(3)
  .max(100)
  .regex(/^[a-zA-Z0-9_\-/.]+$/, "Path contains invalid characters")
  .refine((p) => !p.includes(".."), "Path traversal not allowed")
  .refine((p) => p.endsWith(".md"), "Only .md files allowed")
  .refine(
    (p) => VALID_CATEGORIES.some((cat) => p.startsWith(`${cat}/`)),
    "Path must start with a valid category"
  );

function safePath(relative: string): string | null {
  if (relative.includes("..") || relative.startsWith("/")) return null;
  const resolved = path.resolve(KNOWLEDGE_BASE_PATH, relative);
  if (!resolved.startsWith(KNOWLEDGE_BASE_PATH + path.sep)) return null;
  return resolved;
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  // Auth check
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const filePath = new URL(req.url).searchParams.get("path") ?? "";

  const parsed = FilePathSchema.safeParse(filePath);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid file path", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const resolved = safePath(parsed.data);
  if (!resolved) {
    return NextResponse.json({ error: "Invalid path" }, { status: 400 });
  }

  try {
    const content = await fs.readFile(resolved, "utf-8");
    const stat = await fs.stat(resolved);

    return NextResponse.json({
      path: parsed.data,
      content,
      sizeChars: content.length,
      lastModified: stat.mtime.toISOString(),
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }
    console.error("[/api/knowledge/file] Error:", error);
    return NextResponse.json({ error: "Failed to read file" }, { status: 500 });
  }
}
