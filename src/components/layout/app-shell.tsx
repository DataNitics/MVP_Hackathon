"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { useState, useEffect } from "react";
import {
  Home,
  LayoutDashboard,
  MessageSquare,
  Brain,
  Target,
  TrendingUp,
  Code2,
  FileQuestion,
  FileText,
  User,
  GraduationCap,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  Sun,
  Moon,
  LogOut,
  LogIn,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Overview",
    items: [
      { href: "/", label: "Home", icon: Home },
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    ],
  },
  {
    title: "AI & Knowledge",
    items: [
      { href: "/chat", label: "AI Chat", icon: MessageSquare },
      { href: "/brain", label: "AI Brain", icon: Brain },
    ],
  },
  {
    title: "Career & Skills",
    items: [
      { href: "/skills", label: "Skills Analysis", icon: Target },
      { href: "/trends", label: "Career Trends", icon: TrendingUp },
    ],
  },
  {
    title: "Practice & Prep",
    items: [
      { href: "/challenges", label: "Challenges", icon: Code2 },
      { href: "/test", label: "Test", icon: FileQuestion },
      { href: "/resume", label: "Resume", icon: FileText },
    ],
  },
  {
    title: "Account",
    items: [{ href: "/profile", label: "Profile", icon: User }],
  },
];

const PAGE_TITLES: Record<string, { title: string; subtitle: string }> = {
  "/": { title: "Home", subtitle: "CareerPath & Personal AI Brain" },
  "/dashboard": { title: "Dashboard", subtitle: "Your career progress overview" },
  "/chat": { title: "AI Career Chat", subtitle: "Personalized career counseling" },
  "/brain": { title: "Personal AI Brain", subtitle: "Structured knowledge base" },
  "/skills": { title: "Skills Analysis", subtitle: "Gap analysis & learning roadmap" },
  "/trends": { title: "Career Trends", subtitle: "Live market insights & roles" },
  "/challenges": { title: "Coding Challenges", subtitle: "Practice technical interviews" },
  "/test": { title: "Assessments & Tests", subtitle: "Evaluate your readiness" },
  "/resume": { title: "Resume Analysis", subtitle: "ATS optimization & feedback" },
  "/profile": { title: "Profile", subtitle: "Manage your student profile" },
  "/quiz": { title: "Career Quiz", subtitle: "Discover your ideal career path" },
  "/exams": { title: "Exams", subtitle: "Upcoming & completed exams" },
  "/privacy": { title: "Privacy & Data", subtitle: "Account & data management" },
};

function getPageMeta(pathname: string | null) {
  if (!pathname) return { title: "CareerPath", subtitle: "" };
  if (PAGE_TITLES[pathname]) return PAGE_TITLES[pathname];
  const matchedPrefix = Object.keys(PAGE_TITLES)
    .filter((k) => k !== "/")
    .find((k) => pathname.startsWith(k));
  return matchedPrefix ? PAGE_TITLES[matchedPrefix] : { title: "CareerPath", subtitle: "" };
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState<boolean | null>(null);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      setMounted(true);
      try {
        const saved = localStorage.getItem("careerpath_sidebar_collapsed");
        if (saved === "true") setCollapsed(true);
      } catch {
        // Ignore storage errors
      }
    });
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      setIsSignedIn(Boolean(data.user));
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsSignedIn(Boolean(session?.user));
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("careerpath_sidebar_collapsed", String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.href = "/login";
  };

  // Hide shell chrome on login, onboarding, teacher portal, and active proctored test sessions
  const hideShell =
    pathname?.startsWith("/login") ||
    pathname?.startsWith("/onboarding") ||
    pathname?.startsWith("/teacher") ||
    Boolean(pathname?.match(/^\/test\/.*\/session/));

  if (hideShell) {
    return <main className="min-h-screen">{children}</main>;
  }

  const pageMeta = getPageMeta(pathname);

  const isNavItemActive = (href: string) =>
    href === "/" ? pathname === "/" : Boolean(pathname?.startsWith(href));

  const renderNavGroups = (isCollapsed: boolean, onItemClick?: () => void) => (
    <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
      {NAV_GROUPS.map((group) => (
        <div key={group.title}>
          {!isCollapsed && (
            <p className="px-2.5 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {group.title}
            </p>
          )}
          <div className="space-y-0.5">
            {group.items.map((item) => {
              const active = isNavItemActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onItemClick}
                  title={isCollapsed ? item.label : undefined}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isCollapsed && "justify-center px-2",
                    active
                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                      : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                  )}
                >
                  <item.icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      active ? "text-primary" : "text-muted-foreground"
                    )}
                  />
                  {!isCollapsed && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden lg:flex flex-col shrink-0 border-r border-sidebar-border bg-sidebar sticky top-0 h-screen transition-[width] duration-200",
          collapsed ? "w-[68px]" : "w-64"
        )}
      >
        {/* Brand + Collapse Toggle */}
        <div
          className={cn(
            "h-14 flex items-center border-b border-sidebar-border px-3",
            collapsed ? "justify-center" : "justify-between"
          )}
        >
          {!collapsed && (
            <Link href="/" className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <GraduationCap className="h-4 w-4" />
              </div>
              <span className="font-bold text-base tracking-tight text-foreground truncate">
                CareerPath
              </span>
            </Link>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={toggleCollapsed}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </Button>
        </div>

        {renderNavGroups(collapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            className="relative z-10 w-72 max-w-[85vw] flex flex-col bg-sidebar border-r border-sidebar-border h-full"
          >
            <div className="h-14 flex items-center justify-between px-4 border-b border-sidebar-border">
              <Link
                href="/"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <GraduationCap className="h-4 w-4" />
                </div>
                <span className="font-bold text-base tracking-tight text-foreground">
                  CareerPath
                </span>
              </Link>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            {renderNavGroups(false, () => setMobileOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content Wrapper */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Top Header Bar */}
        <header className="h-14 sticky top-0 z-30 border-b border-border bg-card/90 backdrop-blur-md px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              aria-expanded={mobileOpen}
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div className="min-w-0">
              <h1 className="text-sm font-semibold text-foreground truncate">
                {pageMeta.title}
              </h1>
              {pageMeta.subtitle && (
                <p className="text-xs text-muted-foreground truncate hidden sm:block">
                  {pageMeta.subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {mounted && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
                title="Toggle theme"
                aria-label="Toggle theme"
              >
                {resolvedTheme === "dark" ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </Button>
            )}

            {mounted && isSignedIn === true && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleSignOut}
                className="gap-1.5"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </Button>
            )}

            {mounted && isSignedIn === false && (
              <Button type="button" variant="default" size="sm" asChild className="gap-1.5">
                <Link href="/login">
                  <LogIn className="h-3.5 w-3.5" />
                  <span>Sign In</span>
                </Link>
              </Button>
            )}
          </div>
        </header>

        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
}
