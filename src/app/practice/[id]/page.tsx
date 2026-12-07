"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Clock,
  Flag,
  Loader2,
  SkipForward,
  Sparkles,
  XCircle,
} from "lucide-react";
import { useAiAssistant } from "@/components/ai-context";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { cn, formatDuration } from "@/lib/utils";

interface PracticeQuestion {
  attemptAnswerId: string;
  questionId: string;
  orderIndex: number;
  questionText: string;
  options: string[];
  difficulty: "Easy" | "Medium" | "Hard";
  topic: string;
  isBookmarked: boolean;
  answered: boolean;
  selectedShuffledIndex: number | null;
  isSkipped: boolean;
  isCorrect?: boolean;
  correctShuffledIndex?: number;
  explanation?: string;
}

interface AttemptInfo {
  id: string;
  status: string;
  questionCount: number;
  timedMode: boolean;
  timeLimitSec: number | null;
  startedAt: string;
  domain: {
    slug: string;
    name: string;
    gradient: string;
  };
}

export default function PracticeSessionPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { aiEnabled, setQuestionContext, askWithContext } = useAiAssistant();

  const [attempt, setAttempt] = useState<AttemptInfo | null>(null);
  const [questions, setQuestions] = useState<PracticeQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [pendingOption, setPendingOption] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [sendEmailCopy, setSendEmailCopy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const questionStartRef = useRef<number>(Date.now());
  const autoCompletedRef = useRef(false);

  useEffect(() => {
    fetch(`/api/attempts/${id}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) {
          setError(data.error);
          setLoading(false);
          return;
        }
        if (data.attempt.status === "COMPLETED") {
          router.replace(`/attempts/${id}/review`);
          return;
        }
        setAttempt(data.attempt);
        setQuestions(data.questions);
        const firstUnanswered = data.questions.findIndex((q: PracticeQuestion) => !q.answered);
        setCurrentIdx(firstUnanswered >= 0 ? firstUnanswered : 0);
        const startTime = new Date(data.attempt.startedAt).getTime();
        setElapsedSec(Math.max(0, Math.floor((Date.now() - startTime) / 1000)));
        setLoading(false);
      })
      .catch(() => {
        setError("Failed to load practice session.");
        setLoading(false);
      });
  }, [id, router]);

  const currentQ = questions[currentIdx];

  // Register live AI question context whenever current question changes
  useEffect(() => {
    if (currentQ && attempt) {
      setQuestionContext({
        questionId: currentQ.questionId,
        attemptId: attempt.id,
        domainSlug: attempt.domain.slug,
        questionText: currentQ.questionText,
        topic: currentQ.topic,
      });
    }
    return () => setQuestionContext(null);
  }, [currentQ, attempt, setQuestionContext]);

  const handleFinishSession = useCallback(async () => {
    if (completing) return;
    setCompleting(true);
    try {
      await fetch(`/api/attempts/${id}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          timeTakenSec: elapsedSec,
          sendEmail: sendEmailCopy,
        }),
      });
      router.push(`/attempts/${id}/review`);
    } catch {
      setCompleting(false);
    }
  }, [completing, id, elapsedSec, sendEmailCopy, router]);

  // Timer tick
  useEffect(() => {
    if (loading || !attempt) return;
    const timer = setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 1;
        if (
          attempt.timedMode &&
          attempt.timeLimitSec &&
          next >= attempt.timeLimitSec &&
          !autoCompletedRef.current
        ) {
          autoCompletedRef.current = true;
          void handleFinishSession();
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [loading, attempt, handleFinishSession]);

  const submitAnswer = async (skip = false) => {
    if (!currentQ || currentQ.answered || submitting) return;
    if (!skip && pendingOption === null) return;

    setSubmitting(true);
    const timeSpentSec = Math.max(
      1,
      Math.round((Date.now() - questionStartRef.current) / 1000)
    );

    try {
      const res = await fetch(`/api/attempts/${id}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attemptAnswerId: currentQ.attemptAnswerId,
          selectedShuffledIndex: skip ? undefined : pendingOption,
          skip,
          timeSpentSec,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to submit answer");
        setSubmitting(false);
        return;
      }

      setQuestions((prev) =>
        prev.map((q, idx) =>
          idx === currentIdx
            ? {
                ...q,
                answered: true,
                isSkipped: data.isSkipped,
                isCorrect: data.isCorrect,
                selectedShuffledIndex: data.selectedShuffledIndex,
                correctShuffledIndex: data.correctShuffledIndex,
                explanation: data.explanation,
              }
            : q
        )
      );
      setPendingOption(null);
    } catch {
      setError("Network error while checking answer.");
    } finally {
      setSubmitting(false);
    }
  };

  const toggleBookmark = async () => {
    if (!currentQ) return;
    const prevState = currentQ.isBookmarked;
    setQuestions((prev) =>
      prev.map((q, idx) =>
        idx === currentIdx ? { ...q, isBookmarked: !prevState } : q
      )
    );

    try {
      await fetch("/api/bookmarks/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId: currentQ.questionId }),
      });
    } catch {
      setQuestions((prev) =>
        prev.map((q, idx) =>
          idx === currentIdx ? { ...q, isBookmarked: prevState } : q
        )
      );
    }
  };

  const goToQuestion = (idx: number) => {
    setCurrentIdx(idx);
    setPendingOption(null);
    questionStartRef.current = Date.now();
  };

  if (loading) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        <p className="text-sm font-semibold text-slate-600">Loading your fresh question set...</p>
      </div>
    );
  }

  if (error || !attempt || !currentQ) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <Card className="p-8">
          <p className="text-base font-bold text-rose-600">{error || "Session unavailable"}</p>
          <Button className="mt-4" onClick={() => router.push("/")}>
            Back to Domains
          </Button>
        </Card>
      </div>
    );
  }

  const answeredCount = questions.filter((q) => q.answered).length;
  const remainingSec =
    attempt.timedMode && attempt.timeLimitSec
      ? Math.max(0, attempt.timeLimitSec - elapsedSec)
      : null;

  const difficultyVariant =
    currentQ.difficulty === "Easy"
      ? "success"
      : currentQ.difficulty === "Hard"
        ? "danger"
        : "warning";

  return (
    <div className="korlance-gradient-soft min-h-[calc(100vh-140px)] py-8">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        {/* Session Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span
              className={cn(
                "inline-flex items-center rounded-full bg-gradient-to-r px-3 py-1 text-xs font-bold text-white shadow-sm",
                attempt.domain.gradient
              )}
            >
              {attempt.domain.name}
            </span>
            <h1 className="mt-2 font-display text-xl font-extrabold text-slate-900 sm:text-2xl">
              Question {currentIdx + 1} of {questions.length}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <div
              className={cn(
                "flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold shadow-sm",
                remainingSec !== null && remainingSec < 60
                  ? "border-rose-200 bg-rose-50 text-rose-700"
                  : "border-slate-200 bg-white text-slate-700"
              )}
            >
              <Clock className="h-4 w-4 text-indigo-600" />
              <span>
                {remainingSec !== null
                  ? `Left: ${formatDuration(remainingSec)}`
                  : `Time: ${formatDuration(elapsedSec)}`}
              </span>
            </div>

            <Button
              variant="secondary"
              size="sm"
              onClick={handleFinishSession}
              disabled={completing}
            >
              <Flag className="h-3.5 w-3.5" />
              <span>{completing ? "Finishing..." : "Finish"}</span>
            </Button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className="korlance-gradient h-full rounded-full transition-all duration-300"
            style={{ width: `${(answeredCount / questions.length) * 100}%` }}
          />
        </div>

        {/* Question Navigator Pills */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {questions.map((q, idx) => {
            const isCurr = idx === currentIdx;
            let pillStyle = "border-slate-200 bg-white text-slate-600 hover:bg-slate-50";
            if (q.answered) {
              if (q.isSkipped) pillStyle = "border-amber-300 bg-amber-50 text-amber-800";
              else if (q.isCorrect) pillStyle = "border-emerald-300 bg-emerald-50 text-emerald-800";
              else pillStyle = "border-rose-300 bg-rose-50 text-rose-800";
            }
            if (isCurr) {
              pillStyle = cn(pillStyle, "ring-2 ring-indigo-600 ring-offset-1 font-extrabold");
            }
            return (
              <button
                key={q.attemptAnswerId}
                type="button"
                onClick={() => goToQuestion(idx)}
                className={cn(
                  "h-8 w-8 rounded-lg border text-xs font-semibold transition-all cursor-pointer",
                  pillStyle
                )}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>

        {/* Main Question Card */}
        <Card className="mt-6 p-6 sm:p-8 shadow-lg shadow-indigo-500/5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={difficultyVariant}>{currentQ.difficulty}</Badge>
              <Badge variant="purple">{currentQ.topic}</Badge>
            </div>
            <button
              type="button"
              onClick={toggleBookmark}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                currentQ.isBookmarked
                  ? "border-amber-300 bg-amber-50 text-amber-700"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              )}
            >
              <Bookmark
                className={cn("h-3.5 w-3.5", currentQ.isBookmarked && "fill-current")}
              />
              <span>{currentQ.isBookmarked ? "Bookmarked" : "Bookmark"}</span>
            </button>
          </div>

          <h2 className="mt-5 text-lg font-bold leading-relaxed text-slate-900 sm:text-xl">
            {currentQ.questionText}
          </h2>

          {/* Options */}
          <div className="mt-6 space-y-3">
            {currentQ.options.map((opt, idx) => {
              const letter = String.fromCharCode(65 + idx);
              const isSelected = currentQ.answered
                ? currentQ.selectedShuffledIndex === idx
                : pendingOption === idx;
              const isCorrectOpt =
                currentQ.answered && currentQ.correctShuffledIndex === idx;
              const isWrongSelected =
                currentQ.answered &&
                isSelected &&
                currentQ.correctShuffledIndex !== idx;

              let optClass =
                "border-slate-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/40";
              if (!currentQ.answered && isSelected) {
                optClass =
                  "border-indigo-600 bg-indigo-50 ring-2 ring-indigo-600/20";
              } else if (isCorrectOpt) {
                optClass =
                  "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-500/20";
              } else if (isWrongSelected) {
                optClass = "border-rose-500 bg-rose-50 ring-2 ring-rose-500/20";
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={currentQ.answered || submitting}
                  onClick={() => setPendingOption(idx)}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-all cursor-pointer disabled:cursor-default",
                    optClass
                  )}
                >
                  <div className="flex items-center gap-3.5">
                    <span
                      className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold",
                        isCorrectOpt
                          ? "bg-emerald-600 text-white"
                          : isWrongSelected
                            ? "bg-rose-600 text-white"
                            : isSelected
                              ? "bg-indigo-600 text-white"
                              : "bg-slate-100 text-slate-700"
                      )}
                    >
                      {letter}
                    </span>
                    <span className="text-sm font-medium text-slate-800 sm:text-base">
                      {opt}
                    </span>
                  </div>

                  {isCorrectOpt && (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                  )}
                  {isWrongSelected && (
                    <XCircle className="h-5 w-5 shrink-0 text-rose-600" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Instant Feedback Explanation */}
          {currentQ.answered && (
            <div
              className={cn(
                "mt-6 rounded-2xl border p-4 sm:p-5",
                currentQ.isSkipped
                  ? "border-amber-200 bg-amber-50/70"
                  : currentQ.isCorrect
                    ? "border-emerald-200 bg-emerald-50/70"
                    : "border-rose-200 bg-rose-50/70"
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-display text-sm font-extrabold">
                  {currentQ.isSkipped ? (
                    <span className="text-amber-800">Question Skipped</span>
                  ) : currentQ.isCorrect ? (
                    <span className="text-emerald-800">Correct! Well done.</span>
                  ) : (
                    <span className="text-rose-800">
                      Not quite — Correct option is{" "}
                      {String.fromCharCode(65 + (currentQ.correctShuffledIndex ?? 0))}
                    </span>
                  )}
                </div>

                {aiEnabled && (
                  <button
                    type="button"
                    onClick={() =>
                      askWithContext("Explain this question simply with an example", {
                        questionId: currentQ.questionId,
                        attemptId: attempt.id,
                        domainSlug: attempt.domain.slug,
                        questionText: currentQ.questionText,
                        topic: currentQ.topic,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:opacity-95 cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Ask Korlance AI</span>
                  </button>
                )}
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">
                {currentQ.explanation}
              </p>
            </div>
          )}

          {/* Action Bar */}
          <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
            <Button
              variant="outline"
              onClick={() => goToQuestion(Math.max(0, currentIdx - 1))}
              disabled={currentIdx === 0}
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Previous</span>
            </Button>

            <div className="flex flex-wrap items-center gap-2.5">
              {!currentQ.answered ? (
                <>
                  <Button
                    variant="ghost"
                    onClick={() => submitAnswer(true)}
                    disabled={submitting}
                  >
                    <SkipForward className="h-4 w-4" />
                    <span>Skip</span>
                  </Button>
                  <Button
                    onClick={() => submitAnswer(false)}
                    disabled={pendingOption === null || submitting}
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Checking...</span>
                      </>
                    ) : (
                      <span>Check Answer</span>
                    )}
                  </Button>
                </>
              ) : currentIdx < questions.length - 1 ? (
                <Button onClick={() => goToQuestion(currentIdx + 1)}>
                  <span>Next Question</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-1.5 text-xs font-medium text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sendEmailCopy}
                      onChange={(e) => setSendEmailCopy(e.target.checked)}
                      className="accent-indigo-600"
                    />
                    <span>Email report</span>
                  </label>
                  <Button onClick={handleFinishSession} disabled={completing}>
                    {completing ? "Saving..." : "Finish & View Results"}
                  </Button>
                </div>
              )}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
