import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const bookmarks = await prisma.bookmark.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      include: {
        question: {
          include: {
            domain: { select: { name: true, slug: true, gradient: true } },
          },
        },
      },
    });

    return NextResponse.json({
      bookmarks: bookmarks.map((b) => ({
        id: b.id,
        questionId: b.questionId,
        createdAt: b.createdAt,
        domainName: b.question.domain.name,
        domainSlug: b.question.domain.slug,
        questionText: b.question.questionText,
        options: b.question.options as string[],
        correctIndex: b.question.correctIndex,
        explanation: b.question.explanation,
        difficulty: b.question.difficulty,
        topic: b.question.topic,
      })),
    });
  } catch (err) {
    console.error("GET /api/bookmarks error:", err);
    return NextResponse.json({ error: "Failed to load bookmarks" }, { status: 500 });
  }
}
