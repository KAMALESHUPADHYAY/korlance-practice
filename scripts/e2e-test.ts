/**
 * End-to-end verification script for Korlance Practice.
 * Works against both local dev server and live Vercel production URL.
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
  assert(healthJson.questionCount >= 3200, `Expected >=3200 questions, got ${healthJson.questionCount}`);

  // 2. Verify all 16 domains return 200 questions
  const domRes = await fetch(`${BASE_URL}/api/domains`);
  const domJson = await domRes.json();
  assert(domRes.ok && Array.isArray(domJson.domains) && domJson.domains.length === 16, "Domains API mismatch");
  for (const d of domJson.domains) {
    assert(d.questionCount >= 200, `Domain ${d.name} has ${d.questionCount} questions`);
  }
  console.log("[DOMAINS] All 16 domains verified with >=200 MCQs each");

  // 3. Verify public pages render 200 and leadership text is updated
  for (const route of ["/", "/login", "/leaderboard"]) {
    const r = await fetch(`${BASE_URL}${route}`);
    assert(r.status === 200, `Route ${route} returned ${r.status}`);
  }
  const homeHtml = await (await fetch(`${BASE_URL}/`)).text();
  assert(homeHtml.includes("Founder: Dr. Vasu"), "Missing Founder: Dr. Vasu on home page");
  assert(homeHtml.includes("CEO: Dr. Harish Kumar"), "Missing CEO: Dr. Harish Kumar on home page");
  assert(homeHtml.includes("Developed by Kamalesh Upadhyay"), "Missing Developed by Kamalesh Upadhyay in footer");
  assert(!homeHtml.includes("Founder: Kamalesh Upadhyay"), "Old Founder: Kamalesh Upadhyay still present!");
  console.log("[BRAND] Public pages 200 & leadership/footer text verified");

  // 4. Verify protected routes reject unauthenticated API calls
  const unauthDash = await fetch(`${BASE_URL}/api/dashboard`);
  assert(unauthDash.status === 401, `Expected 401 on /api/dashboard, got ${unauthDash.status}`);
  const unauthAdmin = await fetch(`${BASE_URL}/api/admin/overview`);
  assert(unauthAdmin.status === 403, `Expected 403 on /api/admin/overview, got ${unauthAdmin.status}`);
  console.log("[AUTH] Protected API routes enforce authentication & admin authorization");

  // 5. Test 4-field Student Login (name + @gmail.com + college + 10-digit Indian phone)
  const csrfRes = await fetch(`${BASE_URL}/api/auth/csrf`);
  const setCookies = csrfRes.headers.getSetCookie();
  const cookieHeader = setCookies.map((c) => c.split(";")[0]).join("; ");
  const { csrfToken } = await csrfRes.json();

  // 5a. Reject non-@gmail.com email
  const badEmailRes = await fetch(`${BASE_URL}/api/auth/callback/student-login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: cookieHeader,
    },
    body: new URLSearchParams({
      csrfToken,
      name: "Test Student",
      email: "student@yahoo.com",
      collegeName: "RV College",
      phone: "9876543210",
      json: "true",
    }).toString(),
  });
  const badEmailJson = await badEmailRes.json().catch(() => ({}));
  assert(!badEmailRes.ok || String(badEmailJson.url || "").includes("error"), "Non-Gmail email should fail");

  // 5b. Reject invalid phone
  const badPhoneRes = await fetch(`${BASE_URL}/api/auth/callback/student-login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: cookieHeader,
    },
    body: new URLSearchParams({
      csrfToken,
      name: "Test Student",
      email: "korlance.e2e.student@gmail.com",
      collegeName: "RV College",
      phone: "12345",
      json: "true",
    }).toString(),
  });
  const badPhoneJson = await badPhoneRes.json().catch(() => ({}));
  assert(!badPhoneRes.ok || String(badPhoneJson.url || "").includes("error"), "Invalid phone should fail");
  console.log("[VALIDATION] Invalid email and invalid phone rejected");

  // 5c. Valid 4-field student login
  const studentLoginRes = await fetch(`${BASE_URL}/api/auth/callback/student-login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: cookieHeader,
    },
    body: new URLSearchParams({
      csrfToken,
      name: "Aarav Sharma",
      email: "  Korlance.E2E.Student@gmail.com ",
      collegeName: "BMS College of Engineering",
      phone: "9876543210",
      json: "true",
    }).toString(),
    redirect: "manual",
  });

  const loginSetCookies = studentLoginRes.headers.getSetCookie();
  const sessionCookie = loginSetCookies.find((c) => c.includes("session-token"));
  assert(Boolean(sessionCookie), "Session cookie not issued on student login");
  assert(sessionCookie!.toLowerCase().includes("httponly"), "Session cookie missing HttpOnly flag");
  console.log("[LOGIN] 4-field student login succeeded with HttpOnly session cookie");

  const authCookies = [...setCookies, ...loginSetCookies]
    .map((c) => c.split(";")[0])
    .join("; ");

  // Verify profile stores normalized Gmail + phone + college
  const profRes = await fetch(`${BASE_URL}/api/profile`, {
    headers: { Cookie: authCookies },
  });
  const profJson = await profRes.json();
  assert(profRes.ok && profJson.user?.email === "korlance.e2e.student@gmail.com", "Normalized Gmail mismatch");
  assert(profJson.user?.phone === "9876543210", `Phone mismatch: ${profJson.user?.phone}`);
  assert(profJson.user?.collegeName === "BMS College of Engineering", "College mismatch");
  console.log("[PROFILE] Verified student profile & phone persisted");

  // Verify Dashboard loads for student
  const dashRes = await fetch(`${BASE_URL}/api/dashboard`, {
    headers: { Cookie: authCookies },
  });
  assert(dashRes.ok, `Dashboard API failed with ${dashRes.status}`);
  console.log("[DASHBOARD] Student dashboard loaded OK");

  // Verify Practice Start + No Answer Leakage + Answer + Complete
  const startRes = await fetch(`${BASE_URL}/api/attempts/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: authCookies },
    body: JSON.stringify({ domainSlug: "python", questionCount: 10, timedMode: false }),
  });
  const startJson = await startRes.json();
  assert(startRes.ok && startJson.attemptId, `Start attempt failed: ${JSON.stringify(startJson)}`);

  const attemptRes = await fetch(`${BASE_URL}/api/attempts/${startJson.attemptId}`, {
    headers: { Cookie: authCookies },
  });
  const attemptJson = await attemptRes.json();
  assert(attemptJson.questions.length === 10, "Expected 10 questions");
  assert(attemptJson.questions[0].correctShuffledIndex === undefined, "Answer leaked before submitting!");

  const firstQ = attemptJson.questions[0];
  const ansRes = await fetch(`${BASE_URL}/api/attempts/${startJson.attemptId}/answer`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: authCookies },
    body: JSON.stringify({
      attemptAnswerId: firstQ.attemptAnswerId,
      selectedShuffledIndex: 0,
      timeSpentSec: 6,
    }),
  });
  const ansJson = await ansRes.json();
  assert(ansRes.ok && ansJson.explanation, "Answer submission failed");

  const compRes = await fetch(`${BASE_URL}/api/attempts/${startJson.attemptId}/complete`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: authCookies },
    body: JSON.stringify({ timeTakenSec: 30 }),
  });
  assert(compRes.ok, "Complete attempt failed");
  console.log("[PRACTICE] Start, no-leak check, answer explanation, and completion verified");

  // Optional Admin passcode check if supplied
  if (ADMIN_PASSCODE) {
    const aCsrfRes = await fetch(`${BASE_URL}/api/auth/csrf`);
    const aSetCookies = aCsrfRes.headers.getSetCookie();
    const aCookieHeader = aSetCookies.map((c) => c.split(";")[0]).join("; ");
    const { csrfToken: aCsrf } = await aCsrfRes.json();
    const aLogin = await fetch(`${BASE_URL}/api/auth/callback/admin-passcode`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: aCookieHeader },
      body: new URLSearchParams({ csrfToken: aCsrf, email: ADMIN_EMAIL, passcode: ADMIN_PASSCODE, json: "true" }).toString(),
      redirect: "manual",
    });
    const aAuthCookies = [...aSetCookies, ...aLogin.headers.getSetCookie()].map((c) => c.split(";")[0]).join("; ");
    const ov = await fetch(`${BASE_URL}/api/admin/overview`, { headers: { Cookie: aAuthCookies } });
    assert(ov.ok, "Admin overview failed");
    console.log("[ADMIN] Admin passcode login & overview verified");
  }

  console.log("\nALL E2E VERIFICATION CHECKS PASSED!");
}

main().catch((err) => {
  console.error("E2E TEST FAILED:", err);
  process.exit(1);
});
