/**
 * AI Provider Connection Test API — Personal AI Brain
 * =====================================================
 * POST /api/knowledge/providers/test
 * 
 * Tests connectivity to an AI provider configuration.
 * Used by the settings UI to verify provider configs before saving.
 * 
 * Security:
 * - Server-side only — API keys never reach the browser
 * - Requires authentication
 * - Input strictly validated with Zod
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";
import { createProvider, AIProviderConfigSchema } from "@/lib/ai/provider";

const RequestSchema = z.object({
  config: AIProviderConfigSchema,
});

export async function POST(req: NextRequest): Promise<NextResponse> {
  // Auth check
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Parse request body
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid provider config", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { config } = parsed.data;

  try {
    const provider = createProvider(config);
    const result = await provider.testConnection();

    return NextResponse.json({
      provider: provider.name,
      model: provider.model,
      ok: result.ok,
      latencyMs: result.latencyMs,
      error: result.error ?? null,
    });
  } catch (error) {
    return NextResponse.json({
      ok: false,
      error: error instanceof Error ? error.message : "Connection test failed",
    });
  }
}
