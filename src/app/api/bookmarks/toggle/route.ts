import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const toggleSchema = z.object({
  questionId: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = toggleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid questionId" }, { status: 400 });
    }

    const { questionId } = parsed.data;
    const userId = session.user.id;

    const existing = await prisma.bookmark.findUnique({
      where: { userId_questionId: { userId, questionId } },
    });

    if (existing) {
      await prisma.bookmark.delete({ where: { id: existing.id } });
      return NextResponse.json({ bookmarked: false });
    }

    await prisma.bookmark.create({
      data: { userId, questionId },
    });
    return NextResponse.json({ bookmarked: true });
  } catch (err) {
    console.error("POST /api/bookmarks/toggle error:", err);
    return NextResponse.json({ error: "Failed to update bookmark" }, { status: 500 });
  }
}
