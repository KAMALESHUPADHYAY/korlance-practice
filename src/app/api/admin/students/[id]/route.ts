import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAdminSession();
    if (!session) {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    const { id } = await context.params;

    const student = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        collegeName: true,
        phone: true,
        image: true,
        role: true,
        lastActiveAt: true,
        createdAt: true,
      },
    });

    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    const [attempts, seenGrouped, aiChats] = await Promise.all([
      prisma.attempt.findMany({
        where: { userId: id, status: "COMPLETED" },
        orderBy: { completedAt: "desc" },
        include: {
          domain: { select: { name: true, slug: true } },
        },
      }),
      prisma.seenQuestion.groupBy({
        by: ["domainId"],
        where: { userId: id },
        _count: { _all: true },
      }),
      prisma.aiChat.findMany({
        where: { userId: id },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
    ]);

    const domains = await prisma.domain.findMany({ orderBy: { sortOrder: "asc" } });
    const seenMap = new Map(seenGrouped.map((s) => [s.domainId, s._count._all]));

    const domainProgress = domains.map((d) => ({
      name: d.name,
      slug: d.slug,
      seenCount: seenMap.get(d.id) ?? 0,
    }));

    const avgScore =
      attempts.length > 0
        ? Number((attempts.reduce((s, a) => s + a.percentage, 0) / attempts.length).toFixed(1))
        : 0;

    return NextResponse.json({
      student,
      stats: {
        totalAttempts: attempts.length,
        avgScore,
        bestScore: attempts.length > 0 ? Math.max(...attempts.map((a) => a.percentage)) : 0,
        aiMessages: aiChats.filter((c) => c.role === "user").length,
        aiTokens: aiChats.reduce((s, c) => s + c.tokensUsed, 0),
      },
      domainProgress,
      attempts: attempts.map((a) => ({
        id: a.id,
        domainName: a.domain.name,
        domainSlug: a.domain.slug,
        score: a.score,
        questionCount: a.questionCount,
        percentage: a.percentage,
        timeTakenSec: a.timeTakenSec,
        completedAt: a.completedAt,
      })),
      aiChats: aiChats.reverse().map((c) => ({
        id: c.id,
        role: c.role,
        content: c.content,
        domainSlug: c.domainSlug,
        tokensUsed: c.tokensUsed,
        createdAt: c.createdAt,
      })),
    });
  } catch (err) {
    console.error("GET /api/admin/students/[id] error:", err);
    return NextResponse.json({ error: "Failed to load student details" }, { status: 500 });
  }
}
