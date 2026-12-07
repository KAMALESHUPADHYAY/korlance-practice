import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

const importRowSchema = z.object({
  questionText: z.string().trim().min(10),
  options: z.tuple([
    z.string().trim().min(1),
    z.string().trim().min(1),
    z.string().trim().min(1),
    z.string().trim().min(1),
  ]),
  correctIndex: z.number().int().min(0).max(3),
  explanation: z.string().trim().min(10),
  difficulty: z.enum(["Easy", "Medium", "Hard"]),
  topic: z.string().trim().min(2),
});

const importPayloadSchema = z.object({
  domainSlug: z.string().min(1),
  questions: z.array(importRowSchema).min(1).max(500),
});

export async function POST(req: NextRequest) {
  try {
    const session = await requireAdminSession();
    if (!session) {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = importPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid CSV import format" },
        { status: 400 }
      );
    }

    const domain = await prisma.domain.findUnique({
      where: { slug: parsed.data.domainSlug },
    });
    if (!domain) {
      return NextResponse.json({ error: "Domain not found" }, { status: 404 });
    }

    const result = await prisma.question.createMany({
      data: parsed.data.questions.map((q) => ({
        domainId: domain.id,
        questionText: q.questionText,
        options: q.options,
        correctIndex: q.correctIndex,
        explanation: q.explanation,
        difficulty: q.difficulty,
        topic: q.topic,
      })),
      skipDuplicates: true,
    });

    return NextResponse.json({
      imported: result.count,
      submitted: parsed.data.questions.length,
    });
  } catch (err) {
    console.error("POST /api/admin/questions/import error:", err);
    return NextResponse.json({ error: "Failed to import questions" }, { status: 500 });
  }
}
