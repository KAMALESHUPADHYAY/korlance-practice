import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const userId = session?.user?.id;

    const domains = await prisma.domain.findMany({
      orderBy: { sortOrder: "asc" },
      include: {
        _count: {
          select: { questions: true },
        },
      },
    });

    let seenByDomain = new Map<string, number>();
    let attemptsByDomain = new Map<string, number>();

    if (userId) {
      const [seenGrouped, attemptsGrouped] = await Promise.all([
        prisma.seenQuestion.groupBy({
          by: ["domainId"],
          where: { userId },
          _count: { _all: true },
        }),
        prisma.attempt.groupBy({
          by: ["domainId"],
          where: { userId, status: "COMPLETED" },
          _count: { _all: true },
        }),
      ]);

      seenByDomain = new Map(seenGrouped.map((s) => [s.domainId, s._count._all]));
      attemptsByDomain = new Map(attemptsGrouped.map((a) => [a.domainId, a._count._all]));
    }

    const data = domains.map((d) => ({
      id: d.id,
      slug: d.slug,
      name: d.name,
      description: d.description,
      icon: d.icon,
      gradient: d.gradient,
      accentColor: d.accentColor,
      questionCount: d._count.questions,
      seenCount: seenByDomain.get(d.id) ?? 0,
      completedAttempts: attemptsByDomain.get(d.id) ?? 0,
    }));

    return NextResponse.json({ domains: data });
  } catch (err) {
    console.error("GET /api/domains error:", err);
    return NextResponse.json({ error: "Failed to load domains" }, { status: 500 });
  }
}
