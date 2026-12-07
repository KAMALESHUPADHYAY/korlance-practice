import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const [domainCount, questionCount] = await Promise.all([
      prisma.domain.count(),
      prisma.question.count(),
    ]);
    return NextResponse.json({ ok: true, domainCount, questionCount });
  } catch (err) {
    console.error("Health check error:", err);
    return NextResponse.json({ ok: false, error: "Database unavailable" }, { status: 500 });
  }
}
