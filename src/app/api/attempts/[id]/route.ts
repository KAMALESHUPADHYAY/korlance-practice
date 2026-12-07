import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { id } = await context.params;

    const attempt = await prisma.attempt.findUnique({
      where: { id },
      include: {
        domain: true,
        answers: {
          orderBy: { orderIndex: "asc" },
          include: {
            question: true,
          },
        },
      },
    });

    if (!attempt) {
      return NextResponse.json({ error: "Practice session not found" }, { status: 404 });
    }

    if (attempt.userId !== session.user.id && session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const bookmarks = await prisma.bookmark.findMany({
      where: {
        userId: attempt.userId,
        questionId: { in: attempt.answers.map((a) => a.questionId) },
      },
      select: { questionId: true },
    });
    const bookmarkedSet = new Set(bookmarks.map((b) => b.questionId));

    const isCompleted = attempt.status === "COMPLETED";

    const questions = attempt.answers.map((ans) => {
      const rawOptions = ans.question.options as string[];
      const optionOrder = ans.optionOrder as number[];
      const shuffledOptions = optionOrder.map((origIdx) => rawOptions[origIdx]);
      const isAnswered = ans.selectedShuffledIndex !== null || ans.isSkipped;

      // Never leak correctShuffledIndex or explanation before the student answers or completes
      const revealAnswer = isCompleted || isAnswered;
      const correctShuffledIndex = revealAnswer
        ? optionOrder.indexOf(ans.question.correctIndex)
        : undefined;

      return {
        attemptAnswerId: ans.id,
        questionId: ans.questionId,
        orderIndex: ans.orderIndex,
        questionText: ans.question.questionText,
        options: shuffledOptions,
        difficulty: ans.question.difficulty,
        topic: ans.question.topic,
        isBookmarked: bookmarkedSet.has(ans.questionId),
        answered: isAnswered,
        selectedShuffledIndex: ans.selectedShuffledIndex,
        isSkipped: ans.isSkipped,
        isCorrect: revealAnswer ? ans.isCorrect : undefined,
        correctShuffledIndex,
        explanation: revealAnswer ? ans.question.explanation : undefined,
        timeSpentSec: ans.timeSpentSec,
      };
    });

    // Build topic breakdown if completed
    const topicBreakdown: Array<{
      topic: string;
      total: number;
      correct: number;
      wrong: number;
      skipped: number;
      accuracy: number;
    }> = [];

    if (isCompleted) {
      const map = new Map<string, { total: number; correct: number; wrong: number; skipped: number }>();
      for (const ans of attempt.answers) {
        const t = ans.question.topic;
        const curr = map.get(t) ?? { total: 0, correct: 0, wrong: 0, skipped: 0 };
        curr.total += 1;
        if (ans.isSkipped || ans.selectedShuffledIndex === null) curr.skipped += 1;
        else if (ans.isCorrect) curr.correct += 1;
        else curr.wrong += 1;
        map.set(t, curr);
      }
      for (const [topic, stats] of map.entries()) {
        topicBreakdown.push({
          topic,
          ...stats,
          accuracy: stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0,
        });
      }
      topicBreakdown.sort((a, b) => a.accuracy - b.accuracy);
    }

    return NextResponse.json({
      attempt: {
        id: attempt.id,
        status: attempt.status,
        questionCount: attempt.questionCount,
        score: attempt.score,
        correctCount: attempt.correctCount,
        wrongCount: attempt.wrongCount,
        skippedCount: attempt.skippedCount,
        percentage: attempt.percentage,
        timedMode: attempt.timedMode,
        timeLimitSec: attempt.timeLimitSec,
        timeTakenSec: attempt.timeTakenSec,
        startedAt: attempt.startedAt,
        completedAt: attempt.completedAt,
        domain: {
          id: attempt.domain.id,
          slug: attempt.domain.slug,
          name: attempt.domain.name,
          gradient: attempt.domain.gradient,
          accentColor: attempt.domain.accentColor,
        },
      },
      questions,
      topicBreakdown,
    });
  } catch (err) {
    console.error("GET /api/attempts/[id] error:", err);
    return NextResponse.json({ error: "Failed to load practice session" }, { status: 500 });
  }
}
