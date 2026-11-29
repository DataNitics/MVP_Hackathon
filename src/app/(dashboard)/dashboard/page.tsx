// Enhanced Dashboard with 3D Effects and Animations

"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { recordActivity, getActivityStats } from "@/lib/activity";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
    Activity,
    Code2,
    Trophy,
    Target,
    BookOpen,
    ArrowRight,
    TrendingUp,
    Sparkles,
    MessageSquare,
    FileText,
    Flame,
} from "lucide-react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ScrollReveal } from "@/components/effects";

const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
        opacity: 1,
        transition: { staggerChildren: 0.1 },
    },
};

const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0 },
};

export default function DashboardPage() {
    const [user, setUser] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState({
        challengesSolved: 0,
        readinessScore: 0,
        currentStreak: 0,
    });
    const supabase = createClient();

    useEffect(() => {
        const loadData = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            setUser(user);

            if (user) {
                // Record today's activity & fetch real stats
                await recordActivity(supabase, user.id);
                const [challengesRes, gapRes, activityStats] = await Promise.all([
                    supabase
                        .from("coding_submissions")
                        .select("id")
                        .eq("user_id", user.id)
                        .eq("status", "passed"),
                    supabase
                        .from("skills_gap_analysis")
                        .select("readiness_score")
                        .eq("user_id", user.id)
                        .order("created_at", { ascending: false })
                        .limit(1)
                        .single(),
                    getActivityStats(supabase, user.id),
                ]);

                setStats({
                    challengesSolved: challengesRes.data?.length || 0,
                    readinessScore: gapRes.data?.readiness_score || 0,
                    currentStreak: activityStats.currentStreak,
                });
            }

            setLoading(false);
        };
        loadData();
    }, []);

    if (loading) {
        return (
            <div className="min-h-[60vh] flex items-center justify-center">
                <div className="flex flex-col items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-primary/20 animate-pulse" />
                    <p className="text-sm text-muted-foreground">Loading dashboard...</p>
                </div>
            </div>
        );
    }

    const quickActions = [
        {
            href: "/chat",
            icon: MessageSquare,
            title: "AI Career Chat",
            description: "Get personalized career advice",
        },
        {
            href: "/challenges",
            icon: Code2,
            title: "Practice Coding",
            description: "Solve algorithmic challenges",
        },
        {
            href: "/resume",
            icon: FileText,
            title: "Resume Analysis",
            description: "Get your ATS score",
        },
        {
            href: "/skills",
            icon: Target,
            title: "Skills Roadmap",
            description: "View learning path",
        },
    ];

    return (
        <div className="min-h-screen">
            <motion.div
                variants={containerVariants}
                initial="hidden"
                animate="visible"
                className="container py-8 px-4 lg:px-8 max-w-6xl mx-auto"
            >
                {/* Header */}
                <motion.header variants={itemVariants} className="mb-8">
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                        Welcome back, {user?.user_metadata?.full_name || "Student"}
                    </h1>
                    <p className="text-sm text-muted-foreground mt-1">
                        Here&apos;s your career progress and recommended focus areas today.
                    </p>
                </motion.header>

                {/* Stats Cards */}
                <motion.div variants={itemVariants} className="grid gap-4 md:grid-cols-3 mb-8">
                    {[
                        {
                            icon: Trophy,
                            label: "Challenges Solved",
                            value: stats.challengesSolved,
                            color: "text-primary",
                            bg: "bg-accent",
                        },
                        {
                            icon: Target,
                            label: "Career Readiness",
                            value: `${stats.readinessScore}%`,
                            color: "text-[#16A34A] dark:text-[#22C55E]",
                            bg: "bg-[#16A34A]/10",
                        },
                        {
                            icon: Flame,
                            label: "Current Streak",
                            value: `${stats.currentStreak} Days`,
                            color: "text-[#D97706] dark:text-[#F59E0B]",
                            bg: "bg-[#D97706]/10",
                        },
                    ].map((stat) => (
                        <Card key={stat.label} className="p-5 border-border bg-card shadow-xs">
                            <div className="flex items-center gap-4">
                                <div className={`p-3 ${stat.bg} rounded-lg`}>
                                    <stat.icon className={`h-5 w-5 ${stat.color}`} />
                                </div>
                                <div>
                                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                                        {stat.label}
                                    </p>
                                    <h3 className="text-2xl font-bold text-foreground mt-0.5">{stat.value}</h3>
                                </div>
                            </div>
                        </Card>
                    ))}
                </motion.div>

                {/* Quick Actions */}
                <ScrollReveal className="mb-8">
                    <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-[#0D9488]" />
                        Quick Actions
                    </h2>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {quickActions.map((action) => (
                            <Link key={action.href} href={action.href} className="block h-full">
                                <Card className="p-5 h-full cursor-pointer group border-border bg-card hover:border-primary/40 transition-colors shadow-xs relative">
                                    <div className="h-10 w-10 rounded-lg bg-accent text-primary flex items-center justify-center mb-3.5">
                                        <action.icon className="h-5 w-5" />
                                    </div>
                                    <h3 className="font-semibold text-foreground mb-1 group-hover:text-primary transition-colors">
                                        {action.title}
                                    </h3>
                                    <p className="text-sm text-muted-foreground">
                                        {action.description}
                                    </p>
                                    <ArrowRight className="absolute right-4 top-5 h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                                </Card>
                            </Link>
                        ))}
                    </div>
                </ScrollReveal>

                {/* Activity Section */}
                <ScrollReveal delay={0.1}>
                    <div className="grid gap-6 lg:grid-cols-2">
                        <Card className="p-6 border-border bg-card shadow-xs">
                            <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                                <Activity className="h-4 w-4 text-primary" />
                                Recommended Next Steps
                            </h2>
                            <ul className="space-y-2">
                                {[
                                    {
                                        icon: Code2,
                                        title: "Complete \"Binary Search\" Challenge",
                                        subtitle: "Recommended based on your Arrays activity",
                                        href: "/challenges",
                                    },
                                    {
                                        icon: BookOpen,
                                        title: "Review System Design Concepts",
                                        subtitle: "Preparation for your career goal",
                                        href: "/skills",
                                    },
                                    {
                                        icon: TrendingUp,
                                        title: "Check Latest Career Trends",
                                        subtitle: "Stay updated with job market",
                                        href: "/trends",
                                    },
                                ].map((item, i) => (
                                    <li key={i}>
                                        <Link
                                            href={item.href}
                                            className="flex items-center gap-3.5 p-3 rounded-lg hover:bg-muted/70 transition-colors"
                                        >
                                            <div className="p-2 rounded-lg bg-accent text-primary shrink-0">
                                                <item.icon className="h-4 w-4" />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <h4 className="text-sm font-medium text-foreground truncate">{item.title}</h4>
                                                <p className="text-xs text-muted-foreground truncate">{item.subtitle}</p>
                                            </div>
                                            <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </Card>

                        {/* Focus Card */}
                        <Card className="p-6 bg-primary text-primary-foreground border-0 shadow-xs flex flex-col justify-between">
                            <div>
                                <h2 className="text-xl font-bold mb-2">Stay Consistent</h2>
                                <p className="text-primary-foreground/85 text-sm leading-relaxed mb-6">
                                    Steady daily progress builds real interview readiness. Pick one challenge or review your skills roadmap today.
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-3">
                                <Button asChild variant="secondary" className="bg-white text-[#1E3A8A] hover:bg-slate-100">
                                    <Link href="/challenges">Continue Learning</Link>
                                </Button>
                                <Button asChild variant="outline" className="border-white/30 bg-transparent text-white hover:bg-white/10">
                                    <Link href="/profile">View Profile</Link>
                                </Button>
                            </div>
                        </Card>
                    </div>
                </ScrollReveal>
            </motion.div>
        </div>
    );
}
