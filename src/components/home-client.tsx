"use client";

import React, { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Flame,
  Lightbulb,
  Loader2,
  Play,
  Rocket,
  Search,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import { DOMAIN_DEFINITIONS } from "@/lib/domains";
import { DomainIcon } from "@/components/domain-icon";
import { useAiAssistant } from "@/components/ai-context";
import { Button, Card, Badge } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

interface DomainApiItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
  gradient: string;
  accentColor: string;
  questionCount: number;
  seenCount: number;
  completedAttempts: number;
}

const WHY_KORLANCE = [
  {
    title: "Consistency Beats Talent",
    desc: "10 focused questions every day compounds into unstoppable mastery across interviews and exams.",
    icon: Flame,
    gradient: "from-amber-500 to-orange-500",
  },
  {
    title: "Practice Daily",
    desc: "Fresh unseen questions served every session — never repeat a question until you clear all 200.",
    icon: Target,
    gradient: "from-blue-600 to-indigo-600",
  },
  {
    title: "Learn From Mistakes",
    desc: "Instant explanations after every answer plus Ask Korlance AI to clear your doubts in seconds.",
    icon: Lightbulb,
    gradient: "from-violet-600 to-purple-600",
  },
  {
    title: "Build Your Career",
    desc: "Track weak topics, benchmark on leaderboards, and build job-ready confidence across 16 domains.",
    icon: Rocket,
    gradient: "from-emerald-500 to-teal-600",
  },
];

export function HomeClient({
  initialDomains,
}: {
  initialDomains: DomainApiItem[];
}) {
  const { data: session, status } = useSession();
  const { aiEnabled } = useAiAssistant();
  const router = useRouter();
  const [domains, setDomains] = useState<DomainApiItem[]>(initialDomains);
  const [search, setSearch] = useState("");
  const [selectedDomain, setSelectedDomain] = useState<DomainApiItem | null>(null);
  const [questionCount, setQuestionCount] = useState<10 | 20 | 30>(10);
  const [timedMode, setTimedMode] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status === "authenticated") {
      fetch("/api/domains")
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.domains?.length) setDomains(data.domains);
        })
        .catch(() => {});
    }
  }, [status]);

  const filtered = domains.filter(
    (d) =>
      d.name.toLowerCase().includes(search.toLowerCase()) ||
      d.description.toLowerCase().includes(search.toLowerCase())
  );

  const handleOpenDomain = (domain: DomainApiItem) => {
    if (status !== "authenticated") {
      router.push(`/login?callbackUrl=/&domain=${domain.slug}`);
      return;
    }
    setError(null);
    setSelectedDomain(domain);
  };

  const handleStartPractice = async () => {
    if (!selectedDomain) return;
    setStarting(true);
    setError(null);
    try {
      const res = await fetch("/api/attempts/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          domainSlug: selectedDomain.slug,
          questionCount,
          timedMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to start practice session");
        setStarting(false);
        return;
      }
      router.push(`/practice/${data.attemptId}`);
    } catch {
      setError("Network error while starting practice.");
      setStarting(false);
    }
  };

  return (
    <div className="korlance-gradient-soft">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-indigo-100/80">
        <div className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-blue-400/15 blur-3xl" />
        <div className="absolute -right-24 top-10 h-80 w-80 rounded-full bg-violet-500/15 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="mx-auto max-w-4xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white/90 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-indigo-700 shadow-sm">
              <Sparkles className="h-3.5 w-3.5 text-violet-600" />
              <span>Practice Daily. Become Unstoppable.</span>
            </div>

            <h1 className="mt-6 font-display text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
              Master 16 Career Domains with{" "}
              <span className="korlance-text-gradient">Korlance Practice</span>
            </h1>

            <p className="mx-auto mt-5 max-w-3xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Every expert was once a beginner. Practice today, lead tomorrow. At Korlance we turn learners into industry-ready professionals – one question at a time.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <a
                href="#domains"
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-500/25 hover:opacity-95 transition-all"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Start Free Practice</span>
              </a>

              {status === "authenticated" ? (
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 rounded-2xl border border-indigo-200 bg-white px-6 py-3.5 text-sm font-bold text-indigo-700 shadow-sm hover:bg-indigo-50 transition-colors"
                >
                  <span>Go to Dashboard</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-2xl border border-indigo-200 bg-white px-6 py-3.5 text-sm font-bold text-indigo-700 shadow-sm hover:bg-indigo-50 transition-colors"
                >
                  <span>Sign In with Gmail</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </div>

            {/* Stats Strip */}
            <div className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { value: "16", label: "Industry Domains" },
                { value: "3,200+", label: "Unique Curated MCQs" },
                { value: "100%", label: "Unseen Question Cycles" },
                { value: "Free", label: aiEnabled ? "Unlimited Attempts + AI" : "Unlimited Free Attempts" },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-indigo-100 bg-white/85 px-4 py-4 shadow-sm backdrop-blur"
                >
                  <div className="font-display text-2xl font-extrabold korlance-text-gradient">
                    {stat.value}
                  </div>
                  <div className="mt-0.5 text-xs font-semibold text-slate-600">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* College notice banner for signed-in users without collegeName */}
      {status === "authenticated" && session?.user && !session.user.collegeName && (
        <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3 text-sm text-amber-900">
            <span>
              Complete your student profile by adding your <strong>College Name</strong> so your dashboard &amp; leaderboard stay accurate.
            </span>
            <Link
              href="/profile"
              className="rounded-xl bg-amber-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
            >
              Update Profile
            </Link>
          </div>
        </div>
      )}

      {/* 16 Domains Grid */}
      <section id="domains" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <Badge variant="purple">16 Practice Domains</Badge>
            <h2 className="mt-2 font-display text-3xl font-extrabold text-slate-900">
              Choose Your Domain &amp; Start Practicing
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              200 hand-curated questions per domain. Fresh unseen questions every session with shuffled options.
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search domains (e.g. Python, VLSI)..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {filtered.map((domain) => {
            const def = DOMAIN_DEFINITIONS.find((d) => d.slug === domain.slug);
            const totalQ = domain.questionCount || 200;
            const seenPct = Math.min(100, Math.round((domain.seenCount / totalQ) * 100));

            return (
              <Card
                key={domain.slug}
                onClick={() => handleOpenDomain(domain)}
                className="group relative flex cursor-pointer flex-col justify-between overflow-hidden p-5 transition-all duration-200 hover:-translate-y-1 hover:border-indigo-300 hover:shadow-xl hover:shadow-indigo-500/10"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={cn(
                        "flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-md transition-transform group-hover:scale-105",
                        domain.gradient
                      )}
                    >
                      <DomainIcon name={domain.icon} className="h-6 w-6" />
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                      {totalQ} MCQs
                    </span>
                  </div>

                  <h3 className="mt-4 font-display text-lg font-bold text-slate-900 group-hover:text-indigo-700 transition-colors">
                    {domain.name}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 line-clamp-2">
                    {domain.description}
                  </p>

                  {def && (
                    <div className="mt-3 flex flex-wrap gap-1">
                      {def.topics.slice(0, 3).map((t) => (
                        <span
                          key={t}
                          className="rounded-md bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 border border-slate-100"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-5 pt-3 border-t border-slate-100">
                  {status === "authenticated" ? (
                    <div>
                      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                        <span>Seen: {domain.seenCount}/{totalQ}</span>
                        <span className="text-indigo-600">{seenPct}%</span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={cn("h-full rounded-full bg-gradient-to-r", domain.gradient)}
                          style={{ width: `${seenPct}%` }}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between text-xs font-bold text-indigo-600">
                      <span>Practice Now</span>
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>

        {filtered.length === 0 && (
          <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            No domains matched &ldquo;{search}&rdquo;. Try another keyword.
          </div>
        )}
      </section>

      {/* Why Korlance Motivation Section */}
      <section className="border-t border-indigo-100 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="purple">Why Korlance</Badge>
            <h2 className="mt-2 font-display text-3xl font-extrabold text-slate-900">
              Built for Learners Who Refuse to Settle
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Short, focused daily sessions paired with smart revision turn curiosity into career readiness.
            </p>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {WHY_KORLANCE.map((item) => (
              <Card key={item.title} className="p-6 hover:shadow-lg transition-shadow">
                <div
                  className={cn(
                    "flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-md",
                    item.gradient
                  )}
                >
                  <item.icon className="h-6 w-6" />
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-slate-900">
                  {item.title}
                </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {item.title === "Learn From Mistakes" && !aiEnabled
                  ? "Instant step-by-step explanations after every answer and full attempt review to master every topic."
                  : item.desc}
              </p>
              </Card>
            ))}
          </div>

          {/* Leadership Message */}
          <Card className="mt-8 border-indigo-100 bg-gradient-to-r from-indigo-50/80 via-white to-violet-50/80 p-6 sm:p-7">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="max-w-3xl">
                <p className="text-sm italic leading-relaxed text-slate-700 sm:text-base">
                  &ldquo;True mastery is built one question at a time. Show up every day, embrace every challenge, and let consistent practice turn your ambition into an unstoppable career.&rdquo;
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-extrabold uppercase tracking-wider text-indigo-700">
                  <span>Founder: Dr. Vasu</span>
                  <span aria-hidden="true">&bull;</span>
                  <span>CEO: Dr. Harish Kumar</span>
                </div>
              </div>
              <Badge variant="purple" className="self-start sm:self-center">
                Korlance Leadership
              </Badge>
            </div>
          </Card>

          {/* Bottom Motivation Banner */}
          <div className="korlance-gradient mt-12 flex flex-col items-center justify-between gap-6 rounded-3xl p-8 text-white shadow-xl shadow-indigo-500/20 sm:flex-row sm:p-10">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold">
                <Award className="h-3.5 w-3.5" />
                <span>Ready for your next streak?</span>
              </div>
              <h3 className="mt-3 font-display text-2xl font-extrabold sm:text-3xl">
                Pick 10 questions today. Watch your confidence compound.
              </h3>
              <p className="mt-1.5 text-sm text-indigo-100">
                {aiEnabled
                  ? "Free forever for students. Instant feedback, bookmarks, analytics, and Ask Korlance AI included."
                  : "Free forever for students. Instant feedback, saved explanations, bookmarks, and analytics included."}
              </p>
            </div>
            <a
              href="#domains"
              className="shrink-0 rounded-2xl bg-white px-6 py-3.5 text-sm font-bold text-indigo-700 shadow-lg hover:bg-indigo-50 transition-colors"
            >
              Choose a Domain
            </a>
          </div>
        </div>
      </section>

      {/* Practice Session Config Modal */}
      {selectedDomain && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl animate-fade-up">
            <div className={cn("bg-gradient-to-r p-6 text-white", selectedDomain.gradient)}>
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 backdrop-blur">
                    <DomainIcon name={selectedDomain.icon} className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="font-display text-xl font-extrabold">
                      {selectedDomain.name}
                    </h3>
                    <p className="text-xs text-white/90">
                      Seen {selectedDomain.seenCount} of {selectedDomain.questionCount || 200} questions
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDomain(null)}
                  className="rounded-lg p-1 text-white/80 hover:bg-white/20 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="p-6">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Questions per session
                </label>
                <div className="mt-2.5 grid grid-cols-3 gap-2.5">
                  {([10, 20, 30] as const).map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setQuestionCount(count)}
                      className={cn(
                        "rounded-2xl border py-3 text-center transition-all cursor-pointer",
                        questionCount === count
                          ? "border-indigo-600 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-600/20"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                      )}
                    >
                      <div className="font-display text-xl font-extrabold">{count}</div>
                      <div className="text-[11px] font-medium text-slate-500">MCQs</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-5">
                <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-slate-200 p-3.5 hover:bg-slate-50">
                  <div className="flex items-center gap-3">
                    <Clock className="h-5 w-5 text-indigo-600" />
                    <div>
                      <div className="text-sm font-bold text-slate-900">Optional Timer</div>
                      <div className="text-xs text-slate-500">
                        {timedMode
                          ? `${questionCount} minute countdown active`
                          : "Untimed relaxed practice mode"}
                      </div>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={timedMode}
                    onChange={(e) => setTimedMode(e.target.checked)}
                    className="h-5 w-5 accent-indigo-600"
                  />
                </label>
              </div>

              <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  New unseen questions prioritized automatically with shuffled options!
                </span>
              </div>

              {error && (
                <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700">
                  {error}
                </div>
              )}

              <div className="mt-6 flex gap-3">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => setSelectedDomain(null)}
                  disabled={starting}
                >
                  Cancel
                </Button>
                <Button
                  className="flex-1"
                  onClick={handleStartPractice}
                  disabled={starting}
                >
                  {starting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Preparing...</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4 fill-current" />
                      <span>Start Session</span>
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
