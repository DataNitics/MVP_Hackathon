// Chat API Route - Personalized AI responses with user context from database

import { NextRequest, NextResponse } from "next/server";
import { groq, AI_MODEL } from "@/lib/groq/client";
import { ChatMessageSchema } from "@/types/api";
import { createClient } from "@/lib/supabase/server";
import { acquireAiSlot, rateLimit, LIMITS } from "@/lib/ai/limits";
import { requestIdentifier, clientIp } from "@/lib/ai/identify";
import { newRequestId, logError } from "@/lib/obs/request-id";
import { retrieveKnowledgeForChat } from "@/lib/knowledge/search";
import { buildChatSystemPrompt, type UserContext } from "@/lib/knowledge/chat-context";

export const runtime = "nodejs";
export const maxDuration = 60;

async function getUserContext(userId: string): Promise<UserContext> {
    const supabase = await createClient();
    const context: UserContext = {};

    try {
        // Get user profile
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { data: profile } = await (supabase as any)
            .from("profiles")
            .select("full_name, education_level, location")
            .eq("id", userId)
            .single();

        if (profile) {
            context.name = profile.full_name;
            context.education = profile.education_level;
            context.location = profile.location;
        }

        // Get selected career
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { data: careerData } = await (supabase as any)
            .from("career_selections")
            .select("career_name")
            .eq("user_id", userId)
            .order("selected_at", { ascending: false })
            .limit(1)
            .single();

        if (careerData) {
            context.career = careerData.career_name;
        }

        // Get latest skill gap analysis
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { data: skillsData } = await (supabase as any)
            .from("skills_gap_analysis")
            .select("readiness_score, strengths, weaknesses")
            .eq("user_id", userId)
            .order("created_at", { ascending: false })
            .limit(1)
            .single();

        if (skillsData) {
            context.readinessScore = skillsData.readiness_score;
            context.strengths = skillsData.strengths;
            context.weaknesses = skillsData.weaknesses;
        }

        // Get latest assessment score
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { data: assessmentData } = await (supabase as any)
            .from("user_assessments")
            .select("total_score")
            .eq("user_id", userId)
            .order("created_at", { ascending: false })
            .limit(1)
            .single();

        if (assessmentData) {
            context.recentAssessmentScore = assessmentData.total_score;
        }

        // Get solved challenges count
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { count: solvedCount } = await (supabase as any)
            .from("coding_submissions")
            .select("*", { count: "exact", head: true })
            .eq("user_id", userId)
            .eq("status", "passed");

        context.challengesSolved = solvedCount || 0;

        // Get streak
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { data: activityData } = await (supabase as any)
            .from("user_activity")
            .select("streak_count")
            .eq("user_id", userId)
            .order("activity_date", { ascending: false })
            .limit(1)
            .single();

        if (activityData) {
            context.streakDays = activityData.streak_count;
        }

    } catch (error) {
        console.error("Error fetching user context:", error);
    }

    return context;
}

export async function POST(request: NextRequest) {
    const requestId = newRequestId();
    try {
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
            return new Response(
                JSON.stringify({ error: "Unauthorized" }),
                { status: 401, headers: { "Content-Type": "application/json" } }
            );
        }

        // Rate limit + AI concurrency cap (protects the shared GPU server)
        const identifier = await requestIdentifier(request).catch(() => `ip:${clientIp(request)}`);
        const rl = rateLimit(identifier, LIMITS.AI_PER_MINUTE);
        if (!rl.allowed) {
            return new Response(
                JSON.stringify({ error: "Too many messages - please wait a moment and try again." }),
                { status: 429, headers: { "Content-Type": "application/json", "Retry-After": String(rl.retryAfterSec ?? 30) } }
            );
        }
        const slot = acquireAiSlot();
        if (!slot.acquired) {
            return new Response(
                JSON.stringify({ error: "The AI tutor is busy right now - please retry in a few seconds." }),
                { status: 503, headers: { "Content-Type": "application/json", "Retry-After": "10" } }
            );
        }

        if (!process.env.GROQ_API_KEY) {
            slot.release();
            logError(requestId, "chat.no_api_key", new Error("GROQ_API_KEY missing"));
            return new Response(
                JSON.stringify({ error: "GROQ_API_KEY not configured" }),
                { status: 500, headers: { "Content-Type": "application/json" } }
            );
        }

        // Get user context from database
        const userContext: UserContext = await getUserContext(user.id);
        userContext.email = user.email;

        const body = await request.json();

        const parseResult = ChatMessageSchema.safeParse(body);
        if (!parseResult.success) {
            return new Response(
                JSON.stringify({ error: "Invalid request", details: parseResult.error }),
                { status: 400, headers: { "Content-Type": "application/json" } }
            );
        }

        const { message } = parseResult.data;
        const history = body.history || [];
        const sessionId = body.sessionId;

        // Retrieve relevant shared knowledge passages using ONLY the student's
        // question (never student DB fields). Degrades gracefully on failure.
        let knowledgePassages: Awaited<ReturnType<typeof retrieveKnowledgeForChat>> = [];
        try {
            knowledgePassages = await retrieveKnowledgeForChat(message, {
                maxResults: 3,
                maxExcerptChars: 500,
                maxTotalChars: 1600,
            });
        } catch (retrievalError) {
            console.error("[chat] Knowledge retrieval failed:", retrievalError);
            knowledgePassages = [];
        }

        // Build personalized system prompt with retrieved knowledge (if any)
        const systemPrompt = buildChatSystemPrompt(userContext, knowledgePassages);

        const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
            { role: "system", content: systemPrompt },
        ];

        for (const msg of history.slice(-10)) {
            if (msg.role === "user" || msg.role === "assistant") {
                messages.push({ role: msg.role, content: msg.content });
            }
        }

        messages.push({ role: "user", content: message });

        const stream = await groq.chat.completions.create({
            model: AI_MODEL,
            messages,
            stream: true,
            max_tokens: 4096,
            temperature: 0.7,
            top_p: 0.9,
        });

        let fullResponse = "";
        let savedSessionId: string | null = null;

        const encoder = new TextEncoder();
        const readableStream = new ReadableStream({
            async start(controller) {
                try {
                    for await (const chunk of stream) {
                        const content = chunk.choices[0]?.delta?.content || "";
                        if (content) {
                            fullResponse += content;
                            controller.enqueue(encoder.encode(content));
                        }
                    }
                    controller.close();
                    slot.release();

                    // Save chat history to database
                    if (user) {
                        try {
                            const updatedHistory = [
                                ...history,
                                { role: "user", content: message, timestamp: new Date().toISOString() },
                                { role: "assistant", content: fullResponse, timestamp: new Date().toISOString() },
                            ];

                            // Check if sessionId is a valid UUID (database ID)
                            const isValidUUID = sessionId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sessionId);

                            if (isValidUUID) {
                                // Update existing chat session
                                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                const { error } = await (supabase as any)
                                    .from("chat_history")
                                    .update({
                                        messages: updatedHistory,
                                        context: {
                                            messageCount: updatedHistory.length,
                                            userCareer: userContext.career,
                                            updatedAt: new Date().toISOString(),
                                        }
                                    })
                                    .eq("id", sessionId)
                                    .eq("user_id", user.id);

                                if (error) {
                                    console.error("Failed to update chat session:", error);
                                } else {
                                    console.log("Chat session updated:", sessionId);
                                    savedSessionId = sessionId;
                                }
                            } else {
                                // Create new chat session
                                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                const { data, error } = await (supabase as any)
                                    .from("chat_history")
                                    .insert({
                                        user_id: user.id,
                                        messages: updatedHistory,
                                        context: {
                                            startedAt: new Date().toISOString(),
                                            messageCount: updatedHistory.length,
                                            userCareer: userContext.career,
                                        },
                                    })
                                    .select("id")
                                    .single();

                                if (error) {
                                    console.error("Failed to create chat session:", error);
                                } else {
                                    console.log("New chat session created:", data?.id);
                                    savedSessionId = data?.id;
                                }
                            }
                        } catch (dbError) {
                            console.error("Database save error:", dbError);
                        }
                    }
                } catch (error) {
                    controller.error(error);
                    slot.release();
                }
            },
            cancel() {
                // client disconnected mid-stream - free the AI slot (idempotent)
                slot.release();
            },
        });

        return new Response(readableStream, {
            headers: {
                "Content-Type": "text/plain; charset=utf-8",
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
            },
        });
    } catch (error: unknown) {
        logError(requestId, "chat.api_error", error);
        return NextResponse.json({
            error: "Internal server error",
            message: error instanceof Error ? error.message : "Unknown error",
        }, { status: 500 });
    }
}

export async function GET() {
    try {
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { data: chatHistory, error } = await (supabase as any)
            .from("chat_history")
            .select("*")
            .eq("user_id", user.id)
            .order("created_at", { ascending: false })
            .limit(20);

        if (error) throw error;

        return NextResponse.json({
            success: true,
            sessions: chatHistory || [],
        });

    } catch (error) {
        console.error("Fetch chat history error:", error);
        return NextResponse.json(
            { error: "Failed to fetch chat history" },
            { status: 500 }
        );
    }
}
