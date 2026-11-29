import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
    return NextResponse.json(
        { error: "Method Not Allowed. Use POST with a valid teacher access code." },
        { status: 405 }
    );
}

export async function POST(request: NextRequest) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
        return NextResponse.json({ error: "Not logged in" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({})) as { accessCode?: string };
    const expectedCode = process.env.TEACHER_ACCESS_CODE || "TEACHER2026";
    if (!body.accessCode || body.accessCode !== expectedCode) {
        return NextResponse.json({ error: "Invalid Teacher Access Code" }, { status: 403 });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- profiles.role is missing from generated Database types
    const { error } = await (supabase as any)
        .from("profiles")
        .update({ role: "teacher" })
        .eq("id", user.id);

    if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await supabase.auth.updateUser({
        data: { role: "teacher" },
    });

    return NextResponse.json({ ok: true, redirectTo: "/teacher" });
}
