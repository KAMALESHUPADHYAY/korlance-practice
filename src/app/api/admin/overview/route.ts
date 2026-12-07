import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const session = await requireAdminSession();
    if (!session) {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    const search = (req.nextUrl.searchParams.get("search") || "").trim().toLowerCase();
    const domainFilter = req.nextUrl.searchParams.get("domain") || "all";
    const collegeFilter = (req.nextUrl.searchParams.get("college") || "all").trim().toLowerCase();
    const dateFrom = req.nextUrl.searchParams.get("dateFrom");
    const dateTo = req.nextUrl.searchParams.get("dateTo");
    const sortBy = req.nextUrl.searchParams.get("sortBy") || "lastActive";
    const sortOrder = req.nextUrl.searchParams.get("sortOrder") === "asc" ? "asc" : "desc";

    const attemptDateWhere: { gte?: Date; lte?: Date } = {};
    if (dateFrom) attemptDateWhere.gte = new Date(dateFrom + "T00:00:00.000Z");
    if (dateTo) attemptDateWhere.lte = new Date(dateTo + "T23:59:59.999Z");

    const [users, domains, allAttempts, aiChatGrouped] = await Promise.all([
      prisma.user.findMany({
        orderBy: { lastActiveAt: "desc" },
        select: {
          id: true,
          name: true,
          email: true,
          collegeName: true,
          phone: true,
          role: true,
          lastActiveAt: true,
          createdAt: true,
        },
      }),
      prisma.domain.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.attempt.findMany({
        where: {
          status: "COMPLETED",
          ...(Object.keys(attemptDateWhere).length > 0 ? { completedAt: attemptDateWhere } : {}),
        },
        include: {
          domain: { select: { slug: true, name: true } },
        },
        orderBy: { completedAt: "desc" },
      }),
      prisma.aiChat.groupBy({
        by: ["userId"],
        where: { role: "user" },
        _count: { _all: true },
        _sum: { tokensUsed: true },
      }),
    ]);

    const aiTokenGrouped = await prisma.aiChat.groupBy({
      by: ["userId"],
      where: { role: "assistant" },
      _sum: { tokensUsed: true },
    });

    const aiMsgMap = new Map(aiChatGrouped.map((r) => [r.userId, r._count._all]));
    const aiTokMap = new Map(aiTokenGrouped.map((r) => [r.userId, r._sum.tokensUsed ?? 0]));

    const startOfToday = new Date();
    startOfToday.setUTCHours(0, 0, 0, 0);

    const activeToday = users.filter((u) => u.lastActiveAt >= startOfToday).length;
    const totalAttempts = allAttempts.length;
    const overallAvgScore =
      totalAttempts > 0
        ? Number(
            (allAttempts.reduce((s, a) => s + a.percentage, 0) / totalAttempts).toFixed(1)
          )
        : 0;

    // Domain popularity & chart
    const domainStatsMap = new Map<string, { name: string; slug: string; attempts: number; scoreSum: number }>();
    for (const d of domains) {
      domainStatsMap.set(d.slug, { name: d.name, slug: d.slug, attempts: 0, scoreSum: 0 });
    }
    for (const a of allAttempts) {
      const curr = domainStatsMap.get(a.domain.slug);
      if (curr) {
        curr.attempts += 1;
        curr.scoreSum += a.percentage;
      }
    }
    const domainChart = Array.from(domainStatsMap.values()).map((d) => ({
      domain: d.name,
      slug: d.slug,
      attempts: d.attempts,
      avgScore: d.attempts > 0 ? Number((d.scoreSum / d.attempts).toFixed(1)) : 0,
    }));

    const mostPopularDomain =
      [...domainChart].sort((a, b) => b.attempts - a.attempts)[0]?.domain || "None yet";

    // Daily activity last 14 days
    const dailyMap = new Map<string, number>();
    for (let i = 13; i >= 0; i--) {
      const dt = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
      dailyMap.set(dt, 0);
    }
    for (const a of allAttempts) {
      if (a.completedAt) {
        const day = a.completedAt.toISOString().slice(0, 10);
        if (dailyMap.has(day)) dailyMap.set(day, (dailyMap.get(day) ?? 0) + 1);
      }
    }
    const activityChart = Array.from(dailyMap.entries()).map(([date, attempts]) => ({
      date: date.slice(5),
      attempts,
    }));

    const colleges = Array.from(
      new Set(users.map((u) => u.collegeName.trim()).filter(Boolean))
    ).sort();

    // Build student rows
    let studentRows = users.map((u) => {
      const userAttempts = allAttempts.filter((a) => a.userId === u.id);
      const domainsPracticed = Array.from(new Set(userAttempts.map((a) => a.domain.name)));
      const domainSlugs = new Set(userAttempts.map((a) => a.domain.slug));
      const avgScore =
        userAttempts.length > 0
          ? Number(
              (
                userAttempts.reduce((s, a) => s + a.percentage, 0) / userAttempts.length
              ).toFixed(1)
            )
          : 0;

      return {
        id: u.id,
        name: u.name,
        email: u.email,
        collegeName: u.collegeName || "Not set",
        phone: u.phone || "—",
        role: u.role,
        domainsPracticed,
        domainSlugs: Array.from(domainSlugs),
        attemptsCount: userAttempts.length,
        avgScore,
        aiMessages: aiMsgMap.get(u.id) ?? 0,
        aiTokens: aiTokMap.get(u.id) ?? 0,
        lastActiveAt: u.lastActiveAt,
        createdAt: u.createdAt,
      };
    });

    if (search) {
      studentRows = studentRows.filter(
        (s) =>
          s.name.toLowerCase().includes(search) ||
          s.email.toLowerCase().includes(search) ||
          s.collegeName.toLowerCase().includes(search) ||
          s.phone.toLowerCase().includes(search)
      );
    }

    if (domainFilter !== "all") {
      studentRows = studentRows.filter((s) => s.domainSlugs.includes(domainFilter));
    }

    if (collegeFilter !== "all") {
      studentRows = studentRows.filter(
        (s) => s.collegeName.toLowerCase() === collegeFilter
      );
    }

    if (Object.keys(attemptDateWhere).length > 0) {
      studentRows = studentRows.filter((s) => s.attemptsCount > 0);
    }

    studentRows.sort((a, b) => {
      const dir = sortOrder === "asc" ? 1 : -1;
      if (sortBy === "attempts") return (a.attemptsCount - b.attemptsCount) * dir;
      if (sortBy === "avgScore") return (a.avgScore - b.avgScore) * dir;
      if (sortBy === "name") return a.name.localeCompare(b.name) * dir;
      return (new Date(a.lastActiveAt).getTime() - new Date(b.lastActiveAt).getTime()) * dir;
    });

    return NextResponse.json({
      overview: {
        totalStudents: users.length,
        totalAttempts,
        mostPopularDomain,
        avgScore: overallAvgScore,
        activeToday,
        totalAiMessages: Array.from(aiMsgMap.values()).reduce((a, b) => a + b, 0),
      },
      domainChart,
      activityChart,
      colleges,
      domains: domains.map((d) => ({ slug: d.slug, name: d.name })),
      students: studentRows,
    });
  } catch (err) {
    console.error("GET /api/admin/overview error:", err);
    return NextResponse.json({ error: "Failed to load admin overview" }, { status: 500 });
  }
}
