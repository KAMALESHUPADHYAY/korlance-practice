import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const domainSlug = req.nextUrl.searchParams.get("domain") || "all";
    const range = req.nextUrl.searchParams.get("range") || "weekly";

    const since =
      range === "weekly" ? new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) : undefined;

    const attempts = await prisma.attempt.findMany({
      where: {
        status: "COMPLETED",
        ...(since ? { completedAt: { gte: since } } : {}),
        ...(domainSlug !== "all" ? { domain: { slug: domainSlug } } : {}),
      },
      select: {
        score: true,
        questionCount: true,
        percentage: true,
        user: {
          select: {
            id: true,
            name: true,
            collegeName: true,
            image: true,
          },
        },
      },
    });

    const userMap = new Map<
      string,
      {
        userId: string;
        name: string;
        collegeName: string;
        image: string | null;
        attempts: number;
        totalPoints: number;
        totalQuestions: number;
        percentageSum: number;
      }
    >();

    for (const a of attempts) {
      const curr = userMap.get(a.user.id) ?? {
        userId: a.user.id,
        name: a.user.name,
        collegeName: a.user.collegeName,
        image: a.user.image,
        attempts: 0,
        totalPoints: 0,
        totalQuestions: 0,
        percentageSum: 0,
      };
      curr.attempts += 1;
      curr.totalPoints += a.score;
      curr.totalQuestions += a.questionCount;
      curr.percentageSum += a.percentage;
      userMap.set(a.user.id, curr);
    }

    const leaderboard = Array.from(userMap.values())
      .map((u) => ({
        userId: u.userId,
        name: u.name,
        collegeName: u.collegeName || "Student",
        image: u.image,
        attempts: u.attempts,
        totalPoints: u.totalPoints,
        avgScore: Number((u.percentageSum / u.attempts).toFixed(1)),
      }))
      .sort((a, b) => b.totalPoints - a.totalPoints || b.avgScore - a.avgScore)
      .slice(0, 50)
      .map((entry, idx) => ({ rank: idx + 1, ...entry }));

    return NextResponse.json({ leaderboard });
  } catch (err) {
    console.error("GET /api/leaderboard error:", err);
    return NextResponse.json({ error: "Failed to load leaderboard" }, { status: 500 });
  }
}
