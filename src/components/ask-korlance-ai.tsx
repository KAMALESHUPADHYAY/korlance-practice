"use client";

import React, { useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { Bot, Send, Sparkles, X, Loader2, Trash2 } from "lucide-react";
import { useAiAssistant } from "@/components/ai-context";
import { cn } from "@/lib/utils";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt?: string;
}

const QUICK_PROMPTS = [
  "Explain this question simply",
  "Why is my chosen option wrong?",
  "Teach me this topic with an example",
];

export function AskKorlanceAiWidget() {
  const { status } = useSession();
  const {
    aiEnabled,
    isOpen,
    setIsOpen,
    questionContext,
    pendingPrompt,
    clearPendingPrompt,
  } = useAiAssistant();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (aiEnabled && isOpen && status === "authenticated" && !historyLoaded) {
      fetch("/api/ai/chat")
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.messages) {
            setMessages(data.messages);
          }
          setHistoryLoaded(true);
        })
        .catch(() => setHistoryLoaded(true));
    }
  }, [aiEnabled, isOpen, status, historyLoaded]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, isOpen]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading || !aiEnabled) return;

    setError(null);
    const optimisticUser: ChatMessage = {
      id: `local-${Date.now()}`,
      role: "user",
      content: trimmed,
    };
    setMessages((prev) => [...prev, optimisticUser]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          questionId: questionContext?.questionId,
          attemptId: questionContext?.attemptId,
          domainSlug: questionContext?.domainSlug,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          res.status === 429
            ? "AI assistant is busy, please try again in a minute"
            : data.error || "AI assistant is busy, please try again in a minute"
        );
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `ai-${Date.now()}`,
            role: "assistant",
            content: data.reply,
          },
        ]);
      }
    } catch {
      setError("AI assistant is busy, please try again in a minute");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (aiEnabled && isOpen && pendingPrompt && status === "authenticated") {
      const prompt = pendingPrompt;
      clearPendingPrompt();
      void sendMessage(prompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiEnabled, isOpen, pendingPrompt, status]);

  // Hide chat widget completely when GEMINI_API_KEY is missing
  if (!aiEnabled) {
    return null;
  }

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end">
      {isOpen && (
        <div className="mb-3 flex h-[500px] w-[calc(100vw-2rem)] max-w-[400px] flex-col overflow-hidden rounded-3xl border border-indigo-200 bg-white shadow-2xl shadow-indigo-900/15 animate-fade-up">
          {/* Header */}
          <div className="korlance-gradient flex items-center justify-between px-4 py-3.5 text-white">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/20 backdrop-blur">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold leading-tight">Ask Korlance AI</h3>
                <p className="text-[11px] text-indigo-100">
                  {questionContext?.topic
                    ? `Context: ${questionContext.topic}`
                    : "Your 24/7 Practice Tutor"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {messages.length > 0 && (
                <button
                  onClick={() => setMessages([])}
                  title="Clear view"
                  className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-white"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              <button
                onClick={() => setIsOpen(false)}
                aria-label="Close Korlance AI"
                className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Question context pill */}
          {questionContext?.questionText && (
            <div className="border-b border-indigo-100 bg-indigo-50/70 px-3.5 py-2 text-xs text-indigo-900">
              <span className="font-semibold text-indigo-700">Active question: </span>
              <span className="line-clamp-2">{questionContext.questionText}</span>
            </div>
          )}

          {/* Body */}
          {status !== "authenticated" ? (
            <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                <Bot className="h-7 w-7" />
              </div>
              <h4 className="text-base font-bold text-slate-900">Sign in to chat with Korlance AI</h4>
              <p className="mt-1.5 text-sm text-slate-600">
                Get instant, simple explanations for any MCQ or technical topic.
              </p>
              <Link
                href="/login"
                onClick={() => setIsOpen(false)}
                className="mt-4 inline-flex items-center rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md"
              >
                Sign In with Gmail
              </Link>
            </div>
          ) : (
            <>
              <div className="flex-1 space-y-3 overflow-y-auto p-4 text-sm">
                {messages.length === 0 && (
                  <div className="rounded-2xl border border-dashed border-indigo-200 bg-indigo-50/40 p-4 text-slate-700">
                    <p className="font-semibold text-indigo-900">
                      Hi! I&apos;m Korlance AI.
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Ask me to explain any question, why an option is wrong, or break down a tough topic with an example.
                    </p>
                  </div>
                )}

                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={cn(
                      "flex",
                      m.role === "user" ? "justify-end" : "justify-start"
                    )}
                  >
                    <div
                      className={cn(
                        "max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed",
                        m.role === "user"
                          ? "bg-indigo-600 text-white rounded-br-sm"
                          : "bg-slate-100 text-slate-800 rounded-bl-sm border border-slate-200/70"
                      )}
                    >
                      {m.content}
                    </div>
                  </div>
                ))}

                {loading && (
                  <div className="flex items-center gap-2 text-xs text-indigo-600">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Korlance AI is thinking...</span>
                  </div>
                )}

                {error && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {error}
                  </div>
                )}
                <div ref={endRef} />
              </div>

              {/* Quick prompts */}
              <div className="flex gap-1.5 overflow-x-auto border-t border-slate-100 px-3 py-2">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void sendMessage(q)}
                    disabled={loading}
                    className="shrink-0 rounded-full border border-indigo-200 bg-indigo-50/70 px-2.5 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
                  >
                    {q}
                  </button>
                ))}
              </div>

              {/* Input */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendMessage(input);
                }}
                className="flex items-center gap-2 border-t border-slate-200 bg-slate-50 p-3"
              >
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask a doubt or concept..."
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  aria-label="Send message"
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white shadow-sm disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </>
          )}
        </div>
      )}

      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="group flex items-center gap-2.5 rounded-full bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 px-5 py-3 text-sm font-bold text-white shadow-xl shadow-indigo-600/30 transition-all hover:scale-105 hover:shadow-indigo-600/40"
      >
        <Sparkles className="h-4 w-4 transition-transform group-hover:rotate-12" />
        <span>Ask Korlance AI</span>
      </button>
    </div>
  );
}
