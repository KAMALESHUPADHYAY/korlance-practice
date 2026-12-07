"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export interface AiQuestionContext {
  questionId?: string;
  attemptId?: string;
  domainSlug?: string;
  questionText?: string;
  topic?: string;
  selectedOptionLabel?: string;
}

interface AiAssistantContextValue {
  aiEnabled: boolean;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  questionContext: AiQuestionContext | null;
  setQuestionContext: (ctx: AiQuestionContext | null) => void;
  pendingPrompt: string | null;
  clearPendingPrompt: () => void;
  askWithContext: (prompt: string, ctx?: AiQuestionContext | null) => void;
}

const AiAssistantContext = createContext<AiAssistantContextValue | null>(null);

export function AiAssistantProvider({ children }: { children: React.ReactNode }) {
  const [aiEnabled, setAiEnabled] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [questionContext, setQuestionContext] = useState<AiQuestionContext | null>(null);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/providers-status")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && typeof data.aiEnabled === "boolean") {
          setAiEnabled(data.aiEnabled);
        }
      })
      .catch(() => setAiEnabled(false));
  }, []);

  const clearPendingPrompt = useCallback(() => setPendingPrompt(null), []);

  const askWithContext = useCallback(
    (prompt: string, ctx?: AiQuestionContext | null) => {
      if (!aiEnabled) return;
      if (ctx !== undefined) {
        setQuestionContext(ctx);
      }
      setPendingPrompt(prompt);
      setIsOpen(true);
    },
    [aiEnabled]
  );

  return (
    <AiAssistantContext.Provider
      value={{
        aiEnabled,
        isOpen,
        setIsOpen,
        questionContext,
        setQuestionContext,
        pendingPrompt,
        clearPendingPrompt,
        askWithContext,
      }}
    >
      {children}
    </AiAssistantContext.Provider>
  );
}

export function useAiAssistant() {
  const ctx = useContext(AiAssistantContext);
  if (!ctx) {
    throw new Error("useAiAssistant must be used within AiAssistantProvider");
  }
  return ctx;
}
