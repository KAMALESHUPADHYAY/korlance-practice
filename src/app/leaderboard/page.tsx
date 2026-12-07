"use client";

import React, { useEffect, useState } from "react";
import { Loader2, Medal, Trophy } from "lucide-react";
import { DOMAIN_DEFINITIONS } from "@/lib/domains";
import { Badge, Card } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  collegeName: string;
  image: string | null;
  attempts: number;
  totalPoints: number;
  avgScore: number;
}

export default function LeaderboardPage() {
  const [domain, setDomain] = useState("all");
  const [range, setRange] = useState<"weekly" | "all">("weekly");
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/leaderboard?domain=${domain}&range=${range}`)
      .then((r) => r.json())
      .then((data) => {
        setEntries(data.leaderboard || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [domain, range]);

  return (
    <div className="korlance-gradient-soft min-h-[calc(100vh-140px)] py-10">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <Badge variant="purple">Community Rankings</Badge>
            <h1 className="mt-2 font-display text-3xl font-extrabold text-slate-900">
              Korlance Practice Leaderboard
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Ranked by total correct answers and accuracy across practice sessions.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <div className="flex rounded-xl border border-slate-200 bg-white p-1">
              <button
                type="button"
                onClick={() => setRange("weekly")}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer",
                  range === "weekly" ? "bg-indigo-600 text-white" : "text-slate-600"
                )}
              >
                This Week
              </button>
              <button
                type="button"
                onClick={() => setRange("all")}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer",
                  range === "all" ? "bg-indigo-600 text-white" : "text-slate-600"
                )}
              >
                All Time
              </button>
            </div>

            <select
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700"
            >
              <option value="all">All 16 Domains</option>
              {DOMAIN_DEFINITIONS.map((d) => (
                <option key={d.slug} value={d.slug}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="flex min-h-[40vh] items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
          </div>
        ) : entries.length === 0 ? (
          <Card className="mt-8 p-12 text-center">
            <Trophy className="mx-auto h-10 w-10 text-amber-500" />
            <h2 className="mt-3 font-display text-lg font-bold text-slate-900">
              No attempts recorded for this filter yet
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Be the first to top the leaderboard this week!
            </p>
          </Card>
        ) : (
          <Card className="mt-7 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-6 py-3.5">Rank</th>
                    <th className="px-6 py-3.5">Student</th>
                    <th className="px-6 py-3.5">College</th>
                    <th className="px-6 py-3.5">Attempts</th>
                    <th className="px-6 py-3.5">Points</th>
                    <th className="px-6 py-3.5 text-right">Avg Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {entries.map((e) => (
                    <tr key={e.userId} className="hover:bg-indigo-50/30">
                      <td className="px-6 py-4 font-display font-extrabold">
                        {e.rank <= 3 ? (
                          <span
                            className={cn(
                              "inline-flex h-7 w-7 items-center justify-center rounded-full text-xs text-white",
                              e.rank === 1
                                ? "bg-amber-500"
                                : e.rank === 2
                                  ? "bg-slate-400"
                                  : "bg-orange-500"
                            )}
                          >
                            <Medal className="h-4 w-4" />
                          </span>
                        ) : (
                          <span className="text-slate-600">#{e.rank}</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2.5">
                          {e.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={e.image}
                              alt={e.name}
                              className="h-8 w-8 rounded-full object-cover"
                            />
                          ) : (
                            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
                              {e.name.charAt(0).toUpperCase()}
                            </span>
                          )}
                          <span className="font-bold text-slate-900">{e.name}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-600">{e.collegeName}</td>
                      <td className="px-6 py-4 text-xs font-semibold text-slate-700">
                        {e.attempts}
                      </td>
                      <td className="px-6 py-4 font-bold text-indigo-700">
                        {e.totalPoints}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Badge variant="success">{e.avgScore}%</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
