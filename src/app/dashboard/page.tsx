"use client";

import React, { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  Award,
  Bookmark,
  ExternalLink,
  Flame,
  History,
  Loader2,
  Play,
  Target,
  TrendingUp,
} from "lucide-react";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { cn, formatDuration } from "@/lib/utils";

interface DashboardData {
  stats: {
    totalAttempts: number;
    avgScore: number;
    bestScore: number;
    streak: number;
    bookmarkCount: number;
    totalSeenQuestions: number;
  };
  domainProgress: Array<{
    id: string;
    slug: string;
    name: string;
    gradient: string;
    totalQuestions: number;
    seenCount: number;
    attempts: number;
    avgScore: number;
  }>;
  scoreTrend: Array<{
    label: string;
    date: string;
    domain: string;
    percentage: number;
    score: string;
  }>;
  domainPerformance: Array<{
    domain: string;
    avgScore: number;
    attempts: number;
  }>;
  weakTopics: Array<{
    topic: string;
    domainName: string;
    domainSlug: string;
    total: number;
    correct: number;
    accuracy: number;
  }>;
  history: Array<{
    id: string;
    date: string;
    domainName: string;
    domainSlug: string;
    score: number;
    questionCount: number;
    percentage: number;
    timeTakenSec: number;
  }>;
}

export default function DashboardPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [startingSlug, setStartingSlug] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => r.json())
      .then((d) => {
        if (!d.error) setData(d);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const quickPractice = async (domainSlug: string) => {
    setStartingSlug(domainSlug);
    try {
      const res = await fetch("/api/attempts/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domainSlug, questionCount: 10, timedMode: false }),
      });
      const json = await res.json();
      if (res.ok && json.attemptId) {
        router.push(`/practice/${json.attemptId}`);
      } else {
        setStartingSlug(null);
      }
    } catch {
      setStartingSlug(null);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <Card className="p-8">
          <p className="font-bold text-slate-800">Unable to load dashboard.</p>
        </Card>
      </div>
    );
  }

  const { stats, domainProgress, scoreTrend, domainPerformance, weakTopics, history } = data;

  return (
    <div className="korlance-gradient-soft min-h-[calc(100vh-140px)] py-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Welcome Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <Badge variant="purple">Student Analytics</Badge>
            <h1 className="mt-2 font-display text-3xl font-extrabold text-slate-900">
              Welcome back, {session?.user?.name || "Learner"}!
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {session?.user?.collegeName
                ? `${session.user.collegeName} • `
                : ""}
              Consistency beats talent — keep your daily streak alive.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/bookmarks"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Bookmark className="h-4 w-4 text-amber-500" />
              <span>Bookmarks ({stats.bookmarkCount})</span>
            </Link>
            <Link href="/#domains">
              <Button>
                <Play className="h-4 w-4 fill-current" />
                <span>New Practice</span>
              </Button>
            </Link>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              label: "Total Attempts",
              value: stats.totalAttempts,
              sub: `${stats.totalSeenQuestions} unique Qs seen`,
              icon: Target,
              gradient: "from-blue-600 to-indigo-600",
            },
            {
              label: "Average Score",
              value: `${stats.avgScore}%`,
              sub: "Across completed sessions",
              icon: TrendingUp,
              gradient: "from-violet-600 to-purple-600",
            },
            {
              label: "Best Score",
              value: `${stats.bestScore}%`,
              sub: "Personal high accuracy",
              icon: Award,
              gradient: "from-emerald-500 to-teal-600",
            },
            {
              label: "Current Streak",
              value: `${stats.streak} day${stats.streak === 1 ? "" : "s"}`,
              sub: stats.streak > 0 ? "Keep the momentum!" : "Practice today to start!",
              icon: Flame,
              gradient: "from-amber-500 to-orange-600",
            },
          ].map((kpi) => (
            <Card key={kpi.label} className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {kpi.label}
                </span>
                <div
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm",
                    kpi.gradient
                  )}
                >
                  <kpi.icon className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 font-display text-3xl font-extrabold text-slate-900">
                {kpi.value}
              </div>
              <p className="mt-1 text-xs text-slate-500">{kpi.sub}</p>
            </Card>
          ))}
        </div>

        {/* Charts Row */}
        <div className="mt-7 grid gap-6 lg:grid-cols-2">
          <Card className="p-6">
            <h2 className="font-display text-lg font-extrabold text-slate-900">
              Score Trend
            </h2>
            <p className="text-xs text-slate-500">Accuracy percentage over your recent sessions</p>
            <div className="mt-4 h-64">
              {scoreTrend.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={scoreTrend}>
                    <defs>
                      <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                    <Tooltip
                      formatter={(val: number) => [`${val}%`, "Score"]}
                      labelFormatter={(_, payload) =>
                        payload?.[0]?.payload
                          ? `${payload[0].payload.domain} (${payload[0].payload.score})`
                          : ""
                      }
                    />
                    <Area
                      type="monotone"
                      dataKey="percentage"
                      stroke="#4f46e5"
                      strokeWidth={3}
                      fill="url(#scoreGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-slate-200 text-xs text-slate-500">
                  Complete your first practice session to see your score trend!
                </div>
              )}
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="font-display text-lg font-extrabold text-slate-900">
              Domain Performance
            </h2>
            <p className="text-xs text-slate-500">Average percentage per practiced domain</p>
            <div className="mt-4 h-64">
              {domainPerformance.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={domainPerformance}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="domain" tick={{ fontSize: 10 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                    <Tooltip formatter={(val: number) => [`${val}%`, "Avg Score"]} />
                    <Bar dataKey="avgScore" fill="#7c3aed" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-slate-200 text-xs text-slate-500">
                  Domain comparison chart appears once you complete a session.
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Weak Topics + Domain Progress */}
        <div className="mt-7 grid gap-6 lg:grid-cols-12">
          <Card className="p-6 lg:col-span-5">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              <h2 className="font-display text-lg font-extrabold text-slate-900">
                Weak Topics to Improve
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Topics where your accuracy is currently below 75%
            </p>

            {weakTopics.length > 0 ? (
              <div className="mt-4 space-y-3">
                {weakTopics.map((wt) => (
                  <div
                    key={`${wt.domainSlug}-${wt.topic}`}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5"
                  >
                    <div>
                      <div className="text-sm font-bold text-slate-900">{wt.topic}</div>
                      <div className="text-xs text-slate-500">
                        {wt.domainName} &bull; {wt.correct}/{wt.total} correct ({wt.accuracy}%)
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => quickPractice(wt.domainSlug)}
                      disabled={startingSlug === wt.domainSlug}
                    >
                      Practice
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-6 rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                No weak topics flagged yet — keep practicing to discover focus areas!
              </div>
            )}
          </Card>

          <Card className="p-6 lg:col-span-7">
            <h2 className="font-display text-lg font-extrabold text-slate-900">
              Domain Progress (Questions Seen / 200)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Unseen questions are served first until you complete all 200 in a domain
            </p>
            <div className="mt-4 grid max-h-[380px] gap-3 overflow-y-auto pr-1 sm:grid-cols-2">
              {domainProgress.map((d) => {
                const pct = Math.min(100, Math.round((d.seenCount / (d.totalQuestions || 200)) * 100));
                return (
                  <div
                    key={d.slug}
                    className="rounded-2xl border border-slate-200 bg-white p-3.5 hover:border-indigo-200 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">{d.name}</span>
                      <button
                        type="button"
                        onClick={() => quickPractice(d.slug)}
                        disabled={startingSlug === d.slug}
                        className="text-[11px] font-bold text-indigo-600 hover:underline cursor-pointer"
                      >
                        {startingSlug === d.slug ? "Starting..." : "Practice 10 →"}
                      </button>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={cn("h-full rounded-full bg-gradient-to-r", d.gradient)}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex justify-between text-[11px] text-slate-500">
                      <span>
                        {d.seenCount}/{d.totalQuestions} seen
                      </span>
                      <span>{d.attempts} attempts</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        {/* Full Practice History Table */}
        <Card className="mt-7 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div className="flex items-center gap-2">
              <History className="h-5 w-5 text-indigo-600" />
              <h2 className="font-display text-lg font-extrabold text-slate-900">
                Practice History
              </h2>
            </div>
            <span className="text-xs font-semibold text-slate-500">
              {history.length} session{history.length === 1 ? "" : "s"}
            </span>
          </div>

          {history.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-6 py-3">Date</th>
                    <th className="px-6 py-3">Domain</th>
                    <th className="px-6 py-3">Score</th>
                    <th className="px-6 py-3">Percentage</th>
                    <th className="px-6 py-3">Time</th>
                    <th className="px-6 py-3 text-right">Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {history.map((h) => (
                    <tr key={h.id} className="hover:bg-indigo-50/30">
                      <td className="px-6 py-3.5 text-xs text-slate-600">
                        {new Date(h.date).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                      <td className="px-6 py-3.5 font-semibold text-slate-900">
                        {h.domainName}
                      </td>
                      <td className="px-6 py-3.5 font-bold text-slate-800">
                        {h.score}/{h.questionCount}
                      </td>
                      <td className="px-6 py-3.5">
                        <Badge
                          variant={
                            h.percentage >= 75
                              ? "success"
                              : h.percentage >= 50
                                ? "warning"
                                : "danger"
                          }
                        >
                          {h.percentage}%
                        </Badge>
                      </td>
                      <td className="px-6 py-3.5 text-xs text-slate-600">
                        {formatDuration(h.timeTakenSec)}
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <Link
                          href={`/attempts/${h.id}/review`}
                          className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:underline"
                        >
                          <span>Review</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-10 text-center text-sm text-slate-500">
              You haven&apos;t completed a practice session yet. Pick any domain on the home page to begin!
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
