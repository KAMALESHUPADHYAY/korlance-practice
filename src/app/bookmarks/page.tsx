"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bookmark, CheckCircle2, Loader2, Sparkles, Trash2 } from "lucide-react";
import { useAiAssistant } from "@/components/ai-context";
import { Badge, Card } from "@/components/ui/primitives";

interface BookmarkItem {
  id: string;
  questionId: string;
  domainName: string;
  domainSlug: string;
  questionText: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  difficulty: string;
  topic: string;
}

export default function BookmarksPage() {
  const { aiEnabled, askWithContext } = useAiAssistant();
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [domainFilter, setDomainFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/bookmarks")
      .then((r) => r.json())
      .then((data) => {
        setBookmarks(data.bookmarks || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const removeBookmark = async (questionId: string) => {
    setBookmarks((prev) => prev.filter((b) => b.questionId !== questionId));
    await fetch("/api/bookmarks/toggle", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId }),
    }).catch(() => {});
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  const domains = Array.from(new Set(bookmarks.map((b) => b.domainName))).sort();
  const visible =
    domainFilter === "all"
      ? bookmarks
      : bookmarks.filter((b) => b.domainName === domainFilter);

  return (
    <div className="korlance-gradient-soft min-h-[calc(100vh-140px)] py-8">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Badge variant="purple">Saved Revision</Badge>
            <h1 className="mt-2 font-display text-3xl font-extrabold text-slate-900">
              Bookmarked Questions ({bookmarks.length})
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Revisit tricky concepts before exams or interviews.
            </p>
          </div>

          {domains.length > 0 && (
            <select
              value={domainFilter}
              onChange={(e) => setDomainFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700"
            >
              <option value="all">All Domains</option>
              {domains.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          )}
        </div>

        {visible.length === 0 ? (
          <Card className="mt-8 p-10 text-center">
            <Bookmark className="mx-auto h-10 w-10 text-indigo-400" />
            <h2 className="mt-3 font-display text-lg font-bold text-slate-900">
              No bookmarked questions yet
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Click the Bookmark button during any practice session or review screen to save questions here.
            </p>
            <Link
              href="/#domains"
              className="mt-4 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white"
            >
              Explore Domains
            </Link>
          </Card>
        ) : (
          <div className="mt-6 space-y-5">
            {visible.map((b) => (
              <Card key={b.id} className="p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="purple">{b.domainName}</Badge>
                    <Badge>{b.topic}</Badge>
                    <Badge variant="warning">{b.difficulty}</Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    {aiEnabled && (
                      <button
                        type="button"
                        onClick={() =>
                          askWithContext("Explain this question simply with an example", {
                            questionId: b.questionId,
                            domainSlug: b.domainSlug,
                            questionText: b.questionText,
                            topic: b.topic,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Ask Korlance AI</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeBookmark(b.questionId)}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>

                <h3 className="mt-4 text-base font-bold text-slate-900">{b.questionText}</h3>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {b.options.map((opt, idx) => (
                    <div
                      key={idx}
                      className={
                        idx === b.correctIndex
                          ? "flex items-center justify-between rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-sm font-semibold text-emerald-900"
                          : "rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-700"
                      }
                    >
                      <span>
                        <strong>{String.fromCharCode(65 + idx)}.</strong> {opt}
                      </span>
                      {idx === b.correctIndex && (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      )}
                    </div>
                  ))}
                </div>
                <p className="mt-3 rounded-xl bg-indigo-50/70 p-3 text-xs text-slate-700">
                  <strong className="text-indigo-900">Explanation: </strong>
                  {b.explanation}
                </p>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
