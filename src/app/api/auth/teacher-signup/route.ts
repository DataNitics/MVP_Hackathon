import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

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

        const expectedCode = process.env.TEACHER_ACCESS_CODE || "TEACHER2026";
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

        return NextResponse.json({
            userId: data.user?.id ?? null,
            hasSession: Boolean(data.session),
        });
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "Failed to register teacher account";
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
