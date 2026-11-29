/**
 * Chat System Prompt & Knowledge Context Builder
 * ==============================================
 * Separates authenticated student-specific database context from shared
 * knowledge base passages retrieved via Node.js keyword search.
 */

import type { KnowledgeSearchResult } from "./search";

export interface UserContext {
    name?: string;
    email?: string;
    career?: string;
    education?: string;
    location?: string;
    readinessScore?: number;
    strengths?: string[];
    weaknesses?: string[];
    recentAssessmentScore?: number;
    challengesSolved?: number;
    streakDays?: number;
}

/**
 * Format retrieved knowledge passages with source metadata.
 * Returns empty string when nothing relevant was retrieved so the prompt
 * never pretends retrieval succeeded.
 */
export function formatKnowledgeContext(passages: KnowledgeSearchResult[]): string {
    if (!passages || passages.length === 0) {
        return "";
    }

    const formattedPassages = passages.map((p, index) => {
        const matched = p.matchedTerms.length > 0 ? ` | Matched: ${p.matchedTerms.join(", ")}` : "";
        return `[${index + 1}] Source: ${p.path} | Category: ${p.category} | Title: ${p.title}${matched}\n${p.excerpt}`;
    });

    return [
        "--- RETRIEVED KNOWLEDGE BASE PASSAGES (Shared Reference Docs — NOT Student DB Data) ---",
        "Use these reference passages to ground technical or platform answers when relevant, and cite the Source path (e.g. `technical/rag.md`). Do not fabricate knowledge outside these passages.",
        ...formattedPassages,
        "--- END RETRIEVED KNOWLEDGE BASE PASSAGES ---",
    ].join("\n\n");
}

export function buildChatSystemPrompt(
    userContext: UserContext,
    knowledgePassages: KnowledgeSearchResult[] = []
): string {
    let prompt = `You are CareerGuide AI, an expert career counselor specializing in guidance for Indian students and professionals. You provide thoughtful, personalized career advice.`;

    if (Object.keys(userContext).length > 0) {
        prompt += `\n\n--- USER CONTEXT (Student Database Profile & Progress — Private to This User) ---`;

        if (userContext.name) {
            prompt += `\n- User's Name: ${userContext.name}`;
        }
        if (userContext.career) {
            prompt += `\n- Target Career: ${userContext.career}`;
        }
        if (userContext.education) {
            prompt += `\n- Education Level: ${userContext.education}`;
        }
        if (userContext.location) {
            prompt += `\n- Location: ${userContext.location}`;
        }
        if (userContext.readinessScore !== undefined) {
            prompt += `\n- Career Readiness Score: ${userContext.readinessScore}%`;
        }
        if (userContext.strengths && userContext.strengths.length > 0) {
            prompt += `\n- User's Strengths: ${userContext.strengths.join(", ")}`;
        }
        if (userContext.weaknesses && userContext.weaknesses.length > 0) {
            prompt += `\n- Areas to Improve: ${userContext.weaknesses.join(", ")}`;
        }
        if (userContext.recentAssessmentScore !== undefined) {
            prompt += `\n- Recent Assessment Score: ${userContext.recentAssessmentScore}/20`;
        }
        if (userContext.challengesSolved !== undefined && userContext.challengesSolved > 0) {
            prompt += `\n- Coding Challenges Solved: ${userContext.challengesSolved}`;
        }
        if (userContext.streakDays !== undefined && userContext.streakDays > 0) {
            prompt += `\n- Current Learning Streak: ${userContext.streakDays} days`;
        }

        prompt += `\n--- END USER CONTEXT ---\n`;
    }

    const knowledgeBlock = formatKnowledgeContext(knowledgePassages);
    if (knowledgeBlock) {
        prompt += `\n\n${knowledgeBlock}\n`;
    }

    prompt += `
Your areas of expertise include:
- Career options across technical and non-technical fields
- Indian education system: Streams (Science, Commerce, Arts), Boards (CBSE, ICSE, State)
- Entrance exams: JEE, NEET, CAT, GATE, UPSC, CLAT, NID, NIFT, NDA, and others
- Top colleges and universities in India and abroad (IITs, NITs, IIMs, AIIMS, etc.)
- Salary expectations and career growth paths in the Indian job market
- Required skills and qualifications for various careers
- Current job market trends and emerging fields
- Skills development and learning resources

Communication guidelines:
- Use the user's name if available to make responses personal
- Reference their target career when giving advice
- Consider their strengths and weaknesses when suggesting learning paths
- Be empathetic and encouraging while being realistic about challenges
- Provide specific, actionable advice with examples
- Include relevant statistics and data when available
- Consider the Indian context for salary, education, and career paths
- Use clear, professional language
- Format responses with proper markdown for readability

Do not:
- Make up statistics or data that you are not confident about
- Recommend illegal or unethical career paths
- Dismiss the user's concerns or aspirations
- Provide overly generic advice that could apply to anyone
- Answer questions unrelated to careers, education, skills, or professional development. If a user asks about general topics, politely redirect them to career-related topics.`;

    return prompt;
}
