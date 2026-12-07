"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Bot, ExternalLink, Loader2 } from "lucide-react";
import { Badge, Card } from "@/components/ui/primitives";
import { cn, formatDuration } from "@/lib/utils";

interface StudentDetailData {
  student: {
    id: string;
    name: string;
    email: string;
    collegeName: string;
    phone: string;
    role: string;
    lastActiveAt: string;
    createdAt: string;
  };
  stats: {
    totalAttempts: number;
    avgScore: number;
    bestScore: number;
    aiMessages: number;
    aiTokens: number;
  };
  domainProgress: Array<{ name: string; slug: string; seenCount: number }>;
  attempts: Array<{
    id: string;
    domainName: string;
    score: number;
    questionCount: number;
    percentage: number;
    timeTakenSec: number;
    completedAt: string;
  }>;
  aiChats: Array<{
    id: string;
    role: string;
    content: string;
    domainSlug: string | null;
    tokensUsed: number;
    createdAt: string;
  }>;
}

export default function AdminStudentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<StudentDetailData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/admin/students/${id}`)
      .then((r) => r.json())
      .then((d) => {
        if (!d.error) setData(d);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <Card className="p-8">Student record not found.</Card>
      </div>
    );
  }

  const { student, stats, domainProgress, attempts, aiChats } = data;

  return (
    <div className="korlance-gradient-soft min-h-[calc(100vh-140px)] py-8">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Admin Overview</span>
        </Link>

        <Card className="mt-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <Badge variant="purple">{student.role}</Badge>
              <h1 className="mt-2 font-display text-2xl font-extrabold text-slate-900">
                {student.name}
              </h1>
              <p className="text-sm text-slate-600">
                {student.email} &bull; {student.collegeName || "College not set"} &bull;{" "}
                {student.phone ? `+91 ${student.phone}` : "No phone"}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Attempts", value: stats.totalAttempts },
                { label: "Avg Score", value: `${stats.avgScore}%` },
                { label: "Best Score", value: `${stats.bestScore}%` },
                { label: "AI Messages", value: `${stats.aiMessages} (${stats.aiTokens} tok)` },
              ].map((s) => (
                <div key={s.label} className="rounded-xl bg-slate-50 px-3.5 py-2.5 border border-slate-200">
                  <div className="text-[10px] font-bold uppercase text-slate-500">{s.label}</div>
                  <div className="font-display text-lg font-extrabold text-slate-900">{s.value}</div>
                </div>
              ))}
            </div>
          </div>
        </Card>

        {/* Seen Progress */}
        <Card className="mt-6 p-6">
          <h2 className="font-display text-lg font-extrabold text-slate-900">
            Domain Question Coverage (Out of 200)
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-4">
            {domainProgress.map((d) => (
              <div key={d.slug} className="rounded-xl border border-slate-200 p-3">
                <div className="flex justify-between text-xs font-bold">
                  <span>{d.name}</span>
                  <span className="text-indigo-600">{d.seenCount}/200</span>
                </div>
                <div className="mt-1.5 h-1.5 rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-indigo-600"
                    style={{ width: `${Math.min(100, (d.seenCount / 200) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Attempt History + AI Chat Usage */}
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <Card className="overflow-hidden lg:col-span-7">
            <div className="border-b border-slate-100 px-6 py-4">
              <h2 className="font-display text-lg font-extrabold text-slate-900">
                Attempt History ({attempts.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Domain</th>
                    <th className="px-4 py-3">Score</th>
                    <th className="px-4 py-3">Time</th>
                    <th className="px-4 py-3 text-right">Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {attempts.map((a) => (
                    <tr key={a.id}>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {new Date(a.completedAt).toLocaleDateString("en-IN")}
                      </td>
                      <td className="px-4 py-3 font-semibold">{a.domainName}</td>
                      <td className="px-4 py-3">
                        <Badge variant={a.percentage >= 75 ? "success" : "warning"}>
                          {a.score}/{a.questionCount} ({a.percentage}%)
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs">{formatDuration(a.timeTakenSec)}</td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/attempts/${a.id}/review`}
                          className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:underline"
                        >
                          <span>View</span>
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                  {attempts.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-500">
                        No completed attempts yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          <Card className="flex flex-col p-6 lg:col-span-5">
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-indigo-600" />
              <h2 className="font-display text-lg font-extrabold text-slate-900">
                AI Chat History
              </h2>
            </div>
            <div className="mt-4 max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
              {aiChats.length === 0 ? (
                <p className="text-xs text-slate-500">No AI chats recorded for this student.</p>
              ) : (
                aiChats.map((c) => (
                  <div
                    key={c.id}
                    className={cn(
                      "rounded-xl p-3 text-xs",
                      c.role === "user"
                        ? "bg-indigo-50 text-indigo-950 border border-indigo-100"
                        : "bg-slate-50 text-slate-800 border border-slate-200"
                    )}
                  >
                    <div className="mb-1 flex justify-between text-[10px] font-bold uppercase text-slate-500">
                      <span>{c.role}</span>
                      <span>{c.domainSlug || "general"}</span>
                    </div>
                    <p className="whitespace-pre-wrap">{c.content}</p>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
