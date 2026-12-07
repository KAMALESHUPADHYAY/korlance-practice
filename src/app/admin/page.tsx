"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  Bot,
  BookOpen,
  Download,
  ExternalLink,
  Loader2,
  Search,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";

interface AdminOverview {
  overview: {
    totalStudents: number;
    totalAttempts: number;
    mostPopularDomain: string;
    avgScore: number;
    activeToday: number;
    totalAiMessages: number;
  };
  domainChart: Array<{ domain: string; slug: string; attempts: number; avgScore: number }>;
  activityChart: Array<{ date: string; attempts: number }>;
  colleges: string[];
  domains: Array<{ slug: string; name: string }>;
  students: Array<{
    id: string;
    name: string;
    email: string;
    collegeName: string;
    phone: string;
    role: string;
    domainsPracticed: string[];
    attemptsCount: number;
    avgScore: number;
    aiMessages: number;
    aiTokens: number;
    lastActiveAt: string;
  }>;
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [domain, setDomain] = useState("all");
  const [college, setCollege] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortBy, setSortBy] = useState("lastActive");
  const [sortOrder, setSortOrder] = useState("desc");

  const loadOverview = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (domain !== "all") params.set("domain", domain);
    if (college !== "all") params.set("college", college);
    if (dateFrom) params.set("dateFrom", dateFrom);
    if (dateTo) params.set("dateTo", dateTo);
    params.set("sortBy", sortBy);
    params.set("sortOrder", sortOrder);

    fetch(`/api/admin/overview?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        if (!d.error) setData(d);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [search, domain, college, dateFrom, dateTo, sortBy, sortOrder]);

  useEffect(() => {
    const t = setTimeout(loadOverview, 200);
    return () => clearTimeout(t);
  }, [loadOverview]);

  if (!data && loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <Card className="p-8">
          <p className="font-bold text-rose-600">Admin access required.</p>
        </Card>
      </div>
    );
  }

  const { overview, domainChart, activityChart, colleges, domains, students } = data;

  return (
    <div className="korlance-gradient-soft min-h-[calc(100vh-140px)] py-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <Badge variant="purple">Korlance Admin Panel</Badge>
            <h1 className="mt-2 font-display text-3xl font-extrabold text-slate-900">
              Platform Command Center
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Monitor student activity, export reports, inspect AI usage, and manage the 3,200+ question bank.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <a
              href="/api/admin/export?format=csv"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-4 w-4 text-indigo-600" />
              <span>Export CSV</span>
            </a>
            <a
              href="/api/admin/export?format=xlsx"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-4 w-4 text-emerald-600" />
              <span>Export Excel</span>
            </a>
            <Link href="/admin/questions">
              <Button size="sm">
                <BookOpen className="h-4 w-4" />
                <span>Manage Question Bank</span>
              </Button>
            </Link>
          </div>
        </div>

        {/* Overview KPI Cards */}
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          {[
            { label: "Total Students", value: overview.totalStudents, icon: Users },
            { label: "Total Attempts", value: overview.totalAttempts, icon: Activity },
            { label: "Active Today", value: overview.activeToday, icon: Sparkles },
            { label: "Avg Score", value: `${overview.avgScore}%`, icon: TrendingUp },
            { label: "Popular Domain", value: overview.mostPopularDomain, icon: BookOpen },
            { label: "AI Queries", value: overview.totalAiMessages, icon: Bot },
          ].map((k) => (
            <Card key={k.label} className="p-4">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                <span>{k.label}</span>
                <k.icon className="h-4 w-4 text-indigo-600" />
              </div>
              <div className="mt-2 truncate font-display text-2xl font-extrabold text-slate-900">
                {k.value}
              </div>
            </Card>
          ))}
        </div>

        {/* Charts */}
        <div className="mt-7 grid gap-6 lg:grid-cols-2">
          <Card className="p-6">
            <h2 className="font-display text-lg font-extrabold text-slate-900">
              Practice Activity (Last 14 Days)
            </h2>
            <div className="mt-4 h-60">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={activityChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="attempts"
                    stroke="#4f46e5"
                    strokeWidth={3}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="font-display text-lg font-extrabold text-slate-900">
              Attempts by Domain
            </h2>
            <div className="mt-4 h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={domainChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="domain" tick={{ fontSize: 9 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="attempts" fill="#7c3aed" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        {/* Filters */}
        <Card className="mt-7 p-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, Gmail, phone, or college..."
                className="pl-9"
              />
            </div>

            <select
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
            >
              <option value="all">All Domains</option>
              {domains.map((d) => (
                <option key={d.slug} value={d.slug}>
                  {d.name}
                </option>
              ))}
            </select>

            <select
              value={college}
              onChange={(e) => setCollege(e.target.value)}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
            >
              <option value="all">All Colleges</option>
              {colleges.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <Input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              title="From date"
            />
            <Input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              title="To date"
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span>Showing {students.length} students</span>
            <div className="flex items-center gap-2">
              <span>Sort by:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold"
              >
                <option value="lastActive">Last Active</option>
                <option value="attempts">Attempts</option>
                <option value="avgScore">Average Score</option>
                <option value="name">Name</option>
              </select>
              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold"
              >
                <option value="desc">Desc</option>
                <option value="asc">Asc</option>
              </select>
            </div>
          </div>
        </Card>

        {/* Students Table */}
        <Card className="mt-5 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Student</th>
                  <th className="px-5 py-3.5">College</th>
                  <th className="px-5 py-3.5">Phone</th>
                  <th className="px-5 py-3.5">Domains Practiced</th>
                  <th className="px-5 py-3.5">Attempts</th>
                  <th className="px-5 py-3.5">Avg Score</th>
                  <th className="px-5 py-3.5">AI Usage</th>
                  <th className="px-5 py-3.5">Last Active</th>
                  <th className="px-5 py-3.5 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((s) => (
                  <tr key={s.id} className="hover:bg-indigo-50/30">
                    <td className="px-5 py-3.5">
                      <div className="font-bold text-slate-900">{s.name}</div>
                      <div className="text-xs text-slate-500">{s.email}</div>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-700">{s.collegeName}</td>
                    <td className="px-5 py-3.5 text-xs font-medium text-slate-700">
                      {s.phone && s.phone !== "—" ? `+91 ${s.phone}` : "—"}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex max-w-[220px] flex-wrap gap-1">
                        {s.domainsPracticed.length > 0 ? (
                          s.domainsPracticed.slice(0, 3).map((d) => (
                            <span
                              key={d}
                              className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700"
                            >
                              {d}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-slate-400">None yet</span>
                        )}
                        {s.domainsPracticed.length > 3 && (
                          <span className="text-[10px] font-bold text-slate-500">
                            +{s.domainsPracticed.length - 3}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-bold text-slate-800">
                      {s.attemptsCount}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge
                        variant={
                          s.avgScore >= 75
                            ? "success"
                            : s.avgScore >= 50
                              ? "warning"
                              : "default"
                        }
                      >
                        {s.avgScore}%
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      {s.aiMessages} msgs ({s.aiTokens} tok)
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">
                      {new Date(s.lastActiveAt).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                      })}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        href={`/admin/students/${s.id}`}
                        className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:underline"
                      >
                        <span>Inspect</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
