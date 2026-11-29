import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const teacherSignupSchema = z.object({
    email: z.string().email("Please enter a valid email address"),
    password: z.string().min(6, "Password must be at least 6 characters"),
    fullName: z.string().min(1, "Full name is required").max(120),
    accessCode: z.string().min(1, "Teacher access code is required"),
});

export async function POST(request: NextRequest) {
    try {
        const body = await request.json().catch(() => null);
        const parsed = teacherSignupSchema.safeParse(body);

        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.issues[0]?.message || "Invalid signup payload" },
                { status: 400 }
            );
        }

        const expectedCode = process.env.TEACHER_ACCESS_CODE;
        if (!expectedCode) {
            return NextResponse.json(
                { error: "Teacher signup is not configured on this server." },
                { status: 503 }
            );
        }
        if (parsed.data.accessCode !== expectedCode) {
            return NextResponse.json(
                { error: "Invalid Teacher Access Code" },
                { status: 403 }
            );
        }

        const supabase = await createClient();
        const { data, error } = await supabase.auth.signUp({
            email: parsed.data.email,
            password: parsed.data.password,
            options: {
                data: {
                    full_name: parsed.data.fullName,
                    role: "teacher",
                },
            },
        });

        if (error) {
            return NextResponse.json({ error: error.message }, { status: 400 });
        }

        // Ensure profiles.role is set to 'teacher' via service_role even when
        // handle_new_user() defaults new profiles to 'student'.
        if (data.user?.id) {
            const admin = createAdminClient();
            // eslint-disable-next-line @typescript-eslint/no-explicit-any -- profiles.role missing from generated types
            await (admin as any)
                .from("profiles")
                .upsert({ id: data.user.id, email: parsed.data.email, full_name: parsed.data.fullName, role: "teacher" }, { onConflict: "id" });
        }

        return NextResponse.json({
            userId: data.user?.id ?? null,
            hasSession: Boolean(data.session),
        });
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "Failed to register teacher account";
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
