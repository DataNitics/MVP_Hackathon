"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, GraduationCap, ArrowLeft } from "lucide-react";

export default function LoginPage() {
    const [loading, setLoading] = useState(false);
    const [isRegister, setIsRegister] = useState(false);
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [fullName, setFullName] = useState("");

    const [role, setRole] = useState<"student" | "teacher">("student");
    const [accessCode, setAccessCode] = useState("");

    const router = useRouter();
    const supabase = createClient();

    const handleEmailAuth = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!email || !password) {
            toast.error("Please enter email and password");
            return;
        }

        setLoading(true);

        try {
            if (isRegister) {
                if (role === "teacher") {
                    const res = await fetch("/api/auth/teacher-signup", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            email,
                            password,
                            fullName,
                            accessCode,
                        }),
                    });
                    const result = await res.json().catch(() => ({}));
                    if (!res.ok) {
                        toast.error(result.error || "Failed to register teacher account");
                        setLoading(false);
                        return;
                    }

                    if (!result.hasSession) {
                        const { error: signInError } = await supabase.auth.signInWithPassword({
                            email,
                            password,
                        });
                        if (signInError) {
                            toast.success("Teacher account created! Please check your email to confirm your account before signing in.");
                            setIsRegister(false);
                            setLoading(false);
                            return;
                        }
                    }

                    toast.success("Teacher account created successfully!");
                    router.push("/teacher");
                    router.refresh();
                    return;
                }

                // Register student with email & password
                const { data, error } = await supabase.auth.signUp({
                    email,
                    password,
                    options: {
                        data: {
                            full_name: fullName,
                            role: "student",
                        },
                    },
                });

                if (error) throw error;

                // If session is not immediately returned, attempt sign in
                if (!data.session) {
                    const { error: signInError } = await supabase.auth.signInWithPassword({
                        email,
                        password,
                    });
                    if (signInError) {
                        toast.success("Account created! Please check your email to confirm your account before signing in.");
                        setIsRegister(false);
                        setLoading(false);
                        return;
                    }
                }

                toast.success("Account created successfully!");
                router.push("/dashboard");
                router.refresh();
            } else {
                // Login with email & password
                const { data, error } = await supabase.auth.signInWithPassword({
                    email,
                    password,
                });

                if (error) throw error;

                toast.success("Signed in successfully!");
                // Fetch role directly from profile to ensure accuracy
                const { data: profile } = await supabase
                    .from("profiles")
                    .select("role")
                    .eq("id", data.user.id)
                    .single();

                const userRole = profile?.role || data.user?.user_metadata?.role || "student";
                if (userRole === "teacher") {
                    router.push("/teacher");
                } else {
                    router.push("/dashboard");
                }
                router.refresh();
            }
        } catch (error: unknown) {
            const message = error instanceof Error ? error.message : null;
            console.error("Authentication error:", error);
            toast.error(message || (isRegister ? "Failed to register" : "Failed to sign in"));
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-background p-4">
            <div className="w-full max-w-md">
                <div className="mb-6">
                    <Link
                        href="/"
                        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
                    >
                        <ArrowLeft className="h-4 w-4" />
                        Back to Home
                    </Link>
                </div>

                <div className="text-center mb-8">
                    <div className="inline-flex items-center justify-center h-11 w-11 rounded-xl bg-primary text-primary-foreground mb-3">
                        <GraduationCap className="h-6 w-6" />
                    </div>
                    <h1 className="text-2xl font-bold tracking-tight text-foreground">
                        CareerPath
                    </h1>
                    <p className="text-sm text-muted-foreground mt-1">
                        Student Career Guidance &amp; Personal AI Brain
                    </p>
                </div>

                <Card className="p-6 sm:p-8 border-border bg-card shadow-sm">
                    <div className="mb-6 text-center">
                        <h2 className="text-lg font-semibold text-foreground">
                            {isRegister ? "Create an Account" : "Welcome Back"}
                        </h2>
                        <p className="text-sm text-muted-foreground mt-1">
                            {isRegister
                                ? "Sign up with your email to get started"
                                : "Sign in with your email and password"}
                        </p>
                    </div>

                    <div className="flex bg-muted p-1 rounded-lg mb-6">
                        <button
                            type="button"
                            onClick={() => setRole("student")}
                            className={`flex-1 text-sm font-medium py-2 rounded-md transition-colors ${
                                role === "student"
                                    ? "bg-card shadow-xs text-foreground"
                                    : "text-muted-foreground hover:text-foreground"
                            }`}
                        >
                            Student
                        </button>
                        <button
                            type="button"
                            onClick={() => setRole("teacher")}
                            className={`flex-1 text-sm font-medium py-2 rounded-md transition-colors ${
                                role === "teacher"
                                    ? "bg-card shadow-xs text-foreground"
                                    : "text-muted-foreground hover:text-foreground"
                            }`}
                        >
                            Teacher
                        </button>
                    </div>

                    <form onSubmit={handleEmailAuth} className="space-y-4">
                        {isRegister && (
                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <Label htmlFor="fullName">Full Name</Label>
                                    <Input
                                        id="fullName"
                                        placeholder="Aarav Sharma"
                                        value={fullName}
                                        onChange={(e) => setFullName(e.target.value)}
                                        required={isRegister}
                                    />
                                </div>

                                {role === "teacher" && (
                                    <div className="space-y-2">
                                        <Label htmlFor="accessCode">Teacher Access Code</Label>
                                        <Input
                                            id="accessCode"
                                            type="password"
                                            placeholder="Enter access code"
                                            value={accessCode}
                                            onChange={(e) => setAccessCode(e.target.value)}
                                            required={isRegister && role === "teacher"}
                                        />
                                        <p className="text-xs text-muted-foreground">
                                            Required for teacher accounts.
                                        </p>
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="space-y-2">
                            <Label htmlFor="email">Email</Label>
                            <Input
                                id="email"
                                type="email"
                                placeholder="you@example.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                                autoComplete="email"
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="password">Password</Label>
                            <Input
                                id="password"
                                type="password"
                                placeholder="••••••••"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                                minLength={6}
                                autoComplete={isRegister ? "new-password" : "current-password"}
                            />
                        </div>

                        <Button
                            type="submit"
                            disabled={loading}
                            className="w-full"
                        >
                            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {isRegister ? "Create Account" : "Sign In"}
                        </Button>
                    </form>

                    <div className="mt-6 text-center text-sm">
                        <span className="text-muted-foreground">
                            {isRegister ? "Already have an account?" : "Don't have an account?"}
                        </span>{" "}
                        <button
                            type="button"
                            onClick={() => setIsRegister(!isRegister)}
                            className="font-medium text-primary hover:underline"
                        >
                            {isRegister ? "Sign In" : "Sign Up"}
                        </button>
                    </div>
                </Card>
            </div>
        </div>
    );
}
