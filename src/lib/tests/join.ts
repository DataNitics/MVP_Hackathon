/**
 * Secure Test Joining Helper
 * ==========================
 * Uses the `join_test_by_code` SECURITY DEFINER RPC so students never query
 * unpublished `tests` rows directly before an authorized session exists.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export interface JoinTestResult {
    ok: boolean;
    error?: string;
    test_id?: string;
    test_status?: "created" | "started" | "completed";
    session_id?: string;
    session_status?: "joined" | "in_progress" | "completed";
}

export async function joinTestByCode(
    supabase: SupabaseClient,
    rawCode: string
): Promise<JoinTestResult> {
    const normalized = rawCode.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(normalized)) {
        return { ok: false, error: "Please enter a valid 6-letter code." };
    }

    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError || !userData?.user) {
        return { ok: false, error: "Unauthorized" };
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- rpc not in generated types
    const { data, error } = await (supabase as any).rpc("join_test_by_code", {
        p_code: normalized,
    });

    if (error) {
        return {
            ok: false,
            error: error.message || "An error occurred while joining the test.",
        };
    }

    if (!data || data.ok !== true) {
        return {
            ok: false,
            error: data?.error || "Test not found. Please check your code.",
        };
    }

    return data as JoinTestResult;
}
