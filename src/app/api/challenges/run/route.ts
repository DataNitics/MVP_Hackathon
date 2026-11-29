// Real Code Execution API - Uses backend execution service (Wandbox-first)
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { executeCodeViaBackend } from "@/lib/backends/execution-service";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
    try {
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const body = await request.json();
        const { code, language, stdin } = body; // Added stdin support

        // Validate input
        if (!code || code.trim().length === 0) {
            return NextResponse.json({
                success: false,
                output: "",
                error: "No code provided. Please write your solution first.",
            });
        }

        if (!language) {
            return NextResponse.json({
                success: false,
                output: "",
                error: "No language specified.",
            });
        }

        // Execute code through backend execution service with optional stdin
        const result = await executeCodeViaBackend(code, language, stdin || "");

        return NextResponse.json({
            success: result.success,
            output: result.output,
            error: result.error,
            language: result.language,
        });
    } catch (error: unknown) {
        console.error("Run Error:", error);
        return NextResponse.json({
            success: false,
            output: "",
            error: error instanceof Error ? error.message : "Failed to execute code",
        });
    }
}
