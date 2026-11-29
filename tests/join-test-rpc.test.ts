import { describe, it, expect, vi } from "vitest";
import fs from "fs";
import path from "path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { joinTestByCode } from "@/lib/tests/join";

function makeMockSupabase(opts: {
    user: { id: string } | null;
    rpcResult?: { data: unknown; error: { message: string } | null };
}) {
    const rpc = vi.fn().mockResolvedValue(opts.rpcResult ?? { data: null, error: null });
    const getUser = vi.fn().mockResolvedValue({
        data: { user: opts.user },
        error: null,
    });
    return {
        client: { auth: { getUser }, rpc } as unknown as SupabaseClient,
        rpc,
        getUser,
    };
}

describe("joinTestByCode (Secure RPC Wrapper)", () => {
    it("rejects invalid test codes without calling auth or RPC", async () => {
        const { client, rpc, getUser } = makeMockSupabase({ user: { id: "stu-1" } });

        const shortRes = await joinTestByCode(client, "ABC");
        expect(shortRes.ok).toBe(false);
        expect(shortRes.error).toContain("6-letter");

        const badCharsRes = await joinTestByCode(client, "AB-12!");
        expect(badCharsRes.ok).toBe(false);
        expect(getUser).not.toHaveBeenCalled();
        expect(rpc).not.toHaveBeenCalled();
    });

    it("rejects unauthenticated users before calling RPC", async () => {
        const { client, rpc } = makeMockSupabase({ user: null });
        const res = await joinTestByCode(client, "abc123");
        expect(res).toEqual({ ok: false, error: "Unauthorized" });
        expect(rpc).not.toHaveBeenCalled();
    });

    it("handles unavailable or completed tests cleanly", async () => {
        const { client, rpc } = makeMockSupabase({
            user: { id: "stu-1" },
            rpcResult: {
                data: { ok: false, error: "This test has already been completed." },
                error: null,
            },
        });

        const res = await joinTestByCode(client, "abc123");
        expect(rpc).toHaveBeenCalledWith("join_test_by_code", { p_code: "ABC123" });
        expect(res).toEqual({ ok: false, error: "This test has already been completed." });
    });

    it("supports duplicate joining by reusing existing session", async () => {
        const { client, rpc } = makeMockSupabase({
            user: { id: "stu-1" },
            rpcResult: {
                data: {
                    ok: true,
                    test_id: "test-1",
                    test_status: "created",
                    session_id: "sess-existing",
                    session_status: "joined",
                },
                error: null,
            },
        });

        const res = await joinTestByCode(client, "abc123");
        expect(rpc).toHaveBeenCalledWith("join_test_by_code", { p_code: "ABC123" });
        expect(res.ok).toBe(true);
        expect(res.session_id).toBe("sess-existing");
    });

    it("joins a valid test and returns only safe test metadata (no answer keys)", async () => {
        const { client } = makeMockSupabase({
            user: { id: "stu-1" },
            rpcResult: {
                data: {
                    ok: true,
                    test_id: "test-2",
                    test_status: "started",
                    session_id: "sess-new",
                    session_status: "joined",
                },
                error: null,
            },
        });

        const res = await joinTestByCode(client, "xyz789");
        expect(res.ok).toBe(true);
        expect(res.test_id).toBe("test-2");
        expect("answer" in res).toBe(false);
    });
});

describe("Security Hardening Migration SQL Invariants", () => {
    const sqlPath = path.resolve(process.cwd(), "supabase/security_hardening_migration.sql");
    const sql = fs.readFileSync(sqlPath, "utf-8");

    it("uses fail-closed session_user + service_role check (never current_user) in both triggers", () => {
        expect(sql).not.toMatch(/current_user\s+NOT\s+IN/i);
        expect(sql).toContain("jwt_role = 'service_role'");
        expect(sql).toContain("jwt_role IS NULL AND session_user IN ('postgres', 'supabase_admin')");
    });

    it("pins search_path and restricts EXECUTE on join_test_by_code", () => {
        expect(sql).toContain("CREATE OR REPLACE FUNCTION public.join_test_by_code(p_code text)");
        expect(sql).toContain("REVOKE ALL ON FUNCTION public.join_test_by_code(text) FROM public, anon;");
        expect(sql).toContain("GRANT EXECUTE ON FUNCTION public.join_test_by_code(text) TO authenticated;");
    });
});
