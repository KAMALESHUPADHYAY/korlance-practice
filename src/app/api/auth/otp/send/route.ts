import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashOtpCode } from "@/lib/auth";
import { sendOtpEmail } from "@/lib/mailer";

const sendOtpSchema = z.object({
  email: z.string().email("Please enter a valid Gmail or email address."),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = sendOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid email" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();

    // Rate limit: max 5 OTP requests in last 15 minutes
    const fifteenMinAgo = new Date(Date.now() - 15 * 60 * 1000);
    const recentCount = await prisma.otpToken.count({
      where: {
        email,
        createdAt: { gte: fifteenMinAgo },
      },
    });

    if (recentCount >= 5) {
      return NextResponse.json(
        { error: "Too many OTP requests. Please wait 15 minutes and try again." },
        { status: 429 }
      );
    }

    const code = String(crypto.randomInt(100000, 999999));
    const codeHash = hashOtpCode(email, code);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await prisma.otpToken.create({
      data: {
        email,
        codeHash,
        expiresAt,
      },
    });

    const mailResult = await sendOtpEmail(email, code);
    const existingUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, collegeName: true },
    });

    return NextResponse.json({
      ok: true,
      isExistingUser: Boolean(existingUser && existingUser.collegeName),
      existingName: existingUser?.name ?? "",
      existingCollege: existingUser?.collegeName ?? "",
      smtpConfigured: mailResult.sent,
      // Only expose dev preview code in local non-production when SMTP is not configured
      devOtp: !mailResult.sent && process.env.NODE_ENV !== "production" ? code : undefined,
      message: mailResult.sent
        ? "6-digit verification code sent to your email."
        : "SMTP is not configured yet. Check server logs or configure GMAIL_USER and GMAIL_APP_PASSWORD.",
    });
  } catch (err) {
    console.error("Send OTP error:", err);
    return NextResponse.json({ error: "Failed to send OTP." }, { status: 500 });
  }
}
