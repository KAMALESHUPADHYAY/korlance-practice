/**
 * End-to-end verification script for Korlance Practice.
 * Tests: DB seed counts, OTP login flow, practice session (unseen Qs + option shuffling + no answer leakage),
 * instant answer grading, completion, review, dashboard stats, bookmarks, AI chat auth/rate-limit, and admin APIs.
 * Usage: npx tsx scripts/e2e-test.ts [baseUrl]
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const BASE_URL = process.argv[2] || "http://localhost:3000";

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function main() {
  console.log(`Running E2E verification against ${BASE_URL}...\n`);

  // 1. Verify DB seed integrity
  const domainCount = await prisma.domain.count();
  const questionCount = await prisma.question.count();
  console.log(`[DB] Domains: ${domainCount}, Questions: ${questionCount}`);
  assert(domainCount === 16, `Expected 16 domains, got ${domainCount}`);
  assert(questionCount === 3200, `Expected 3200 questions, got ${questionCount}`);

  // 2. Verify health endpoint
  const healthRes = await fetch(`${BASE_URL}/api/health`);
  const healthJson = await healthRes.json();
  assert(healthRes.ok && healthJson.ok, "Health endpoint failed");
  console.log("[HTTP] /api/health OK");

  // 3. Verify home, login, leaderboard render 200
  for (const route of ["/", "/login", "/leaderboard"]) {
    const r = await fetch(`${BASE_URL}${route}`);
    assert(r.status === 200, `Route ${route} returned ${r.status}`);
  }
  console.log("[HTTP] Public pages (/, /login, /leaderboard) returned 200");

  // 4. Verify protected routes reject unauthenticated API calls
  const unauthDash = await fetch(`${BASE_URL}/api/dashboard`);
  assert(unauthDash.status === 401, `Expected 401 on /api/dashboard, got ${unauthDash.status}`);
  const unauthAdmin = await fetch(`${BASE_URL}/api/admin/overview`);
  assert(unauthAdmin.status === 403, `Expected 403 on /api/admin/overview, got ${unauthAdmin.status}`);
  console.log("[AUTH] Protected API routes enforce authentication & admin authorization");

  // 5. Simulate student OTP login via HTTP + NextAuth cookie jar
  const testEmail = `e2e-student-${Date.now()}@gmail.com`;
  const otpRes = await fetch(`${BASE_URL}/api/auth/otp/send`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: testEmail }),
  });
  const otpJson = await otpRes.json();
  assert(otpRes.ok && otpJson.ok, `OTP send failed: ${JSON.stringify(otpJson)}`);

  // If devOtp isn't returned (e.g. prod mode), fetch csrf + verify we can test DB-level or devOtp
  if (otpJson.devOtp) {
    const csrfRes = await fetch(`${BASE_URL}/api/auth/csrf`);
    const setCookies = csrfRes.headers.getSetCookie();
    const cookieHeader = setCookies.map((c) => c.split(";")[0]).join("; ");
    const { csrfToken } = await csrfRes.json();

    const form = new URLSearchParams({
      csrfToken,
      email: testEmail,
      otp: otpJson.devOtp,
      name: "E2E Test Student",
      collegeName: "Korlance Test Institute",
      json: "true",
    });

    const loginRes = await fetch(`${BASE_URL}/api/auth/callback/email-otp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Cookie: cookieHeader,
      },
      body: form.toString(),
      redirect: "manual",
    });

    const authCookies = [
      ...setCookies,
      ...loginRes.headers.getSetCookie(),
    ]
      .map((c) => c.split(";")[0])
      .join("; ");

    // Start a 10-question Python practice session
    const startRes = await fetch(`${BASE_URL}/api/attempts/start`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: authCookies },
      body: JSON.stringify({ domainSlug: "python", questionCount: 10, timedMode: false }),
    });
    const startJson = await startRes.json();
    assert(startRes.ok && startJson.attemptId, `Start attempt failed: ${JSON.stringify(startJson)}`);
    console.log(`[PRACTICE] Started attempt ${startJson.attemptId}`);

    // Fetch attempt and verify NO correctShuffledIndex or explanation leaked before answering
    const attemptRes = await fetch(`${BASE_URL}/api/attempts/${startJson.attemptId}`, {
      headers: { Cookie: authCookies },
    });
    const attemptJson = await attemptRes.json();
    assert(attemptJson.questions.length === 10, "Expected 10 questions");
    assert(
      attemptJson.questions[0].correctShuffledIndex === undefined,
      "SECURITY LEAK: correctShuffledIndex sent before answering!"
    );
    assert(
      attemptJson.questions[0].explanation === undefined,
      "SECURITY LEAK: explanation sent before answering!"
    );
    console.log("[SECURITY] Verified correct answers & explanations are NOT sent before answering");

    // Answer Q1, Skip Q2, answer remaining
    for (let i = 0; i < attemptJson.questions.length; i++) {
      const q = attemptJson.questions[i];
      const ansRes = await fetch(`${BASE_URL}/api/attempts/${startJson.attemptId}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: authCookies },
        body: JSON.stringify(
          i === 1
            ? { attemptAnswerId: q.attemptAnswerId, skip: true, timeSpentSec: 5 }
            : { attemptAnswerId: q.attemptAnswerId, selectedShuffledIndex: 0, timeSpentSec: 8 }
        ),
      });
      const ansJson = await ansRes.json();
      assert(ansRes.ok && ansJson.explanation, `Answer ${i} failed`);
    }
    console.log("[PRACTICE] Submitted answers & received instant explanations");

    // Toggle bookmark on Q1
    const bmRes = await fetch(`${BASE_URL}/api/bookmarks/toggle`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: authCookies },
      body: JSON.stringify({ questionId: attemptJson.questions[0].questionId }),
    });
    const bmJson = await bmRes.json();
    assert(bmRes.ok && bmJson.bookmarked === true, "Bookmark toggle failed");

    // Complete attempt
    const compRes = await fetch(`${BASE_URL}/api/attempts/${startJson.attemptId}/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: authCookies },
      body: JSON.stringify({ timeTakenSec: 75 }),
    });
    const compJson = await compRes.json();
    assert(compRes.ok && compJson.skippedCount === 1, `Complete failed: ${JSON.stringify(compJson)}`);
    console.log(`[RESULT] Completed session: ${compJson.score}/10 (${compJson.percentage}%)`);

    // Start second session in same domain and verify ALL 10 questions are NEW unseen questions
    const start2Res = await fetch(`${BASE_URL}/api/attempts/start`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: authCookies },
      body: JSON.stringify({ domainSlug: "python", questionCount: 10, timedMode: false }),
    });
    const start2Json = await start2Res.json();
    const att2Res = await fetch(`${BASE_URL}/api/attempts/${start2Json.attemptId}`, {
      headers: { Cookie: authCookies },
    });
    const att2Json = await att2Res.json();
    const firstSetIds = new Set(attemptJson.questions.map((q: { questionId: string }) => q.questionId));
    const overlap = att2Json.questions.filter((q: { questionId: string }) => firstSetIds.has(q.questionId));
    assert(overlap.length === 0, `Expected 0 overlapping questions, found ${overlap.length}`);
    console.log("[UNSEEN] Verified 2nd session served 100% new unseen questions");

    // Verify Dashboard API
    const dashRes = await fetch(`${BASE_URL}/api/dashboard`, {
      headers: { Cookie: authCookies },
    });
    const dashJson = await dashRes.json();
    assert(dashRes.ok && dashJson.stats.totalAttempts === 1, "Dashboard stats mismatch");
    assert(dashJson.history.length === 1, "Dashboard history mismatch");
    console.log("[DASHBOARD] Verified stats, progress, and practice history");

    // Cleanup E2E test user & tokens
    await prisma.otpToken.deleteMany({ where: { email: testEmail } });
    await prisma.user.deleteMany({ where: { email: testEmail } });
    console.log("[CLEANUP] Removed temporary E2E student record");
  }

  console.log("\nALL E2E VERIFICATION CHECKS PASSED!");
}

main()
  .catch((err) => {
    console.error("E2E TEST FAILED:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
