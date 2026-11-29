"use client";

/**
 * Personal AI Brain — Knowledge Base Page
 * /brain
 * 
 * Displays and searches the personal knowledge base.
 * Design: minimal dark tech palette matching the brand spec.
 */

import { useState, useCallback } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Search, FileText, ChevronRight, Loader2, BookOpen, Brain, Cpu, FolderOpen, FlaskConical, GitBranch, Copy, Check, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface KnowledgeFile {
  file: string;
  category: string;
  path: string;
  sizeChars: number;
  lastModified: string;
}

interface SearchResult {
  file: string;
  category: string;
  path: string;
  excerpt: string;
  occurrences: number;
}

interface FileContent {
  path: string;
  content: string;
  sizeChars: number;
  lastModified: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Category Config
// ─────────────────────────────────────────────────────────────────────────────

const CATEGORIES = [
  { id: "profile", label: "Profile", icon: Brain, description: "Personal profile, skills, preferences" },
  { id: "learning", label: "Learning", icon: BookOpen, description: "Study history, lessons, assessments" },
  { id: "technical", label: "Technical", icon: Cpu, description: "AI, ML, RAG, agents, embeddings" },
  { id: "projects", label: "Projects", icon: FolderOpen, description: "TONY, future projects" },
  { id: "experiments", label: "Experiments", icon: FlaskConical, description: "Experiment logs" },
  { id: "decisions", label: "Decisions", icon: GitBranch, description: "Architecture decisions (ADRs)" },
] as const;

type CategoryId = (typeof CATEGORIES)[number]["id"];

// ─────────────────────────────────────────────────────────────────────────────
// Hook: knowledge API calls
// ─────────────────────────────────────────────────────────────────────────────

function useKnowledge() {
  const [files, setFiles] = useState<KnowledgeFile[]>([]);
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [selectedFile, setSelectedFile] = useState<FileContent | null>(null);
  const [loading, setLoading] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadFiles = useCallback(async (category?: CategoryId) => {
    setLoading(true);
    setError(null);
    try {
      const url = category
        ? `/api/knowledge/list?category=${category}`
        : "/api/knowledge/list";
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Failed to load files: ${res.status}`);
      const data: { files: KnowledgeFile[] } = await res.json();
      setFiles(data.files ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load files");
    } finally {
      setLoading(false);
    }
  }, []);

  const search = useCallback(async (query: string, category?: CategoryId) => {
    if (query.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    setSearchLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ q: query });
      if (category) params.set("category", category);
      const res = await fetch(`/api/knowledge/search?${params}`);
      if (!res.ok) throw new Error(`Search failed: ${res.status}`);
      const data: { results: SearchResult[] } = await res.json();
      setSearchResults(data.results ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed");
    } finally {
      setSearchLoading(false);
    }
  }, []);

  const openFile = useCallback(async (filePath: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/knowledge/file?path=${encodeURIComponent(filePath)}`);
      if (!res.ok) throw new Error(`Failed to open file: ${res.status}`);
      const data: FileContent = await res.json();
      setSelectedFile(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to open file");
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    files, searchResults, selectedFile, loading, searchLoading, error,
    loadFiles, search, openFile,
    clearFile: () => setSelectedFile(null),
    clearSearch: () => setSearchResults([]),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────────────────────

function CategoryPill({
  category,
  active,
  onClick,
}: {
  category: (typeof CATEGORIES)[number];
  active: boolean;
  onClick: () => void;
}) {
  const Icon = category.icon;
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all border ${
        active
          ? "bg-[#6488F5]/15 border-[#6488F5]/40 text-[#6488F5]"
          : "bg-[#20252D] border-[#20252D] text-[#A0A8B4] hover:border-[#6488F5]/30 hover:text-[#F1F3F5]"
      }`}
    >
      <Icon className="h-3.5 w-3.5" />
      {category.label}
    </button>
  );
}

function FileRow({
  file,
  onClick,
}: {
  file: KnowledgeFile;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="w-full text-left flex items-center gap-3 px-4 py-3 rounded-lg bg-[#20252D] hover:bg-[#20252D]/80 border border-[#20252D] hover:border-[#6488F5]/30 transition-all group"
    >
      <FileText className="h-4 w-4 text-[#6488F5] shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium text-[#F1F3F5] group-hover:text-white truncate">
          {file.file.replace(".md", "")}
        </div>
        <div className="text-xs text-[#A0A8B4] mt-0.5">
          {file.category} · {(file.sizeChars / 1000).toFixed(1)}k chars
        </div>
      </div>
      <ChevronRight className="h-4 w-4 text-[#A0A8B4] group-hover:text-[#6488F5] transition-colors shrink-0" />
    </button>
  );
}

function SearchResultCard({
  result,
  onClick,
}: {
  result: SearchResult;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="w-full text-left p-4 rounded-lg bg-[#20252D] hover:bg-[#20252D]/80 border border-[#20252D] hover:border-[#6488F5]/30 transition-all"
    >
      <div className="flex items-center gap-2 mb-2">
        <FileText className="h-4 w-4 text-[#6488F5] shrink-0" />
        <span className="text-sm font-medium text-[#F1F3F5]">
          {result.path}
        </span>
        <span className="ml-auto text-xs text-[#A0A8B4] bg-[#181C22] px-2 py-0.5 rounded">
          {result.occurrences} match{result.occurrences !== 1 ? "es" : ""}
        </span>
      </div>
      <p className="text-xs text-[#A0A8B4] leading-relaxed line-clamp-3 text-left">
        {result.excerpt}
      </p>
    </button>
  );
}

function MarkdownViewer({ content }: { content: string }) {
  return (
    <div className="text-sm text-[#F1F3F5] leading-relaxed space-y-3">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 className="text-xl font-bold text-[#F1F3F5] border-b border-[#20252D] pb-2 mt-2 mb-3">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="text-base font-semibold text-[#F1F3F5] mt-5 mb-2">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="text-sm font-semibold text-[#6488F5] mt-4 mb-1.5">
              {children}
            </h3>
          ),
          p: ({ children }) => (
            <p className="text-sm text-[#A0A8B4] leading-relaxed my-2">{children}</p>
          ),
          ul: ({ children }) => (
            <ul className="list-disc list-inside space-y-1 text-sm text-[#A0A8B4] my-2 pl-2">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal list-inside space-y-1 text-sm text-[#A0A8B4] my-2 pl-2">
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="text-[#A0A8B4]">{children}</li>,
          strong: ({ children }) => (
            <strong className="font-semibold text-[#F1F3F5]">{children}</strong>
          ),
          code: ({ className, children }) => {
            const isBlock = Boolean(className);
            if (isBlock) {
              return (
                <code className="block bg-[#101216] border border-[#20252D] rounded-lg p-3 font-mono text-xs text-[#F1F3F5] overflow-x-auto my-2">
                  {children}
                </code>
              );
            }
            return (
              <code className="bg-[#20252D] text-[#6488F5] px-1.5 py-0.5 rounded font-mono text-xs">
                {children}
              </code>
            );
          },
          pre: ({ children }) => <pre className="my-2 overflow-x-auto">{children}</pre>,
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-[#6488F5] pl-3 italic text-[#A0A8B4] my-2">
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto my-3">
              <table className="w-full text-xs border-collapse border border-[#20252D]">
                {children}
              </table>
            </div>
          ),
          th: ({ children }) => (
            <th className="bg-[#20252D] text-[#F1F3F5] font-medium text-left px-3 py-2 border border-[#20252D]">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="text-[#A0A8B4] px-3 py-2 border border-[#20252D]">
              {children}
            </td>
          ),
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#6488F5] hover:underline"
            >
              {children}
            </a>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Page Component
// ─────────────────────────────────────────────────────────────────────────────

export default function BrainPage() {
  const {
    files, searchResults, selectedFile, loading, searchLoading, error,
    loadFiles, search, openFile, clearFile, clearSearch,
  } = useKnowledge();

  const [activeCategory, setActiveCategory] = useState<CategoryId | undefined>(undefined);
  const [searchQuery, setSearchQuery] = useState("");
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isSearchMode, setIsSearchMode] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  }, []);

  const handleCategoryClick = useCallback(
    (catId: CategoryId | undefined) => {
      setActiveCategory(catId);
      setIsSearchMode(false);
      clearSearch();
      clearFile();
      loadFiles(catId);
      setHasLoaded(true);
    },
    [loadFiles, clearSearch, clearFile]
  );

  const handleSearch = useCallback(
    async (q: string) => {
      setSearchQuery(q);
      if (q.trim().length < 2) {
        setIsSearchMode(false);
        clearSearch();
        return;
      }
      setIsSearchMode(true);
      clearFile();
      await search(q, activeCategory);
    },
    [search, activeCategory, clearSearch, clearFile]
  );

  return (
    <div className="min-h-screen bg-[#101216] text-[#F1F3F5]">
      {/* Header */}
      <div className="border-b border-[#20252D] bg-[#101216]/95 backdrop-blur-sm sticky top-0 z-10">
        <div className="container max-w-6xl mx-auto px-4 py-4 flex items-center gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#6488F5]/15 border border-[#6488F5]/30 flex items-center justify-center">
              <Brain className="h-4 w-4 text-[#6488F5]" />
            </div>
            <div>
              <h1 className="text-sm font-semibold text-[#F1F3F5]">Personal AI Brain</h1>
              <p className="text-xs text-[#A0A8B4]">Knowledge Base</p>
            </div>
          </div>

          {/* Search bar */}
          <div className="relative flex-1 max-w-md ml-auto">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#A0A8B4]" />
            {searchLoading && (
              <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6488F5] animate-spin" />
            )}
            <Input
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder="Search knowledge base…"
              className="pl-9 bg-[#20252D] border-[#20252D] text-[#F1F3F5] placeholder:text-[#A0A8B4] focus-visible:ring-[#6488F5]/40 focus-visible:border-[#6488F5]/40 h-9 text-sm"
            />
          </div>
        </div>
      </div>

      <div className="container max-w-6xl mx-auto px-4 py-6">
        {/* Category filter pills */}
        <div className="flex flex-wrap gap-2 mb-6">
          <button
            onClick={() => handleCategoryClick(undefined)}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all border ${
              !activeCategory
                ? "bg-[#6488F5]/15 border-[#6488F5]/40 text-[#6488F5]"
                : "bg-[#20252D] border-[#20252D] text-[#A0A8B4] hover:border-[#6488F5]/30 hover:text-[#F1F3F5]"
            }`}
          >
            All
          </button>
          {CATEGORIES.map((cat) => (
            <CategoryPill
              key={cat.id}
              category={cat}
              active={activeCategory === cat.id}
              onClick={() => handleCategoryClick(cat.id)}
            />
          ))}
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-[#E36C6C]/10 border border-[#E36C6C]/30 text-[#E36C6C] text-sm">
            {error}
          </div>
        )}

        {/* Two-panel layout */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          {/* Left panel: file list / search results */}
          <div className="lg:col-span-2 space-y-2">
            {!hasLoaded && !isSearchMode && (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <Brain className="h-12 w-12 text-[#6488F5]/30 mb-4" />
                <p className="text-[#A0A8B4] text-sm">
                  Select a category or search to explore your knowledge base
                </p>
                <div className="flex gap-2 mt-4 flex-wrap justify-center">
                  {CATEGORIES.slice(0, 3).map((cat) => (
                    <Button
                      key={cat.id}
                      variant="outline"
                      size="sm"
                      onClick={() => handleCategoryClick(cat.id)}
                      className="text-xs border-[#20252D] bg-[#20252D] text-[#A0A8B4] hover:text-[#F1F3F5] hover:border-[#6488F5]/30"
                    >
                      {cat.label}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {loading && (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-[#6488F5]" />
              </div>
            )}

            {/* Search results */}
            {isSearchMode && !searchLoading && (
              <>
                <p className="text-xs text-[#A0A8B4] mb-2">
                  {searchResults.length} result{searchResults.length !== 1 ? "s" : ""} for "{searchQuery}"
                </p>
                {searchResults.length === 0 && (
                  <p className="text-sm text-[#A0A8B4] text-center py-8">No results found</p>
                )}
                {searchResults.map((result) => (
                  <SearchResultCard
                    key={result.path}
                    result={result}
                    onClick={() => openFile(result.path)}
                  />
                ))}
              </>
            )}

            {/* File list */}
            {!isSearchMode && hasLoaded && !loading && (
              <>
                {files.length === 0 && (
                  <p className="text-sm text-[#A0A8B4] text-center py-8">No files found</p>
                )}
                {files.map((file) => (
                  <FileRow
                    key={file.path}
                    file={file}
                    onClick={() => openFile(file.path)}
                  />
                ))}
              </>
            )}
          </div>

          {/* Right panel: file content */}
          <div className="lg:col-span-3">
            {!selectedFile && (
              <Card className="h-full min-h-[400px] flex items-center justify-center bg-[#181C22] border-[#20252D]">
                <div className="text-center">
                  <FileText className="h-10 w-10 text-[#A0A8B4]/30 mx-auto mb-3" />
                  <p className="text-sm text-[#A0A8B4]">Select a file to read it</p>
                </div>
              </Card>
            )}

            {selectedFile && (
              <Card className="bg-[#181C22] border-[#20252D] overflow-hidden">
                {/* File header */}
                <div className="flex items-center gap-3 px-4 py-3 border-b border-[#20252D]">
                  <FileText className="h-4 w-4 text-[#6488F5] shrink-0" />
                  <span className="text-sm font-mono text-[#A0A8B4] flex-1 truncate">
                    {selectedFile.path}
                  </span>
                  <span className="text-xs text-[#A0A8B4]">
                    {(selectedFile.sizeChars / 1000).toFixed(1)}k chars
                  </span>
                  <button
                    onClick={() => handleCopy(selectedFile.content)}
                    title="Copy Markdown"
                    className="text-xs text-[#A0A8B4] hover:text-[#F1F3F5] transition-colors flex items-center gap-1"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-[#43B581]" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    onClick={() => openFile(selectedFile.path)}
                    title="Refresh file"
                    className="text-xs text-[#A0A8B4] hover:text-[#F1F3F5] transition-colors"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={clearFile}
                    className="text-xs text-[#A0A8B4] hover:text-[#F1F3F5] transition-colors ml-1"
                  >
                    ✕
                  </button>
                </div>

                {/* File content */}
                <div className="p-4 max-h-[70vh] overflow-auto">
                  <MarkdownViewer content={selectedFile.content} />
                </div>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
