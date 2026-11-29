// GET /api/health - liveness + dependency status (for UptimeRobot / ops).
// Returns 200 when all critical deps respond, 502 when something is down.

import { NextResponse } from "next/server";
import { supabaseUrlForServer } from "@/lib/supabase/url";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface DepCheck {
    ok: boolean;
    detail: string;
    ms: number;
}

async function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
    return await Promise.race([
        p,
        new Promise<T>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
    ]);
}

async function checkSupabase(): Promise<DepCheck> {
    const start = Date.now();
    try {
        const url = supabaseUrlForServer();
        const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
        // Service role key is used SERVER-SIDE ONLY for the DB connectivity probe.
        // It never reaches the browser. It bypasses RLS intentionally so the health
        // check reports DB reachability rather than individual user permissions.
        const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

        if (!url || !anonKey) return { ok: false, detail: "env vars missing", ms: Date.now() - start };

        // 1. Verify GoTrue Auth service + API key validity (anon key is fine here)
        const authRes = await withTimeout(
            fetch(`${url}/auth/v1/settings`, { headers: { apikey: anonKey }, signal: AbortSignal.timeout(5000) }),
            6000
        );
        if (!authRes.ok) {
            return { ok: false, detail: `auth HTTP ${authRes.status}`, ms: Date.now() - start };
        }

        // 2. Verify PostgREST database schema availability.
        //
        // WHY SERVICE ROLE KEY:
        //   The anon key (sb_publishable_...) is NOT a JWT. PostgREST requires a
        //   JWT as the Authorization: Bearer token to identify the calling role.
        //   When the publishable key is sent as Bearer, PostgREST falls back to the
        //   'anon' role which intentionally has no SELECT on profiles. This causes a
        //   false-positive 42501 "permission denied" that looks like missing grants
        //   even when grants are correctly applied.
        //
        //   The service role key (sb_secret_...) IS accepted by PostgREST as a
        //   valid secret token, bypasses RLS, and returns HTTP 200 when the DB is
        //   reachable and the schema exists — which is exactly what this probe needs.
        //
        //   Security: SUPABASE_SERVICE_ROLE_KEY is a server-only env var, never
        //   exposed to the browser. The health endpoint itself is public but it
        //   does NOT return the key or any user data — only a boolean status.
        const dbKey = serviceKey ?? anonKey; // graceful fallback if svc key not configured
        const dbRes = await withTimeout(
            fetch(`${url}/rest/v1/profiles?select=id&limit=1`, {
                headers: {
                    apikey: dbKey,
                    Authorization: `Bearer ${dbKey}`,
                    "x-no-rls": "true", // ignored if svc key already bypasses RLS
                },
                signal: AbortSignal.timeout(5000),
            }),
            6000
        );

        if (dbRes.status === 200 || dbRes.status === 206) {
            return { ok: true, detail: "auth ok, db ok", ms: Date.now() - start };
        }

        if (dbRes.status === 404) {
            // PostgREST returns 404 when the table doesn't exist in its schema cache
            return {
                ok: false,
                detail: "auth ok, schema missing — run supabase/schema.sql in SQL Editor",
                ms: Date.now() - start,
            };
        }

        if (dbRes.status === 401 || dbRes.status === 403) {
            let hint = `db HTTP ${dbRes.status}`;
            try {
                const body = (await dbRes.json()) as { code?: string; message?: string };
                if (body?.code === "42501" || body?.message?.includes("permission denied")) {
                    hint = !serviceKey
                        ? "auth ok, db permission denied — set SUPABASE_SERVICE_ROLE_KEY in .env"
                        : "auth ok, db permission denied (unexpected — run grants_diagnostic.sql)";
                }
            } catch {
                hint = `auth ok, db HTTP ${dbRes.status}`;
            }
            return { ok: false, detail: hint, ms: Date.now() - start };
        }

        return {
            ok: dbRes.status < 500,
            detail: `auth ok, db HTTP ${dbRes.status}`,
            ms: Date.now() - start,
        };
    } catch (e) {
        return { ok: false, detail: e instanceof Error ? e.message : "error", ms: Date.now() - start };
    }
}

async function checkAI(): Promise<DepCheck> {
    const start = Date.now();
    try {
        const base = process.env.AI_BASE_URL;
        if (!base) return { ok: true, detail: "groq cloud (no AI_BASE_URL)", ms: 0 };
        const root = base.replace(/\/$/, "").replace(/\/v1$/, "");
        const res = await withTimeout(
            fetch(`${root}/v1/models`, {
                headers: process.env.AI_API_KEY ? { Authorization: `Bearer ${process.env.AI_API_KEY}` } : {},
                signal: AbortSignal.timeout(5000),
            }),
            6000
        );
        const body = (await res.json().catch(() => ({}))) as { data?: Array<{ id: string }> };
        const hasModel = body.data?.some((m) => m.id === (process.env.AI_MODEL || "careerpath-ai"));
        return { ok: res.ok && Boolean(hasModel), detail: hasModel ? "model ready" : `HTTP ${res.status}`, ms: Date.now() - start };
    } catch (e) {
        return { ok: false, detail: e instanceof Error ? e.message : "error", ms: Date.now() - start };
    }
}

async function checkJudge0(): Promise<DepCheck> {
    const start = Date.now();
    try {
        const url = process.env.JUDGE0_URL;
        if (!url) return { ok: true, detail: "not configured (external executors used)", ms: 0 };
        const headers: Record<string, string> = {};
        if (process.env.JUDGE0_AUTH_TOKEN) headers["X-Auth-Token"] = process.env.JUDGE0_AUTH_TOKEN;
        const res = await withTimeout(
            fetch(`${url.replace(/\/$/, "")}/system_info`, { headers, signal: AbortSignal.timeout(5000) }),
            6000
        );
        return { ok: res.ok, detail: `HTTP ${res.status}`, ms: Date.now() - start };
    } catch (e) {
        return { ok: false, detail: e instanceof Error ? e.message : "error", ms: Date.now() - start };
    }
}

export async function GET() {
    const [supabase, ai, judge0] = await Promise.all([checkSupabase(), checkAI(), checkJudge0()]);
    const allOk = supabase.ok && ai.ok; // judge0 has non-Judge0 fallbacks, so not critical here

    return NextResponse.json(
        {
            status: allOk ? "healthy" : "degraded",
            time: new Date().toISOString(),
            deps: { supabase, ai, judge0 },
        },
        { status: allOk ? 200 : 502 }
    );
}
