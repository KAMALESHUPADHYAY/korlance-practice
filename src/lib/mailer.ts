import nodemailer from "nodemailer";

function getTransporter() {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    service: "gmail",
    auth: {
      user,
      pass,
    },
  });
}

export function isSmtpConfigured(): boolean {
  return Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
}

export async function sendOtpEmail(toEmail: string, code: string) {
  const transporter = getTransporter();
  if (!transporter) {
    console.log(`[DEV OTP] Email: ${toEmail} | Code: ${code}`);
    return { sent: false, previewMode: true };
  }

  await transporter.sendMail({
    from: `"Korlance Practice" <${process.env.GMAIL_USER}>`,
    to: toEmail,
    subject: `${code} is your Korlance Practice login code`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 16px;">
        <div style="background: linear-gradient(135deg, #2563eb, #4f46e5, #7c3aed); padding: 20px; border-radius: 12px; color: white; text-align: center;">
          <h1 style="margin: 0; font-size: 22px; letter-spacing: 0.5px;">KORLANCE PRACTICE</h1>
          <p style="margin: 6px 0 0; font-size: 13px; opacity: 0.9;">Practice Daily. Become Unstoppable.</p>
        </div>
        <div style="padding: 24px 8px;">
          <p style="color: #1f2937; font-size: 15px;">Hello Learner,</p>
          <p style="color: #4b5563; font-size: 14px;">Use this 6-digit verification code to sign in to Korlance Practice. It expires in 10 minutes.</p>
          <div style="margin: 24px 0; text-align: center;">
            <span style="display: inline-block; font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #4f46e5; background: #eef2ff; padding: 14px 24px; border-radius: 12px; border: 1px solid #c7d2fe;">
              ${code}
            </span>
          </div>
          <p style="color: #6b7280; font-size: 12px;">If you did not request this code, you can safely ignore this email.</p>
        </div>
      </div>
    `,
  });

  return { sent: true, previewMode: false };
}

export async function sendPracticeResultEmail(params: {
  toEmail: string;
  studentName: string;
  domainName: string;
  score: number;
  total: number;
  percentage: number;
  timeTakenFormatted: string;
  reviewUrl: string;
}) {
  const transporter = getTransporter();
  if (!transporter) return { sent: false };

  await transporter.sendMail({
    from: `"Korlance Practice" <${process.env.GMAIL_USER}>`,
    to: params.toEmail,
    subject: `Your ${params.domainName} Practice Result: ${params.score}/${params.total} (${params.percentage.toFixed(0)}%)`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 16px;">
        <div style="background: linear-gradient(135deg, #2563eb, #4f46e5, #7c3aed); padding: 20px; border-radius: 12px; color: white;">
          <h2 style="margin: 0; font-size: 20px;">Korlance Practice Report</h2>
          <p style="margin: 4px 0 0; font-size: 13px; opacity: 0.9;">${params.domainName}</p>
        </div>
        <div style="padding: 20px 6px;">
          <p style="color: #111827; font-size: 15px;">Great job showing up today, <strong>${params.studentName}</strong>!</p>
          <div style="display: flex; gap: 12px; margin: 16px 0; background: #f8fafc; padding: 16px; border-radius: 12px;">
            <div>
              <div style="font-size: 12px; color: #64748b;">Score</div>
              <div style="font-size: 22px; font-weight: 700; color: #4f46e5;">${params.score} / ${params.total}</div>
            </div>
            <div style="margin-left: 24px;">
              <div style="font-size: 12px; color: #64748b;">Accuracy</div>
              <div style="font-size: 22px; font-weight: 700; color: #059669;">${params.percentage.toFixed(1)}%</div>
            </div>
            <div style="margin-left: 24px;">
              <div style="font-size: 12px; color: #64748b;">Time Taken</div>
              <div style="font-size: 22px; font-weight: 700; color: #1e293b;">${params.timeTakenFormatted}</div>
            </div>
          </div>
          <p style="margin: 20px 0;">
            <a href="${params.reviewUrl}" style="display: inline-block; background: #4f46e5; color: white; text-decoration: none; padding: 12px 20px; border-radius: 10px; font-weight: 600;">
              Review Answers & Explanations
            </a>
          </p>
          <p style="color: #6b7280; font-size: 12px;">Consistency beats talent. Practice daily with Korlance!</p>
        </div>
      </div>
    `,
  });

  return { sent: true };
}
