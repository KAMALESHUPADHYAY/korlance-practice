import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const answerSchema = z.object({
  attemptAnswerId: z.string().min(1),
  selectedShuffledIndex: z.number().int().min(0).max(3).optional(),
  skip: z.boolean().optional().default(false),
  timeSpentSec: z.number().int().min(0).max(3600).optional().default(0),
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
    const body = await req.json();
    const parsed = answerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid answer payload" },
        { status: 400 }
      );
    }

    const { attemptAnswerId, selectedShuffledIndex, skip, timeSpentSec } = parsed.data;

    if (!skip && selectedShuffledIndex === undefined) {
      return NextResponse.json(
        { error: "Select an option or skip the question." },
        { status: 400 }
      );
    }

    const attemptAnswer = await prisma.attemptAnswer.findUnique({
      where: { id: attemptAnswerId },
      include: {
        attempt: true,
        question: true,
      },
    });

    if (!attemptAnswer || attemptAnswer.attemptId !== attemptId) {
      return NextResponse.json({ error: "Question entry not found" }, { status: 404 });
    }

    if (attemptAnswer.attempt.userId !== session.user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (attemptAnswer.attempt.status === "COMPLETED") {
      return NextResponse.json({ error: "Practice session already completed" }, { status: 400 });
    }

    const optionOrder = attemptAnswer.optionOrder as number[];
    const correctShuffledIndex = optionOrder.indexOf(attemptAnswer.question.correctIndex);

    // If already answered earlier, return the stored grading result without mutating
    if (attemptAnswer.selectedShuffledIndex !== null || attemptAnswer.isSkipped) {
      return NextResponse.json({
        alreadyAnswered: true,
        isSkipped: attemptAnswer.isSkipped,
        isCorrect: attemptAnswer.isCorrect,
        selectedShuffledIndex: attemptAnswer.selectedShuffledIndex,
        correctShuffledIndex,
        explanation: attemptAnswer.question.explanation,
      });
    }

    const isSkipped = Boolean(skip);
    const originalSelected =
      !isSkipped && selectedShuffledIndex !== undefined
        ? optionOrder[selectedShuffledIndex]
        : null;
    const isCorrect =
      !isSkipped && originalSelected !== null
        ? originalSelected === attemptAnswer.question.correctIndex
        : false;

    await prisma.$transaction([
      prisma.attemptAnswer.update({
        where: { id: attemptAnswerId },
        data: {
          selectedShuffledIndex: isSkipped ? null : selectedShuffledIndex,
          isSkipped,
          isCorrect,
          timeSpentSec,
          answeredAt: new Date(),
        },
      }),
      prisma.user.update({
        where: { id: session.user.id },
        data: { lastActiveAt: new Date() },
      }),
    ]);

    return NextResponse.json({
      isSkipped,
      isCorrect,
      selectedShuffledIndex: isSkipped ? null : selectedShuffledIndex,
      correctShuffledIndex,
      explanation: attemptAnswer.question.explanation,
    });
  } catch (err) {
    console.error("POST /api/attempts/[id]/answer error:", err);
    return NextResponse.json({ error: "Failed to submit answer" }, { status: 500 });
  }
}
