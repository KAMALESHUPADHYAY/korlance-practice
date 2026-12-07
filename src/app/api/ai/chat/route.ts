import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const chatSchema = z.object({
  message: z.string().trim().min(1, "Message cannot be empty").max(1500),
  questionId: z.string().optional(),
  attemptId: z.string().optional(),
  domainSlug: z.string().optional(),
});

export async function GET() {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json({ aiEnabled: false, messages: [] });
    }

    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const messages = await prisma.aiChat.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      take: 40,
    });

    return NextResponse.json({
      aiEnabled: true,
      messages: messages.reverse().map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        questionId: m.questionId,
        domainSlug: m.domainSlug,
        createdAt: m.createdAt,
      })),
    });
  } catch (err) {
    console.error("GET /api/ai/chat error:", err);
    return NextResponse.json({ error: "Failed to load AI chat history" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "AI assistant is disabled because GEMINI_API_KEY is not configured." },
        { status: 503 }
      );
    }

    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Please sign in to use Korlance AI." }, { status: 401 });
    }

    const body = await req.json();
    const parsed = chatSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid message" },
        { status: 400 }
      );
    }

    const userId = session.user.id;
    const { message, questionId, attemptId, domainSlug } = parsed.data;

    // DB-backed rate limit: max 30 messages/hour and 80/day per student
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [hourlyCount, dailyCount] = await Promise.all([
      prisma.aiChat.count({
        where: { userId, role: "user", createdAt: { gte: oneHourAgo } },
      }),
      prisma.aiChat.count({
        where: { userId, role: "user", createdAt: { gte: oneDayAgo } },
      }),
    ]);

    if (hourlyCount >= 30 || dailyCount >= 80) {
      return NextResponse.json(
        { error: "AI assistant is busy, please try again in a minute" },
        { status: 429 }
      );
    }

    // Build safe question context (question, options, correct answer, student's chosen answer)
    let contextBlock = "";
    let resolvedDomainSlug = domainSlug || null;

    if (questionId) {
      const question = await prisma.question.findUnique({
        where: { id: questionId },
        include: { domain: { select: { name: true, slug: true } } },
      });

      if (question) {
        resolvedDomainSlug = question.domain.slug;
        const options = question.options as string[];
        let canRevealAnswer = false;
        let studentChoiceText = "Not answered yet";
        let displayedOptions = options;

        if (attemptId) {
          const attemptAnswer = await prisma.attemptAnswer.findFirst({
            where: {
              attemptId,
              questionId,
              attempt: { userId },
            },
            include: { attempt: true },
          });

          if (attemptAnswer) {
            const order = attemptAnswer.optionOrder as number[];
            displayedOptions = order.map((idx) => options[idx]);
            const answered =
              attemptAnswer.selectedShuffledIndex !== null ||
              attemptAnswer.isSkipped ||
              attemptAnswer.attempt.status === "COMPLETED";

            canRevealAnswer = answered;
            if (attemptAnswer.selectedShuffledIndex !== null) {
              studentChoiceText = `${String.fromCharCode(65 + attemptAnswer.selectedShuffledIndex)}) ${
                displayedOptions[attemptAnswer.selectedShuffledIndex]
              }`;
            } else if (attemptAnswer.isSkipped) {
              studentChoiceText = "Skipped";
            }
          }
        } else {
          const completedAns = await prisma.attemptAnswer.findFirst({
            where: {
              questionId,
              attempt: { userId, status: "COMPLETED" },
            },
          });
          if (completedAns) canRevealAnswer = true;
        }

        const formattedOpts = displayedOptions
          .map((opt, idx) => `${String.fromCharCode(65 + idx)}) ${opt}`)
          .join("\n");

        if (canRevealAnswer) {
          const correctText = options[question.correctIndex];
          contextBlock = `\n[Current Question Context]
Domain: ${question.domain.name} | Topic: ${question.topic} | Difficulty: ${question.difficulty}
Question: ${question.questionText}
Options:
${formattedOpts}
Student's Chosen Answer: ${studentChoiceText}
Correct Answer: ${correctText}
Official Explanation: ${question.explanation}`;
        } else {
          contextBlock = `\n[Active Unanswered Question Context]
Domain: ${question.domain.name} | Topic: ${question.topic} | Difficulty: ${question.difficulty}
Question: ${question.questionText}
Options:
${formattedOpts}
IMPORTANT SECURITY RULE: The student has NOT submitted an answer to this question yet. Explain the underlying concept or give a helpful nudge, but DO NOT reveal which option letter or text is the correct answer.`;
        }
      }
    } else if (domainSlug) {
      contextBlock = `\n[Context] Student is currently browsing domain: ${domainSlug}.`;
    }

    // Load last 6 messages for conversational continuity, ensuring valid alternating Gemini contents starting with user
    const recentHistory = await prisma.aiChat.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 6,
    });

    const orderedHistory = recentHistory.reverse();
    while (orderedHistory.length > 0 && orderedHistory[0].role !== "user") {
      orderedHistory.shift();
    }

    const geminiContents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> = [];
    for (const m of orderedHistory) {
      const role = m.role === "assistant" ? "model" : "user";
      const prev = geminiContents[geminiContents.length - 1];
      if (prev && prev.role === role) {
        prev.parts[0].text += `\n${m.content}`;
      } else {
        geminiContents.push({ role, parts: [{ text: m.content }] });
      }
    }

    const lastMsg = geminiContents[geminiContents.length - 1];
    if (lastMsg && lastMsg.role === "user") {
      lastMsg.parts[0].text += `\n${message}`;
    } else {
      geminiContents.push({ role: "user", parts: [{ text: message }] });
    }

    const systemPrompt = `You are Korlance AI, a warm, encouraging, crystal-clear tutor for "Korlance Practice" (motto: "Practice Daily. Become Unstoppable.").
Guidelines:
- Keep explanations short, simple, and student-friendly (typically 3-6 concise sentences or bullet points).
- Always include a concrete, relatable real-world or code example when explaining a concept.
- If the student made a mistake on an answered question, kindly explain why their chosen option is wrong and why the right answer works.
- Never overwhelm with jargon without explaining it simply.${contextBlock}`;

    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent`;

    const geminiRes = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemPrompt }],
        },
        contents: geminiContents,
        generationConfig: {
          maxOutputTokens: 450,
          temperature: 0.4,
        },
      }),
    });

    if (!geminiRes.ok) {
      const errBody = await geminiRes.text().catch(() => "");
      console.error(`Gemini API error (${geminiRes.status}):`, errBody.slice(0, 300));
      if (
        geminiRes.status === 429 ||
        errBody.includes("RESOURCE_EXHAUSTED") ||
        errBody.toLowerCase().includes("quota")
      ) {
        return NextResponse.json(
          { error: "AI assistant is busy, please try again in a minute" },
          { status: 429 }
        );
      }
      return NextResponse.json(
        { error: "AI assistant is busy, please try again in a minute" },
        { status: 502 }
      );
    }

    const geminiData = await geminiRes.json();
    const parts = geminiData?.candidates?.[0]?.content?.parts as
      | Array<{ text?: string }>
      | undefined;
    const replyText =
      parts
        ?.map((p) => p.text || "")
        .join("\n")
        .trim() || "I'm here to help! Could you rephrase your question?";

    const tokensUsed = Number(geminiData?.usageMetadata?.totalTokenCount ?? 0);

    await prisma.aiChat.createMany({
      data: [
        {
          userId,
          questionId: questionId || null,
          attemptId: attemptId || null,
          domainSlug: resolvedDomainSlug,
          role: "user",
          content: message,
          tokensUsed: 0,
        },
        {
          userId,
          questionId: questionId || null,
          attemptId: attemptId || null,
          domainSlug: resolvedDomainSlug,
          role: "assistant",
          content: replyText,
          tokensUsed,
        },
      ],
    });

    return NextResponse.json({
      reply: replyText,
      remainingHourly: Math.max(0, 29 - hourlyCount),
    });
  } catch (err) {
    console.error("POST /api/ai/chat error:", err);
    return NextResponse.json(
      { error: "AI assistant is busy, please try again in a minute" },
      { status: 500 }
    );
  }
}
