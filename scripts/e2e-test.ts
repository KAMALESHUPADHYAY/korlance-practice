/**
 * End-to-end verification script for Korlance Practice.
 * Works against both local dev server (with DB) and live Vercel production URL.
 * Usage: npx tsx scripts/e2e-test.ts [baseUrl]
 */
const BASE_URL = (process.argv[2] || "http://localhost:3000").replace(/\/$/, "");
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || "korlance256@gmail.com";
const ADMIN_PASSCODE = process.env.E2E_ADMIN_PASSCODE || "";

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function main() {
  console.log(`Running E2E verification against ${BASE_URL}...\n`);

  // 1. Verify health & DB seed counts via /api/health
  const healthRes = await fetch(`${BASE_URL}/api/health`);
  const healthJson = await healthRes.json();
  assert(healthRes.ok && healthJson.ok, `Health endpoint failed: ${JSON.stringify(healthJson)}`);
  console.log(`[DB/HEALTH] Domains: ${healthJson.domainCount}, Questions: ${healthJson.questionCount}`);
  assert(healthJson.domainCount === 16, `Expected 16 domains, got ${healthJson.domainCount}`);
  assert(healthJson.questionCount === 3200, `Expected 3200 questions, got ${healthJson.questionCount}`);

  // 2. Verify all 16 domains return 200 questions
  const domRes = await fetch(`${BASE_URL}/api/domains`);
  const domJson = await domRes.json();
  assert(domRes.ok && Array.isArray(domJson.domains) && domJson.domains.length === 16, "Domains API mismatch");
  for (const d of domJson.domains) {
    assert(d.questionCount === 200, `Domain ${d.name} has ${d.questionCount} questions instead of 200`);
  }
  console.log("[DOMAINS] All 16 domains verified with 200 MCQs each");

  // 3. Verify public pages render 200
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

  // 5. Authenticate via admin-passcode if provided to verify full practice + dashboard + admin flow
  if (ADMIN_PASSCODE) {
    const csrfRes = await fetch(`${BASE_URL}/api/auth/csrf`);
    const setCookies = csrfRes.headers.getSetCookie();
    const cookieHeader = setCookies.map((c) => c.split(";")[0]).join("; ");
    const { csrfToken } = await csrfRes.json();

    const form = new URLSearchParams({
      csrfToken,
      email: ADMIN_EMAIL,
      passcode: ADMIN_PASSCODE,
      json: "true",
    });

    const loginRes = await fetch(`${BASE_URL}/api/auth/callback/admin-passcode`, {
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

    // Verify Admin Overview API
    const adminOverviewRes = await fetch(`${BASE_URL}/api/admin/overview`, {
      headers: { Cookie: authCookies },
    });
    assert(adminOverviewRes.ok, `Admin overview failed with ${adminOverviewRes.status}`);
    const adminOverviewJson = await adminOverviewRes.json();
    console.log(
      `[ADMIN] Overview OK (students: ${adminOverviewJson.overview.totalStudents}, attempts: ${adminOverviewJson.overview.totalAttempts})`
    );

    // Verify Admin Question Bank Manager API
    const adminQRes = await fetch(`${BASE_URL}/api/admin/questions?domain=python&limit=10`, {
      headers: { Cookie: authCookies },
    });
    const adminQJson = await adminQRes.json();
    assert(adminQRes.ok && adminQJson.total === 200, "Admin questions query failed");
    console.log("[ADMIN] Question Bank Manager API OK (200 Python MCQs queried)");

    // Verify Admin CSV export endpoint
    const exportRes = await fetch(`${BASE_URL}/api/admin/export?format=csv`, {
      headers: { Cookie: authCookies },
    });
    assert(exportRes.ok, `Admin CSV export failed with ${exportRes.status}`);
    console.log("[ADMIN] CSV Export API OK");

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

    // Toggle bookmark on Q1 and toggle back so clean
    const bmRes = await fetch(`${BASE_URL}/api/bookmarks/toggle`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: authCookies },
      body: JSON.stringify({ questionId: attemptJson.questions[0].questionId }),
    });
    const bmJson = await bmRes.json();
    assert(bmRes.ok && typeof bmJson.bookmarked === "boolean", "Bookmark toggle failed");
    await fetch(`${BASE_URL}/api/bookmarks/toggle`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: authCookies },
      body: JSON.stringify({ questionId: attemptJson.questions[0].questionId }),
    });
    console.log("[BOOKMARK] Bookmark toggle verified");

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

    // Verify Dashboard & AI chat auth/graceful handling
    const dashRes = await fetch(`${BASE_URL}/api/dashboard`, {
      headers: { Cookie: authCookies },
    });
    const dashJson = await dashRes.json();
    assert(dashRes.ok && dashJson.stats.totalAttempts >= 1, "Dashboard stats mismatch");
    console.log("[DASHBOARD] Verified stats, charts, and practice history");

    const aiRes = await fetch(`${BASE_URL}/api/ai/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: authCookies },
      body: JSON.stringify({
        message: "Explain Python decorators simply",
        questionId: attemptJson.questions[0].questionId,
        attemptId: startJson.attemptId,
      }),
    });
    // 200 if GEMINI_API_KEY is configured, 429 if quota busy, or 503 if not set
    assert(
      aiRes.status === 200 || aiRes.status === 429 || aiRes.status === 503,
      `Unexpected AI chat status: ${aiRes.status}`
    );
    console.log(`[AI CHAT] /api/ai/chat responded safely (status ${aiRes.status})`);
  }

  console.log("\nALL E2E VERIFICATION CHECKS PASSED!");
}

main().catch((err) => {
  console.error("E2E TEST FAILED:", err);
  process.exit(1);
});
