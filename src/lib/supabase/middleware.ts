
import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { supabaseUrlForServer } from "./url";

export async function updateSession(request: NextRequest) {
    let response = NextResponse.next({
        request: {
            headers: request.headers,
        },
    });

    const supabase = createServerClient(
        supabaseUrlForServer(),
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
            cookies: {
                getAll() {
                    return request.cookies.getAll();
                },
                setAll(cookiesToSet) {
                    cookiesToSet.forEach(({ name, value }) =>
                        request.cookies.set(name, value)
                    );
                    response = NextResponse.next({
                        request,
                    });
                    cookiesToSet.forEach(({ name, value, options }) =>
                        response.cookies.set(name, value, options)
                    );
                },
            },
        }
    );

    // Refreshing the auth token
    const {
        data: { user },
    } = await supabase.auth.getUser();

    // Protect user-specific routes at the edge (excluding /api)
    const protectedPrefixes = [
        "/chat",
        "/dashboard",
        "/profile",
        "/teacher",
        "/onboarding",
        "/exams",
        "/privacy",
    ];
    if (
        !request.nextUrl.pathname.startsWith("/api") &&
        protectedPrefixes.some((prefix) => request.nextUrl.pathname.startsWith(prefix))
    ) {
        if (!user) {
            return NextResponse.redirect(new URL("/login", request.url));
        }
    }

    // Redirect logged-in users away from auth pages
    if (request.nextUrl.pathname.startsWith("/login") ||
        request.nextUrl.pathname.startsWith("/register")) {
        if (user) {
            if (user.user_metadata?.role === 'teacher') {
                return NextResponse.redirect(new URL("/teacher", request.url));
            }
            return NextResponse.redirect(new URL("/dashboard", request.url));
        }
    }

    return response;
}
