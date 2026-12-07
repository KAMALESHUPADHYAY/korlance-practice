import React from "react";
import { cn } from "@/lib/utils";

interface KorlanceLogoProps {
  className?: string;
  showSubtext?: boolean;
  size?: "sm" | "md" | "lg";
}

export function KorlanceLogo({
  className,
  showSubtext = true,
  size = "md",
}: KorlanceLogoProps) {
  const iconDim = size === "sm" ? 34 : size === "lg" ? 48 : 40;

  return (
    <div className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      {/* Faceted Purple "K" Logo */}
      <svg
        width={iconDim}
        height={iconDim}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 drop-shadow-sm"
        aria-label="Korlance faceted K logo"
      >
        <defs>
          <linearGradient id="kFacetBg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#312E81" />
            <stop offset="50%" stopColor="#5B21B6" />
            <stop offset="100%" stopColor="#2563EB" />
          </linearGradient>
          <linearGradient id="kFacetTop" x1="28" y1="10" x2="54" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#C4B5FD" />
            <stop offset="100%" stopColor="#7C3AED" />
          </linearGradient>
          <linearGradient id="kFacetLeft" x1="12" y1="10" x2="26" y2="54" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#EDE9FE" />
            <stop offset="100%" stopColor="#A78BFA" />
          </linearGradient>
          <linearGradient id="kFacetBottom" x1="26" y1="30" x2="52" y2="54" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#3B82F6" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#kFacetBg)" />
        {/* Faceted vertical stem */}
        <polygon points="15,12 25,12 25,31 15,24" fill="url(#kFacetLeft)" />
        <polygon points="15,24 25,31 25,52 15,52" fill="#DDD6FE" opacity="0.92" />
        {/* Upper diagonal facet */}
        <polygon points="25,28 48,12 36,12 25,21" fill="#E9D5FF" />
        <polygon points="25,28 48,12 50,18 28,33" fill="url(#kFacetTop)" />
        {/* Lower diagonal facet */}
        <polygon points="25,33 34,29 50,52 38,52" fill="url(#kFacetBottom)" />
        <polygon points="25,33 38,52 28,44" fill="#6D28D9" opacity="0.85" />
        {/* Crystal highlight */}
        <polygon points="25,21 36,12 31,26" fill="#FFFFFF" opacity="0.35" />
      </svg>

      <div className="flex flex-col leading-none">
        <div className="flex items-center gap-1.5">
          <span
            className={cn(
              "font-display font-extrabold tracking-wider text-slate-900",
              size === "sm" ? "text-base" : size === "lg" ? "text-2xl" : "text-lg"
            )}
          >
            KORLANCE
          </span>
          <span className="rounded-full bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm">
            Practice
          </span>
        </div>
        {showSubtext && (
          <span className="mt-0.5 text-[11px] font-medium text-indigo-600">
            Practice Daily. Become Unstoppable.
          </span>
        )}
      </div>
    </div>
  );
}
