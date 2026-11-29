import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockGetUser = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    auth: {
      getUser: mockGetUser,
    },
  })),
}));

import { GET as listGet } from "@/app/api/knowledge/list/route";
import { GET as fileGet } from "@/app/api/knowledge/file/route";
import { GET as searchGet } from "@/app/api/knowledge/search/route";

describe("Knowledge API Routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("Authentication", () => {
    it("returns 401 when unauthenticated on /api/knowledge/list", async () => {
      mockGetUser.mockResolvedValue({ data: { user: null } });
      const req = new NextRequest("http://localhost:3000/api/knowledge/list");
      const res = await listGet(req);
      expect(res.status).toBe(401);
    });

    it("returns 401 when unauthenticated on /api/knowledge/file", async () => {
      mockGetUser.mockResolvedValue({ data: { user: null } });
      const req = new NextRequest("http://localhost:3000/api/knowledge/file?path=profile/profile.md");
      const res = await fileGet(req);
      expect(res.status).toBe(401);
    });

    it("returns 401 when unauthenticated on /api/knowledge/search", async () => {
      mockGetUser.mockResolvedValue({ data: { user: null } });
      const req = new NextRequest("http://localhost:3000/api/knowledge/search?q=Python");
      const res = await searchGet(req);
      expect(res.status).toBe(401);
    });
  });

  describe("GET /api/knowledge/list", () => {
    beforeEach(() => {
      mockGetUser.mockResolvedValue({ data: { user: { id: "user-1" } } });
    });

    it("lists knowledge files across all categories", async () => {
      const req = new NextRequest("http://localhost:3000/api/knowledge/list");
      const res = await listGet(req);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.total).toBeGreaterThan(0);
      expect(Array.isArray(data.files)).toBe(true);
      expect(data.files.some((f: { path: string }) => f.path === "profile/profile.md")).toBe(true);
    });

    it("filters by valid category", async () => {
      const req = new NextRequest("http://localhost:3000/api/knowledge/list?category=profile");
      const res = await listGet(req);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.files.every((f: { category: string }) => f.category === "profile")).toBe(true);
    });

    it("rejects invalid category with 400", async () => {
      const req = new NextRequest("http://localhost:3000/api/knowledge/list?category=secrets");
      const res = await listGet(req);
      expect(res.status).toBe(400);
    });
  });

  describe("GET /api/knowledge/file (Path Traversal & Validation)", () => {
    beforeEach(() => {
      mockGetUser.mockResolvedValue({ data: { user: { id: "user-1" } } });
    });

    it("blocks path traversal attempts", async () => {
      const maliciousPaths = [
        "../package.json",
        "profile/../../.env.local",
        "technical/../profile/profile.md",
        "/etc/passwd",
        "profile/profile.txt",
        "unknown/secret.md",
      ];

      for (const p of maliciousPaths) {
        const req = new NextRequest(`http://localhost:3000/api/knowledge/file?path=${encodeURIComponent(p)}`);
        const res = await fileGet(req);
        expect(res.status).toBe(400);
      }
    });

    it("reads a valid knowledge markdown file", async () => {
      const req = new NextRequest("http://localhost:3000/api/knowledge/file?path=profile/profile.md");
      const res = await fileGet(req);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.path).toBe("profile/profile.md");
      expect(typeof data.content).toBe("string");
      expect(data.content.length).toBeGreaterThan(0);
    });

    it("returns 404 for nonexistent file in valid category", async () => {
      const req = new NextRequest("http://localhost:3000/api/knowledge/file?path=technical/nonexistent-file.md");
      const res = await fileGet(req);
      expect(res.status).toBe(404);
    });
  });

  describe("GET /api/knowledge/search", () => {
    beforeEach(() => {
      mockGetUser.mockResolvedValue({ data: { user: { id: "user-1" } } });
    });

    it("rejects queries shorter than 2 characters", async () => {
      const req = new NextRequest("http://localhost:3000/api/knowledge/search?q=a");
      const res = await searchGet(req);
      expect(res.status).toBe(400);
    });

    it("returns matching knowledge files for valid query", async () => {
      const req = new NextRequest("http://localhost:3000/api/knowledge/search?q=Python");
      const res = await searchGet(req);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.count).toBeGreaterThan(0);
      expect(Array.isArray(data.results)).toBe(true);
    });
  });
});
