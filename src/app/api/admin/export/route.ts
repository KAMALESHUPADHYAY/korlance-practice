import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { requireAdminSession } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

function escapeCsv(val: unknown): string {
  const s = String(val ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function GET(req: NextRequest) {
  try {
    const session = await requireAdminSession();
    if (!session) {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    const format = req.nextUrl.searchParams.get("format") === "xlsx" ? "xlsx" : "csv";

    const [users, attempts, aiChats] = await Promise.all([
      prisma.user.findMany({ orderBy: { lastActiveAt: "desc" } }),
      prisma.attempt.findMany({
        where: { status: "COMPLETED" },
        include: { domain: { select: { name: true } } },
        orderBy: { completedAt: "desc" },
      }),
      prisma.aiChat.groupBy({
        by: ["userId"],
        where: { role: "user" },
        _count: { _all: true },
      }),
    ]);

    const aiMap = new Map(aiChats.map((c) => [c.userId, c._count._all]));

    const studentRows = users.map((u) => {
      const ua = attempts.filter((a) => a.userId === u.id);
      const domains = Array.from(new Set(ua.map((a) => a.domain.name))).join("; ");
      const avg =
        ua.length > 0
          ? Number((ua.reduce((s, a) => s + a.percentage, 0) / ua.length).toFixed(1))
          : 0;
      return {
        Name: u.name,
        Email: u.email,
        College: u.collegeName || "",
        Phone: u.phone || "",
        DomainsPracticed: domains,
        Attempts: ua.length,
        AverageScorePercent: avg,
        AIChatQueries: aiMap.get(u.id) ?? 0,
        LastActive: u.lastActiveAt.toISOString(),
        JoinedAt: u.createdAt.toISOString(),
      };
    });

    if (format === "xlsx") {
      const wb = XLSX.utils.book_new();
      const wsStudents = XLSX.utils.json_to_sheet(studentRows);
      XLSX.utils.book_append_sheet(wb, wsStudents, "Students");

      const attemptRows = attempts.map((a) => {
        const user = users.find((u) => u.id === a.userId);
        return {
          StudentName: user?.name || "",
          Email: user?.email || "",
          College: user?.collegeName || "",
          Phone: user?.phone || "",
          Domain: a.domain.name,
          Score: a.score,
          TotalQuestions: a.questionCount,
          Percentage: a.percentage,
          TimeTakenSec: a.timeTakenSec,
          CompletedAt: a.completedAt?.toISOString() || "",
        };
      });
      const wsAttempts = XLSX.utils.json_to_sheet(attemptRows);
      XLSX.utils.book_append_sheet(wb, wsAttempts, "Attempts");

      const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
      return new NextResponse(new Uint8Array(buf), {
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": 'attachment; filename="korlance-students-report.xlsx"',
        },
      });
    }

    const headers = Object.keys(
      studentRows[0] ?? {
        Name: "",
        Email: "",
        College: "",
        Phone: "",
        DomainsPracticed: "",
        Attempts: 0,
        AverageScorePercent: 0,
        AIChatQueries: 0,
        LastActive: "",
        JoinedAt: "",
      }
    );

    const csvLines = [
      headers.join(","),
      ...studentRows.map((row) =>
        headers.map((h) => escapeCsv(row[h as keyof typeof row])).join(",")
      ),
    ];

    return new NextResponse(csvLines.join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="korlance-students-report.csv"',
      },
    });
  } catch (err) {
    console.error("GET /api/admin/export error:", err);
    return NextResponse.json({ error: "Failed to export data" }, { status: 500 });
  }
}
