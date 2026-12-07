import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDuration } from "@/lib/utils";
import { sendPracticeResultEmail } from "@/lib/mailer";

const completeSchema = z.object({
  timeTakenSec: z.number().int().min(0).max(86400).optional(),
  sendEmail: z.boolean().optional().default(false),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { id: attemptId } = await context.params;
    const body = await req.json().catch(() => ({}));
    const parsed = completeSchema.safeParse(body);
    const clientTimeTaken = parsed.success ? parsed.data.timeTakenSec : undefined;
    const sendEmail = parsed.success ? parsed.data.sendEmail : false;

    const attempt = await prisma.attempt.findUnique({
      where: { id: attemptId },
      include: {
        domain: true,
        user: true,
        answers: {
          orderBy: { orderIndex: "asc" },
          include: { question: true },
        },
      },
    });

    if (!attempt) {
      return NextResponse.json({ error: "Practice session not found" }, { status: 404 });
    }

    if (attempt.userId !== session.user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (attempt.status === "COMPLETED") {
      return NextResponse.json({ attemptId: attempt.id, alreadyCompleted: true });
    }

    // Mark remaining unanswered items as skipped
    const unansweredIds = attempt.answers
      .filter((a) => a.selectedShuffledIndex === null && !a.isSkipped)
      .map((a) => a.id);

    if (unansweredIds.length > 0) {
      await prisma.attemptAnswer.updateMany({
        where: { id: { in: unansweredIds } },
        data: { isSkipped: true, isCorrect: false, answeredAt: new Date() },
      });
    }

    const refreshedAnswers = await prisma.attemptAnswer.findMany({
      where: { attemptId },
    });

    let correctCount = 0;
    let wrongCount = 0;
    let skippedCount = 0;

    for (const ans of refreshedAnswers) {
      if (ans.isSkipped || ans.selectedShuffledIndex === null) skippedCount++;
      else if (ans.isCorrect) correctCount++;
      else wrongCount++;
    }

    const total = refreshedAnswers.length || attempt.questionCount;
    const percentage = total > 0 ? Number(((correctCount / total) * 100).toFixed(1)) : 0;
    const elapsedServer = Math.max(
      1,
      Math.round((Date.now() - attempt.startedAt.getTime()) / 1000)
    );
    const timeTakenSec = clientTimeTaken ?? elapsedServer;

    const updated = await prisma.attempt.update({
      where: { id: attemptId },
      data: {
        status: "COMPLETED",
        score: correctCount,
        correctCount,
        wrongCount,
        skippedCount,
        percentage,
        timeTakenSec,
        completedAt: new Date(),
      },
    });

    await prisma.user.update({
      where: { id: session.user.id },
      data: { lastActiveAt: new Date() },
    });

    if (sendEmail && attempt.user.email) {
      const origin = process.env.NEXTAUTH_URL || req.nextUrl.origin;
      sendPracticeResultEmail({
        toEmail: attempt.user.email,
        studentName: attempt.user.name,
        domainName: attempt.domain.name,
        score: correctCount,
        total,
        percentage,
        timeTakenFormatted: formatDuration(timeTakenSec),
        reviewUrl: `${origin}/attempts/${attempt.id}/review`,
      }).catch((err) => console.warn("Optional result email failed:", err));
    }

    return NextResponse.json({
      attemptId: updated.id,
      score: updated.score,
      correctCount: updated.correctCount,
      wrongCount: updated.wrongCount,
      skippedCount: updated.skippedCount,
      percentage: updated.percentage,
      timeTakenSec: updated.timeTakenSec,
    });
  } catch (err) {
    console.error("POST /api/attempts/[id]/complete error:", err);
    return NextResponse.json({ error: "Failed to complete practice session" }, { status: 500 });
  }
}
