"use client";

import React, { createContext, useCallback, useContext, useState } from "react";

export interface AiQuestionContext {
  questionId?: string;
  attemptId?: string;
  domainSlug?: string;
  questionText?: string;
  topic?: string;
  selectedOptionLabel?: string;
}

interface AiAssistantContextValue {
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
  const [isOpen, setIsOpen] = useState(false);
  const [questionContext, setQuestionContext] = useState<AiQuestionContext | null>(null);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);

  const clearPendingPrompt = useCallback(() => setPendingPrompt(null), []);

  const askWithContext = useCallback((prompt: string, ctx?: AiQuestionContext | null) => {
    if (ctx !== undefined) {
      setQuestionContext(ctx);
    }
    setPendingPrompt(prompt);
    setIsOpen(true);
  }, []);

  return (
    <AiAssistantContext.Provider
      value={{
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
