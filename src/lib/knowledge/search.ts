/**
 * Shared Server-Side Knowledge Retrieval — Personal AI Brain
 * ===========================================================
 * Pure Node.js keyword & term-scored search across `knowledge/**\/*.md`.
 * Shared by `/api/knowledge/search` and `/api/chat` with no internal HTTP calls
 * and no Python/vector DB dependency (Vercel-compatible).
 */

import path from "path";
import fs from "fs/promises";

export const DEFAULT_KNOWLEDGE_BASE_PATH = path.resolve(process.cwd(), "knowledge");
export const VALID_CATEGORIES = [
    "profile",
    "learning",
    "technical",
    "projects",
    "experiments",
    "decisions",
] as const;

export type KnowledgeCategory = (typeof VALID_CATEGORIES)[number];

export interface KnowledgeSearchResult {
    file: string;
    category: KnowledgeCategory;
    path: string;
    title: string;
    excerpt: string;
    occurrences: number;
    score: number;
    matchedTerms: string[];
}

export interface SearchKnowledgeOptions {
    category?: KnowledgeCategory;
    limit?: number;
    basePath?: string;
}

export interface ChatRetrievalOptions {
    maxResults?: number;
    maxExcerptChars?: number;
    maxTotalChars?: number;
    basePath?: string;
}

const STOP_WORDS = new Set([
    "a", "an", "and", "are", "as", "at", "be", "been", "being", "but", "by",
    "can", "could", "did", "do", "does", "doing", "done", "for", "from", "get",
    "got", "had", "has", "have", "having", "he", "her", "here", "hers", "him",
    "his", "how", "i", "if", "in", "into", "is", "it", "its", "just", "know",
    "like", "me", "more", "most", "my", "need", "no", "not", "now", "of", "on",
    "or", "our", "out", "please", "she", "should", "so", "some", "tell", "than",
    "that", "the", "their", "them", "then", "there", "these", "they", "this",
    "those", "to", "up", "us", "use", "using", "want", "was", "we", "were",
    "what", "when", "where", "which", "who", "why", "will", "with", "would",
    "you", "your", "explain", "describe", "give", "hello", "hi", "hey", "thanks",
]);

/**
 * Resolve a relative path safely within the knowledge base directory.
 * Returns null if the path attempts traversal or escapes the root.
 */
export function safeKnowledgePath(
    relative: string,
    basePath: string = DEFAULT_KNOWLEDGE_BASE_PATH
): string | null {
    if (relative.includes("..") || relative.startsWith("/") || relative.includes("\\")) {
        return null;
    }
    const resolvedBase = path.resolve(basePath);
    const resolved = path.resolve(resolvedBase, relative);
    if (!resolved.startsWith(resolvedBase + path.sep) && resolved !== resolvedBase) {
        return null;
    }
    return resolved;
}

function escapeRegex(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function extractTitle(content: string, fallbackFile: string): string {
    const firstHeading = content.match(/^#\s+(.+)$/m);
    if (firstHeading?.[1]) {
        return firstHeading[1].trim();
    }
    return fallbackFile.replace(/\.md$/i, "");
}

function extractQueryTerms(query: string): string[] {
    const rawTokens = query
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

    return Array.from(new Set(rawTokens)).slice(0, 12);
}

function countWholeWordMatches(contentLower: string, term: string): number {
    const pattern = new RegExp(`(?<![a-z0-9])${escapeRegex(term)}(?![a-z0-9])`, "g");
    return (contentLower.match(pattern) ?? []).length;
}

function findFirstWholeWordIndex(contentLower: string, term: string): number {
    const pattern = new RegExp(`(?<![a-z0-9])${escapeRegex(term)}(?![a-z0-9])`);
    const match = pattern.exec(contentLower);
    return match ? match.index : -1;
}

function buildExcerpt(content: string, anchorIdx: number, maxChars: number): string {
    if (content.length <= maxChars) return content.trim();
    const safeAnchor = anchorIdx >= 0 ? anchorIdx : 0;
    const before = Math.floor(maxChars * 0.25);
    const start = Math.max(0, safeAnchor - before);
    const end = Math.min(content.length, start + maxChars);
    let excerpt = content.slice(start, end).trim();
    if (start > 0) excerpt = "…" + excerpt;
    if (end < content.length) excerpt = excerpt + "…";
    return excerpt;
}

/**
 * Exact-substring keyword search used by `/api/knowledge/search`.
 */
export async function searchKnowledge(
    query: string,
    options: SearchKnowledgeOptions = {}
): Promise<KnowledgeSearchResult[]> {
    const { category, limit = 10, basePath = DEFAULT_KNOWLEDGE_BASE_PATH } = options;
    const queryLower = query.toLowerCase();
    const results: KnowledgeSearchResult[] = [];

    const categoriesToSearch: KnowledgeCategory[] = category
        ? [category]
        : [...VALID_CATEGORIES];

    for (const cat of categoriesToSearch) {
        const catPath = safeKnowledgePath(cat, basePath);
        if (!catPath) continue;

        let entries: string[] = [];
        try {
            entries = await fs.readdir(catPath);
        } catch {
            continue;
        }

        for (const entry of entries) {
            if (!entry.endsWith(".md")) continue;

            const filePath = safeKnowledgePath(`${cat}/${entry}`, basePath);
            if (!filePath) continue;

            let content: string;
            try {
                content = await fs.readFile(filePath, "utf-8");
            } catch {
                continue;
            }

            const contentLower = content.toLowerCase();
            if (!contentLower.includes(queryLower)) continue;

            const occurrences = (
                contentLower.match(new RegExp(escapeRegex(queryLower), "g")) ?? []
            ).length;
            const idx = contentLower.indexOf(queryLower);

            results.push({
                file: entry,
                category: cat,
                path: `${cat}/${entry}`,
                title: extractTitle(content, entry),
                excerpt: buildExcerpt(content, idx, 600),
                occurrences,
                score: occurrences,
                matchedTerms: [queryLower],
            });
        }
    }

    results.sort((a, b) => b.occurrences - a.occurrences);
    return results.slice(0, limit);
}

/**
 * Relevance-thresholded knowledge retrieval for natural-language chat questions.
 * - Filters out stop words and greetings.
 * - Requires exact phrase match OR >= 2 distinct keyword matches (when >= 2 terms exist)
 *   OR >= 2 occurrences / title match for single-term queries.
 * - Enforces maxResults, maxExcerptChars, and maxTotalChars to prevent prompt bloat.
 */
export async function retrieveKnowledgeForChat(
    question: string,
    options: ChatRetrievalOptions = {}
): Promise<KnowledgeSearchResult[]> {
    const {
        maxResults = 3,
        maxExcerptChars = 500,
        maxTotalChars = 1600,
        basePath = DEFAULT_KNOWLEDGE_BASE_PATH,
    } = options;

    const trimmed = question.trim();
    if (trimmed.length < 2) return [];

    const terms = extractQueryTerms(trimmed);
    if (terms.length === 0) return [];

    const phraseLower = trimmed.toLowerCase();
    const candidates: KnowledgeSearchResult[] = [];

    for (const cat of VALID_CATEGORIES) {
        const catPath = safeKnowledgePath(cat, basePath);
        if (!catPath) continue;

        let entries: string[] = [];
        try {
            entries = await fs.readdir(catPath);
        } catch {
            continue;
        }

        for (const entry of entries) {
            if (!entry.endsWith(".md")) continue;

            const filePath = safeKnowledgePath(`${cat}/${entry}`, basePath);
            if (!filePath) continue;

            let content: string;
            try {
                content = await fs.readFile(filePath, "utf-8");
            } catch {
                continue;
            }

            const contentLower = content.toLowerCase();
            const title = extractTitle(content, entry);
            const titleLower = title.toLowerCase();

            const hasPhrase = phraseLower.length >= 4 && contentLower.includes(phraseLower);
            const matchedTerms: string[] = [];
            let totalOccurrences = 0;
            let titleBoost = 0;
            let bestAnchor = -1;

            for (const term of terms) {
                const count = countWholeWordMatches(contentLower, term);
                if (count > 0) {
                    matchedTerms.push(term);
                    totalOccurrences += count;
                    if (titleLower.includes(term)) {
                        titleBoost += 4;
                    }
                    if (bestAnchor === -1) {
                        bestAnchor = findFirstWholeWordIndex(contentLower, term);
                    }
                }
            }

            if (matchedTerms.length === 0 && !hasPhrase) continue;

            // Relevance gate to avoid injecting tangential noise into the prompt
            const meetsThreshold =
                hasPhrase ||
                (terms.length === 1 && (totalOccurrences >= 2 || titleBoost > 0)) ||
                (terms.length >= 2 && matchedTerms.length >= 2);

            if (!meetsThreshold) continue;

            const score =
                (hasPhrase ? 15 : 0) +
                matchedTerms.length * 5 +
                titleBoost +
                Math.min(totalOccurrences, 10);

            if (hasPhrase) {
                bestAnchor = contentLower.indexOf(phraseLower);
            }

            candidates.push({
                file: entry,
                category: cat,
                path: `${cat}/${entry}`,
                title,
                excerpt: buildExcerpt(content, bestAnchor, maxExcerptChars),
                occurrences: totalOccurrences,
                score,
                matchedTerms,
            });
        }
    }

    candidates.sort((a, b) => b.score - a.score || b.occurrences - a.occurrences);

    const selected: KnowledgeSearchResult[] = [];
    let totalChars = 0;
    for (const item of candidates) {
        if (selected.length >= maxResults) break;
        if (totalChars + item.excerpt.length > maxTotalChars && selected.length > 0) {
            break;
        }
        selected.push(item);
        totalChars += item.excerpt.length;
    }

    return selected;
}
