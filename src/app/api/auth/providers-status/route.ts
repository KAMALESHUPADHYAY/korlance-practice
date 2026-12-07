import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    googleEnabled: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    smtpEnabled: Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD),
    adminPasscodeEnabled: Boolean(process.env.ADMIN_PASSCODE),
    aiEnabled: Boolean(process.env.GEMINI_API_KEY),
  });
}
