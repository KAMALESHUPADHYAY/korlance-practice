"use client";

import React from "react";
import { SessionProvider } from "next-auth/react";
import { AiAssistantProvider } from "@/components/ai-context";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <AiAssistantProvider>{children}</AiAssistantProvider>
    </SessionProvider>
  );
}
