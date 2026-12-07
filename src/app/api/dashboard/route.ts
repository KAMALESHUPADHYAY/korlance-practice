import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function computeStreak(dates: Date[]): number {
  if (dates.length === 0) return 0;
  const dayStrings = Array.from(
    new Set(
      dates.map((d) => {
        const iso = d.toISOString().slice(0, 10);
        return iso;
      })
    )
  ).sort((a, b) => (a > b ? -1 : 1));

  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

  if (dayStrings[0] !== today && dayStrings[0] !== yesterday) {
    return 0;
  }

  let streak = 1;
  let current = new Date(dayStrings[0] + "T00:00:00Z");

  for (let i = 1; i < dayStrings.length; i++) {
    const prevExpected = new Date(current.getTime() - 86400000).toISOString().slice(0, 10);
    if (dayStrings[i] === prevExpected) {
      streak++;
      current = new Date(dayStrings[i] + "T00:00:00Z");
    } else {
      break;
    }
  }
  return streak;
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const userId = session.user.id;

    const [domains, completedAttempts, seenGrouped, bookmarkCount, answerStats] = await Promise.all([
      prisma.domain.findMany({
        orderBy: { sortOrder: "asc" },
        include: { _count: { select: { questions: true } } },
      }),
      prisma.attempt.findMany({
        where: { userId, status: "COMPLETED" },
        orderBy: { completedAt: "desc" },
        include: {
          domain: {
            select: { name: true, slug: true, accentColor: true, gradient: true },
          },
        },
      }),
      prisma.seenQuestion.groupBy({
        by: ["domainId"],
        where: { userId },
        _count: { _all: true },
      }),
      prisma.bookmark.count({ where: { userId } }),
      prisma.attemptAnswer.findMany({
        where: {
          attempt: { userId, status: "COMPLETED" },
        },
        select: {
          isCorrect: true,
          isSkipped: true,
          question: {
            select: {
              topic: true,
              domain: { select: { name: true, slug: true } },
            },
          },
        },
      }),
    ]);

    const seenMap = new Map(seenGrouped.map((s) => [s.domainId, s._count._all]));

    const totalAttempts = completedAttempts.length;
    const avgScore =
      totalAttempts > 0
        ? Number(
            (
              completedAttempts.reduce((acc, a) => acc + a.percentage, 0) / totalAttempts
            ).toFixed(1)
          )
        : 0;
    const bestScore =
      totalAttempts > 0
        ? Math.max(...completedAttempts.map((a) => a.percentage))
        : 0;

    const streak = computeStreak(
      completedAttempts
        .map((a) => a.completedAt)
        .filter((d): d is Date => Boolean(d))
    );

    const domainProgress = domains.map((d) => {
      const domainAttempts = completedAttempts.filter((a) => a.domainId === d.id);
      const avgDomainScore =
        domainAttempts.length > 0
          ? Number(
              (
                domainAttempts.reduce((acc, a) => acc + a.percentage, 0) /
                domainAttempts.length
              ).toFixed(1)
            )
          : 0;

      return {
        id: d.id,
        slug: d.slug,
        name: d.name,
        gradient: d.gradient,
        accentColor: d.accentColor,
        totalQuestions: d._count.questions,
        seenCount: seenMap.get(d.id) ?? 0,
        attempts: domainAttempts.length,
        avgScore: avgDomainScore,
      };
    });

    // Score trend (chronological last 20 attempts)
    const scoreTrend = [...completedAttempts]
      .slice(0, 20)
      .reverse()
      .map((a, idx) => ({
        label: `#${idx + 1}`,
        date: a.completedAt ? a.completedAt.toISOString().slice(5, 10) : "",
        domain: a.domain.name,
        percentage: a.percentage,
        score: `${a.score}/${a.questionCount}`,
      }));

    // Domain performance chart (domains with >= 1 attempt)
    const domainPerformance = domainProgress
      .filter((d) => d.attempts > 0)
      .map((d) => ({
        domain: d.name,
        avgScore: d.avgScore,
        attempts: d.attempts,
      }));

    // Weak topics aggregation
    const topicMap = new Map<
      string,
      { topic: string; domainName: string; domainSlug: string; total: number; correct: number }
    >();
    for (const ans of answerStats) {
      const key = `${ans.question.domain.slug}::${ans.question.topic}`;
      const curr = topicMap.get(key) ?? {
        topic: ans.question.topic,
        domainName: ans.question.domain.name,
        domainSlug: ans.question.domain.slug,
        total: 0,
        correct: 0,
      };
      curr.total += 1;
      if (ans.isCorrect) curr.correct += 1;
      topicMap.set(key, curr);
    }

    const weakTopics = Array.from(topicMap.values())
      .map((t) => ({
        ...t,
        accuracy: Math.round((t.correct / t.total) * 100),
      }))
      .filter((t) => t.accuracy < 75)
      .sort((a, b) => a.accuracy - b.accuracy || b.total - a.total)
      .slice(0, 8);

    const history = completedAttempts.map((a) => ({
      id: a.id,
      date: a.completedAt ?? a.startedAt,
      domainName: a.domain.name,
      domainSlug: a.domain.slug,
      score: a.score,
      questionCount: a.questionCount,
      percentage: a.percentage,
      timeTakenSec: a.timeTakenSec,
      correctCount: a.correctCount,
      wrongCount: a.wrongCount,
      skippedCount: a.skippedCount,
    }));

    return NextResponse.json({
      stats: {
        totalAttempts,
        avgScore,
        bestScore,
        streak,
        bookmarkCount,
        totalSeenQuestions: Array.from(seenMap.values()).reduce((a, b) => a + b, 0),
      },
      domainProgress,
      scoreTrend,
      domainPerformance,
      weakTopics,
      history,
    });
  } catch (err) {
    console.error("GET /api/dashboard error:", err);
    return NextResponse.json({ error: "Failed to load dashboard" }, { status: 500 });
  }
}
