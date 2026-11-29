// Landing Page with Hero Section

"use client";

import Link from "next/link";
import { motion, Variants } from "framer-motion";
import {
  MessageSquare,
  ClipboardList,
  BarChart3,
  TrendingUp,
  Code2,
  FileText,
  ArrowRight,
  Sparkles,
  Target,
  Rocket,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const features = [
  {
    icon: MessageSquare,
    title: "AI Career Counselor",
    description:
      "Chat with an intelligent AI advisor that understands Indian education and career paths. Get personalized guidance 24/7.",
    href: "/chat",
  },
  {
    icon: ClipboardList,
    title: "Career Assessment Quiz",
    description:
      "Take a comprehensive 50+ question assessment based on RIASEC and personality frameworks to discover your ideal career.",
    href: "/quiz",
  },
  {
    icon: BarChart3,
    title: "Skills Gap Analysis",
    description:
      "Compare your current skills against career requirements and get a personalized learning roadmap with resources.",
    href: "/skills",
  },
  {
    icon: TrendingUp,
    title: "Real-Time Trends",
    description:
      "Access live job market data, salary insights, and demand analysis from LinkedIn, Naukri, and industry sources.",
    href: "/trends",
  },
  {
    icon: Code2,
    title: "Coding Challenges",
    description:
      "Practice with AI-generated coding problems tailored to your target career. Master DSA and technical interviews.",
    href: "/challenges",
  },
  {
    icon: FileText,
    title: "Resume Analysis",
    description:
      "Get instant AI-powered feedback on your resume with ATS optimization tips and improvement suggestions.",
    href: "/resume",
  },
];

const stats = [
  { value: "50+", label: "Careers Covered" },
  { value: "500+", label: "Learning Resources" },
  { value: "60+", label: "Quiz Questions" },
  { value: "24/7", label: "AI Availability" },
];

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.2,
    },
  },
};

const itemVariants: Variants = {
  hidden: { y: 20, opacity: 0 },
  visible: {
    y: 0,
    opacity: 1,
    transition: {
      type: "spring",
      stiffness: 100,
      damping: 10,
    },
  },
};

export default function HomePage() {
  return (
    <div className="relative overflow-x-hidden">
      {/* Hero Section */}
      <section className="relative py-16 md:py-24 px-4 border-b border-border bg-card/50">
        <div className="container max-w-5xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="space-y-6"
          >
            {/* Badge */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-accent border border-border text-accent-foreground text-xs font-medium">
              <Sparkles className="h-3.5 w-3.5 text-[#0D9488]" />
              AI-Powered Career Guidance for Indian Students
            </div>

            {/* Heading */}
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-foreground">
              Discover Your{" "}
              <span className="text-primary">Perfect Career Path</span>
            </h1>

            {/* Subheading */}
            <p className="max-w-2xl mx-auto text-base sm:text-lg text-muted-foreground leading-relaxed">
              Get personalized career recommendations, skills gap analysis, real-time job
              market trends, and AI-powered guidance — all designed for your success.
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
              <Link href="/chat">
                <Button size="lg" className="px-7">
                  Start Exploring
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
              <Link href="/quiz">
                <Button size="lg" variant="outline" className="px-7">
                  <Target className="mr-2 h-4 w-4" />
                  Take Career Quiz
                </Button>
              </Link>
            </div>
          </motion.div>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mt-14 pt-10 border-t border-border max-w-3xl mx-auto">
            {stats.map((stat) => (
              <div key={stat.label} className="text-center">
                <div className="text-2xl md:text-3xl font-bold text-primary">
                  {stat.value}
                </div>
                <div className="text-xs sm:text-sm text-muted-foreground mt-1">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-16 px-4">
        <div className="container max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-3">
              Everything You Need for Career Success
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto text-sm sm:text-base">
              Comprehensive tools powered by AI to help you make informed career decisions
              and achieve your professional goals.
            </p>
          </div>

          <motion.div
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="grid md:grid-cols-2 lg:grid-cols-3 gap-5"
          >
            {features.map((feature) => (
              <motion.div key={feature.title} variants={itemVariants}>
                <Link href={feature.href} className="block h-full">
                  <Card className="group h-full p-6 border-border bg-card hover:border-primary/40 transition-colors cursor-pointer shadow-xs">
                    <div className="w-10 h-10 rounded-lg bg-accent text-primary flex items-center justify-center mb-4">
                      <feature.icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-lg font-semibold text-foreground mb-2 group-hover:text-primary transition-colors">
                      {feature.title}
                    </h3>
                    <p className="text-muted-foreground text-sm leading-relaxed">
                      {feature.description}
                    </p>
                    <div className="mt-4 flex items-center text-sm font-medium text-primary">
                      Open tool
                      <ArrowRight className="ml-1 h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </Card>
                </Link>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-12 px-4">
        <div className="container max-w-4xl mx-auto">
          <Card className="p-8 md:p-10 text-center bg-primary text-primary-foreground border-0 shadow-sm">
            <Rocket className="h-10 w-10 mx-auto mb-4 opacity-90" />
            <h2 className="text-2xl md:text-3xl font-bold mb-3">
              Ready to Shape Your Future?
            </h2>
            <p className="text-primary-foreground/85 max-w-xl mx-auto mb-6 text-sm sm:text-base">
              Discover your ideal career path, analyze your skills, and prepare with
              our AI-powered guidance platform.
            </p>
            <Link href="/chat">
              <Button
                size="lg"
                variant="secondary"
                className="bg-white text-[#1E3A8A] hover:bg-slate-100 px-8"
              >
                <MessageSquare className="mr-2 h-4 w-4" />
                Start Chatting with AI
              </Button>
            </Link>
          </Card>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 border-t border-border">
        <div className="container max-w-6xl mx-auto text-center text-muted-foreground text-xs sm:text-sm">
          <p>
            Built for Indian students pursuing their dream careers.
            <span className="hidden md:inline"> · </span>
            <br className="md:hidden" />
            Powered by Groq AI, Supabase, and Next.js.
          </p>
        </div>
      </footer>
    </div>
  );
}
