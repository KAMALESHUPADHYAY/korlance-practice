import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

const createQuestionSchema = z.object({
  domainSlug: z.string().min(1),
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

export async function GET(req: NextRequest) {
  try {
    const session = await requireAdminSession();
    if (!session) {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    const domainSlug = req.nextUrl.searchParams.get("domain") || "all";
    const difficulty = req.nextUrl.searchParams.get("difficulty") || "all";
    const search = (req.nextUrl.searchParams.get("search") || "").trim();
    const page = Math.max(1, Number(req.nextUrl.searchParams.get("page") || "1"));
    const limit = Math.min(50, Math.max(10, Number(req.nextUrl.searchParams.get("limit") || "20")));

    const where = {
      ...(domainSlug !== "all" ? { domain: { slug: domainSlug } } : {}),
      ...(difficulty !== "all" ? { difficulty } : {}),
      ...(search
        ? {
            OR: [
              { questionText: { contains: search, mode: "insensitive" as const } },
              { topic: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [total, questions, domains] = await Promise.all([
      prisma.question.count({ where }),
      prisma.question.findMany({
        where,
        include: { domain: { select: { slug: true, name: true } } },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.domain.findMany({
        orderBy: { sortOrder: "asc" },
        include: { _count: { select: { questions: true } } },
      }),
    ]);

    return NextResponse.json({
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      domains: domains.map((d) => ({
        id: d.id,
        slug: d.slug,
        name: d.name,
        questionCount: d._count.questions,
      })),
      questions: questions.map((q) => ({
        id: q.id,
        domainSlug: q.domain.slug,
        domainName: q.domain.name,
        questionText: q.questionText,
        options: q.options as string[],
        correctIndex: q.correctIndex,
        explanation: q.explanation,
        difficulty: q.difficulty,
        topic: q.topic,
      })),
    });
  } catch (err) {
    console.error("GET /api/admin/questions error:", err);
    return NextResponse.json({ error: "Failed to load questions" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAdminSession();
    if (!session) {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = createQuestionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid question payload" },
        { status: 400 }
      );
    }

    const domain = await prisma.domain.findUnique({
      where: { slug: parsed.data.domainSlug },
    });
    if (!domain) {
      return NextResponse.json({ error: "Domain not found" }, { status: 404 });
    }

    const created = await prisma.question.create({
      data: {
        domainId: domain.id,
        questionText: parsed.data.questionText,
        options: parsed.data.options,
        correctIndex: parsed.data.correctIndex,
        explanation: parsed.data.explanation,
        difficulty: parsed.data.difficulty,
        topic: parsed.data.topic,
      },
    });

    return NextResponse.json({ question: created }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/questions error:", err);
    return NextResponse.json(
      { error: "Failed to create question (may already exist in this domain)." },
      { status: 400 }
    );
  }
}
