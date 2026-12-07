"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Award,
  Bookmark,
  CheckCircle2,
  Clock,
  LayoutDashboard,
  Lightbulb,
  Loader2,
  RotateCcw,
  SkipForward,
  Sparkles,
  XCircle,
} from "lucide-react";
import { useAiAssistant } from "@/components/ai-context";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { cn, formatDuration } from "@/lib/utils";

interface ReviewQuestion {
  attemptAnswerId: string;
  questionId: string;
  orderIndex: number;
  questionText: string;
  options: string[];
  difficulty: string;
  topic: string;
  isBookmarked: boolean;
  selectedShuffledIndex: number | null;
  isSkipped: boolean;
  isCorrect: boolean;
  correctShuffledIndex: number;
  explanation: string;
}

interface TopicStat {
  topic: string;
  total: number;
  correct: number;
  wrong: number;
  skipped: number;
  accuracy: number;
}

interface AttemptSummary {
  id: string;
  status: string;
  questionCount: number;
  score: number;
  correctCount: number;
  wrongCount: number;
  skippedCount: number;
  percentage: number;
  timeTakenSec: number;
  completedAt: string;
  domain: {
    slug: string;
    name: string;
    gradient: string;
  };
}

export default function AttemptReviewPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { aiEnabled, askWithContext } = useAiAssistant();

  const [attempt, setAttempt] = useState<AttemptSummary | null>(null);
  const [questions, setQuestions] = useState<ReviewQuestion[]>([]);
  const [topics, setTopics] = useState<TopicStat[]>([]);
  const [filter, setFilter] = useState<"all" | "wrong" | "correct" | "skipped">("all");
  const [loading, setLoading] = useState(true);
  const [restarting, setRestarting] = useState(false);

  useEffect(() => {
    fetch(`/api/attempts/${id}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.attempt) {
          setAttempt(data.attempt);
          setQuestions(data.questions || []);
          setTopics(data.topicBreakdown || []);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [id]);

  const handlePracticeAgain = async () => {
    if (!attempt || restarting) return;
    setRestarting(true);
    try {
      const res = await fetch("/api/attempts/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          domainSlug: attempt.domain.slug,
          questionCount:
            attempt.questionCount === 30
              ? 30
              : attempt.questionCount === 20
                ? 20
                : 10,
          timedMode: false,
        }),
      });
      const data = await res.json();
      if (res.ok && data.attemptId) {
        router.push(`/practice/${data.attemptId}`);
      } else {
        setRestarting(false);
      }
    } catch {
      setRestarting(false);
    }
  };

  const toggleBookmark = async (questionId: string) => {
    setQuestions((prev) =>
      prev.map((q) =>
        q.questionId === questionId ? { ...q, isBookmarked: !q.isBookmarked } : q
      )
    );
    await fetch("/api/bookmarks/toggle", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId }),
    }).catch(() => {});
  };

  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  if (!attempt) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <Card className="p-8">
          <p className="font-bold text-slate-800">Practice result not found.</p>
          <Link href="/dashboard" className="mt-4 inline-block text-sm font-bold text-indigo-600">
            Go to Dashboard
          </Link>
        </Card>
      </div>
    );
  }

  const filteredQuestions = questions.filter((q) => {
    if (filter === "wrong") return !q.isSkipped && !q.isCorrect;
    if (filter === "correct") return q.isCorrect;
    if (filter === "skipped") return q.isSkipped;
    return true;
  });

  return (
    <div className="korlance-gradient-soft min-h-[calc(100vh-140px)] py-8">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        {/* Result Summary Hero */}
        <div
          className={cn(
            "rounded-3xl bg-gradient-to-br p-6 text-white shadow-xl sm:p-8",
            attempt.domain.gradient
          )}
        >
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/20 px-3 py-1 text-xs font-bold backdrop-blur">
                <Award className="h-4 w-4" />
                <span>{attempt.domain.name} • Practice Complete</span>
              </div>
              <h1 className="mt-3 font-display text-3xl font-extrabold sm:text-4xl">
                {attempt.percentage >= 80
                  ? "Outstanding Performance!"
                  : attempt.percentage >= 50
                    ? "Solid Effort! Keep Building."
                    : "Great Practice! Review & Grow Stronger."}
              </h1>
              <p className="mt-1.5 text-sm text-white/90">
                {aiEnabled
                  ? "Every mistake reviewed is a skill unlocked. Review the explanations or ask Korlance AI below."
                  : "Every mistake reviewed is a skill unlocked. Review the detailed explanations saved for every question below."}
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Button
                onClick={handlePracticeAgain}
                disabled={restarting}
                className="bg-white text-indigo-700 hover:bg-indigo-50"
              >
                <RotateCcw className="h-4 w-4" />
                <span>{restarting ? "Starting..." : "Practice Again (New Qs)"}</span>
              </Button>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/15 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur hover:bg-white/25"
              >
                <LayoutDashboard className="h-4 w-4" />
                <span>Dashboard</span>
              </Link>
            </div>
          </div>

          <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              { label: "Score", value: `${attempt.score}/${attempt.questionCount}` },
              { label: "Percentage", value: `${attempt.percentage}%` },
              { label: "Correct", value: attempt.correctCount },
              { label: "Wrong", value: attempt.wrongCount },
              { label: "Time Taken", value: formatDuration(attempt.timeTakenSec) },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl bg-white/15 px-4 py-3 backdrop-blur"
              >
                <div className="text-[11px] font-semibold uppercase tracking-wider text-white/80">
                  {stat.label}
                </div>
                <div className="mt-0.5 font-display text-2xl font-extrabold">
                  {stat.value}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Topic-wise Breakdown */}
        {topics.length > 0 && (
          <Card className="mt-6 p-6">
            <h2 className="font-display text-lg font-extrabold text-slate-900">
              Topic-Wise Analysis
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {topics.map((t) => (
                <div
                  key={t.topic}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5"
                >
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-800">{t.topic}</span>
                    <span
                      className={cn(
                        t.accuracy >= 75
                          ? "text-emerald-600"
                          : t.accuracy >= 50
                            ? "text-amber-600"
                            : "text-rose-600"
                      )}
                    >
                      {t.accuracy}%
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={cn(
                        "h-full rounded-full",
                        t.accuracy >= 75
                          ? "bg-emerald-500"
                          : t.accuracy >= 50
                            ? "bg-amber-500"
                            : "bg-rose-500"
                      )}
                      style={{ width: `${t.accuracy}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    {t.correct} correct &bull; {t.wrong} wrong &bull; {t.skipped} skipped
                  </p>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Review Answers Section */}
        <div className="mt-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-extrabold text-slate-900">
              Review Answers ({questions.length})
            </h2>
            <div className="flex flex-wrap gap-1.5 rounded-xl bg-white p-1 border border-slate-200">
              {(
                [
                  { id: "all", label: `All (${questions.length})` },
                  { id: "wrong", label: `Wrong (${attempt.wrongCount})` },
                  { id: "correct", label: `Correct (${attempt.correctCount})` },
                  { id: "skipped", label: `Skipped (${attempt.skippedCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer",
                    filter === tab.id
                      ? "bg-indigo-600 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 space-y-5">
            {filteredQuestions.map((q) => (
              <Card key={q.attemptAnswerId} className="p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-extrabold text-slate-700">
                      Q{q.orderIndex + 1}
                    </span>
                    <Badge
                      variant={
                        q.isSkipped ? "warning" : q.isCorrect ? "success" : "danger"
                      }
                    >
                      {q.isSkipped ? (
                        <span className="inline-flex items-center gap-1">
                          <SkipForward className="h-3 w-3" /> Skipped
                        </span>
                      ) : q.isCorrect ? (
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2 className="h-3 w-3" /> Correct
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <XCircle className="h-3 w-3" /> Incorrect
                        </span>
                      )}
                    </Badge>
                    <Badge variant="purple">{q.topic}</Badge>
                    <Badge>{q.difficulty}</Badge>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleBookmark(q.questionId)}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold cursor-pointer",
                        q.isBookmarked
                          ? "border-amber-300 bg-amber-50 text-amber-700"
                          : "border-slate-200 bg-white text-slate-600"
                      )}
                    >
                      <Bookmark
                        className={cn("h-3.5 w-3.5", q.isBookmarked && "fill-current")}
                      />
                      <span>{q.isBookmarked ? "Saved" : "Save"}</span>
                    </button>
                    {aiEnabled && (
                      <button
                        type="button"
                        onClick={() =>
                          askWithContext(
                            q.isCorrect
                              ? "Explain why this answer is right and give an example"
                              : "Explain why my chosen option is wrong and teach this concept simply",
                            {
                              questionId: q.questionId,
                              attemptId: attempt.id,
                              domainSlug: attempt.domain.slug,
                              questionText: q.questionText,
                              topic: q.topic,
                            }
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:opacity-95 cursor-pointer"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Ask Korlance AI</span>
                      </button>
                    )}
                  </div>
                </div>

                <h3 className="mt-4 text-base font-bold text-slate-900">
                  {q.questionText}
                </h3>

                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {q.options.map((opt, idx) => {
                    const isRight = idx === q.correctShuffledIndex;
                    const isChosenWrong =
                      !q.isSkipped && idx === q.selectedShuffledIndex && !isRight;

                    return (
                      <div
                        key={idx}
                        className={cn(
                          "flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm",
                          isRight
                            ? "border-emerald-400 bg-emerald-50 font-semibold text-emerald-900"
                            : isChosenWrong
                              ? "border-rose-400 bg-rose-50 font-semibold text-rose-900"
                              : "border-slate-200 bg-slate-50/50 text-slate-700"
                        )}
                      >
                        <span>
                          <strong>{String.fromCharCode(65 + idx)}.</strong> {opt}
                        </span>
                        {isRight && (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        )}
                        {isChosenWrong && (
                          <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-indigo-100 bg-indigo-50/75 p-3.5 text-xs leading-relaxed text-slate-700">
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                  <div>
                    <strong className="text-indigo-900">Explanation: </strong>
                    <span>{q.explanation}</span>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
