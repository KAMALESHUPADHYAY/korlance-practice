import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { shuffleArray } from "@/lib/utils";

const startSchema = z.object({
  domainSlug: z.string().min(1),
  questionCount: z.union([z.literal(10), z.literal(20), z.literal(30)]),
  timedMode: z.boolean().optional().default(false),
});

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = startSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid session parameters" },
        { status: 400 }
      );
    }

    const { domainSlug, questionCount, timedMode } = parsed.data;
    const userId = session.user.id;

    const domain = await prisma.domain.findUnique({
      where: { slug: domainSlug },
    });
    if (!domain) {
      return NextResponse.json({ error: "Domain not found" }, { status: 404 });
    }

    const allQuestions = await prisma.question.findMany({
      where: { domainId: domain.id },
      select: { id: true },
    });

    if (allQuestions.length === 0) {
      return NextResponse.json(
        { error: "No questions available in this domain yet." },
        { status: 400 }
      );
    }

    const effectiveCount = Math.min(questionCount, allQuestions.length);

    const result = await prisma.$transaction(async (tx) => {
      const seenRows = await tx.seenQuestion.findMany({
        where: { userId, domainId: domain.id },
        select: { questionId: true },
      });

      const seenSet = new Set(seenRows.map((r) => r.questionId));
      const allIds = allQuestions.map((q) => q.id);
      const unseenIds = allIds.filter((id) => !seenSet.has(id));

      let selectedIds: string[] = [];
      let cycleReset = false;

      if (unseenIds.length === 0) {
        // Exhausted all 200 questions -> reset cycle and start fresh
        cycleReset = true;
        await tx.seenQuestion.deleteMany({
          where: { userId, domainId: domain.id },
        });
        selectedIds = shuffleArray(allIds).slice(0, effectiveCount);
        await tx.seenQuestion.createMany({
          data: selectedIds.map((questionId) => ({
            userId,
            domainId: domain.id,
            questionId,
          })),
          skipDuplicates: true,
        });
      } else if (unseenIds.length >= effectiveCount) {
        selectedIds = shuffleArray(unseenIds).slice(0, effectiveCount);
        await tx.seenQuestion.createMany({
          data: selectedIds.map((questionId) => ({
            userId,
            domainId: domain.id,
            questionId,
          })),
          skipDuplicates: true,
        });
      } else {
        // Serve remaining unseen first, then reset cycle and fill remainder
        cycleReset = true;
        const firstPart = shuffleArray(unseenIds);
        const firstSet = new Set(firstPart);
        const remainingNeeded = effectiveCount - firstPart.length;
        const poolForNewCycle = allIds.filter((id) => !firstSet.has(id));
        const secondPart = shuffleArray(poolForNewCycle).slice(0, remainingNeeded);

        selectedIds = [...firstPart, ...secondPart];

        await tx.seenQuestion.deleteMany({
          where: { userId, domainId: domain.id },
        });
        await tx.seenQuestion.createMany({
          data: secondPart.map((questionId) => ({
            userId,
            domainId: domain.id,
            questionId,
          })),
          skipDuplicates: true,
        });
      }

      const attempt = await tx.attempt.create({
        data: {
          userId,
          domainId: domain.id,
          questionCount: selectedIds.length,
          timedMode,
          timeLimitSec: timedMode ? selectedIds.length * 60 : null,
          status: "IN_PROGRESS",
        },
      });

      await tx.attemptAnswer.createMany({
        data: selectedIds.map((questionId, idx) => ({
          attemptId: attempt.id,
          questionId,
          orderIndex: idx,
          optionOrder: shuffleArray([0, 1, 2, 3]),
        })),
      });

      await tx.user.update({
        where: { id: userId },
        data: { lastActiveAt: new Date() },
      });

      return { attemptId: attempt.id, cycleReset };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    console.error("POST /api/attempts/start error:", err);
    return NextResponse.json({ error: "Failed to start practice session" }, { status: 500 });
  }
}
