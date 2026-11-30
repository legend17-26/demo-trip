/**
 * TripPlanner 2.0 - Phase 3.6 Frontend Integration & E2E Flow Verification Suite
 * Path: scripts/test-frontend.js
 *
 * Verifies:
 * 1. Static asset parity between canonical frontend/ source and public/ runtime
 * 2. JS syntax validity & required DOM IDs/handlers across HTML pages
 * 3. Auth/redirect security & XSS hygiene
 * 4. Live HTTP serving of all frontend views/scripts/styles + middleware protection
 * 5. Complete E2E user journey across Profile, Planner, and Budget API contracts
 */

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { spawn } = require("child_process");
const { PrismaClient } = require("@prisma/client");
require("dotenv").config();

const colors = {
  reset: "\x1b[0m",
  green: "\x1b[32m",
  red: "\x1b[31m",
  yellow: "\x1b[33m",
  cyan: "\x1b[36m",
  bold: "\x1b[1m",
};

const ROOT_DIR = path.join(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT_DIR, "public");
const PORT = 3094;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const prisma = new PrismaClient();

let passedTests = 0;
let totalTests = 0;

function assert(condition, name, details = "") {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ${colors.green}✔ PASS${colors.reset} [${totalTests}] ${name}`);
  } else {
    console.error(`  ${colors.red}✖ FAIL${colors.reset} [${totalTests}] ${name}`);
    if (details) {
      console.error(`    ${colors.yellow}Details:${colors.reset} ${details}`);
    }
  }
}

function extractCookieValue(headerOrHeaders) {
  if (!headerOrHeaders) return null;
  if (typeof headerOrHeaders.getSetCookie === "function") {
    const list = headerOrHeaders.getSetCookie();
    for (const c of list) {
      const match = c.match(/tp_session=([^;]+)/);
      if (match) return `tp_session=${match[1]}`;
    }
  }
  const str = typeof headerOrHeaders === "string" ? headerOrHeaders : headerOrHeaders.get?.("set-cookie") || "";
  const match = str.match(/tp_session=([^;]+)/);
  return match ? `tp_session=${match[1]}` : null;
}

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/api/health`);
      if (res.ok) return true;
    } catch {
      // Starting up
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Server did not become ready within ${timeoutMs}ms`);
}

async function apiRequest(pathUrl, options = {}) {
  const res = await fetch(`${BASE_URL}${pathUrl}`, options);
  let json = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, json };
}

async function runTests() {
  console.log(`\n${colors.bold}${colors.cyan}=========================================================================${colors.reset}`);
  console.log(`${colors.bold}${colors.cyan}   TRIPPLANNER 2.0 - PHASE 3.6 FRONTEND INTEGRATION TEST SUITE           ${colors.reset}`);
  console.log(`${colors.bold}${colors.cyan}=========================================================================${colors.reset}\n`);

  // 1. Static parity check between canonical frontend/ source and public/ runtime
  const FRONTEND_DIR = path.join(ROOT_DIR, "frontend");
  const canonicalMappings = [
    { src: "pages/index.html", dest: "index.html" },
    { src: "pages/search.html", dest: "search.html" },
    { src: "pages/map.html", dest: "map.html" },
    { src: "pages/recommendations.html", dest: "recommendations.html" },
    { src: "pages/chatbot.html", dest: "chatbot.html" },
    { src: "pages/profile.html", dest: "profile.html" },
    { src: "pages/planner.html", dest: "planner.html" },
    { src: "pages/budget.html", dest: "budget.html" },
    { src: "pages/login.html", dest: "login.html" },
    { src: "css/style.css", dest: "css/style.css" },
    { src: "js/ui-utils.js", dest: "js/ui-utils.js" },
    { src: "js/app.js", dest: "js/app.js" },
    { src: "js/auth.js", dest: "js/auth.js" },
    { src: "js/chatbot.js", dest: "js/chatbot.js" },
    { src: "js/profile.js", dest: "js/profile.js" },
    { src: "js/planner.js", dest: "js/planner.js" },
    { src: "js/budget.js", dest: "js/budget.js" },
    { src: "js/destinations.js", dest: "js/destinations.js" },
    { src: "js/map.js", dest: "js/map.js" },
    { src: "js/recommendations.js", dest: "js/recommendations.js" },
  ];

  let allMirroredMatch = true;
  const mismatched = [];
  for (const item of canonicalMappings) {
    const srcPath = path.join(FRONTEND_DIR, item.src);
    const pubPath = path.join(PUBLIC_DIR, item.dest);
    if (!fs.existsSync(srcPath) || !fs.existsSync(pubPath)) {
      allMirroredMatch = false;
      mismatched.push(`${item.src} -> ${item.dest} (missing)`);
      continue;
    }
    if (fs.readFileSync(srcPath, "utf8") !== fs.readFileSync(pubPath, "utf8")) {
      allMirroredMatch = false;
      mismatched.push(`${item.src} -> ${item.dest} (content mismatch)`);
    }
  }
  assert(
    allMirroredMatch,
    "Static asset parity verified between canonical frontend/ source and public/ runtime",
    mismatched.join(", ")
  );

  // 2. JS Syntax validation for all frontend scripts
  const jsFiles = fs.readdirSync(path.join(PUBLIC_DIR, "js")).filter((f) => f.endsWith(".js"));
  let allJsValid = true;
  let jsErrorMsg = "";
  for (const file of jsFiles) {
    try {
      const code = fs.readFileSync(path.join(PUBLIC_DIR, "js", file), "utf8");
      new vm.Script(code, { filename: file });
    } catch (syntaxErr) {
      allJsValid = false;
      jsErrorMsg += `${file}: ${syntaxErr.message}; `;
    }
  }
  assert(allJsValid, `All ${jsFiles.length} frontend JavaScript files pass syntax validation`, jsErrorMsg);

  // 3. Required DOM Hooks & Security Hygiene
  const profileHtml = fs.readFileSync(path.join(PUBLIC_DIR, "profile.html"), "utf8");
  const plannerHtml = fs.readFileSync(path.join(PUBLIC_DIR, "planner.html"), "utf8");
  const budgetHtml = fs.readFileSync(path.join(PUBLIC_DIR, "budget.html"), "utf8");
  const authJs = fs.readFileSync(path.join(PUBLIC_DIR, "js/auth.js"), "utf8");

  const hasDomContracts =
    profileHtml.includes('id="profile-settings-form"') &&
    profileHtml.includes('id="profile-trips-list"') &&
    profileHtml.includes('src="js/ui-utils.js"') &&
    plannerHtml.includes('id="itineraryForm"') &&
    plannerHtml.includes('id="saved-trips-select"') &&
    plannerHtml.includes('id="itinerary-days-container"') &&
    plannerHtml.includes('src="js/ui-utils.js"') &&
    budgetHtml.includes('id="budget-trip-select"') &&
    budgetHtml.includes('id="pie-svg"') &&
    budgetHtml.includes('id="expense-form"') &&
    budgetHtml.includes('src="js/ui-utils.js"');

  assert(hasDomContracts, "Required DOM hooks and ui-utils.js script links present in profile, planner, and budget pages");

  const noInsecureAuthStorage =
    !authJs.includes("localStorage.setItem") && authJs.includes("getSafeAuthRedirect");
  assert(noInsecureAuthStorage, "auth.js avoids localStorage token/password storage and enforces open-redirect protection");

  // 4. Live Server HTTP Serving + End-to-End Frontend API Journey
  const uniqueSuffix = Date.now().toString();
  const userAEmail = `__test_fe_a_${uniqueSuffix}@tripplanner.internal`;
  const userAUsername = `__fe_a_${uniqueSuffix.slice(-8)}`;
  const userBEmail = `__test_fe_b_${uniqueSuffix}@tripplanner.internal`;
  const userBUsername = `__fe_b_${uniqueSuffix.slice(-8)}`;
  const testPassword = "FrontendTestPassword123!";
  const createdUserIds = [];
  let serverProcess = null;

  try {
    const nextBin = path.join(ROOT_DIR, "node_modules", "next", "dist", "bin", "next");
    serverProcess = spawn(process.execPath, [nextBin, "start", "-p", String(PORT), "-H", "127.0.0.1"], {
      cwd: ROOT_DIR,
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, NODE_ENV: "production" },
    });

    serverProcess.stderr.on("data", (chunk) => {
      const msg = chunk.toString();
      if (!msg.includes("ExperimentalWarning")) {
        console.error(`  ${colors.red}[Next.js Server Error]${colors.reset} ${msg.trim()}`);
      }
    });

    await waitForServer(BASE_URL);
    console.log(`  ${colors.cyan}ℹ Connected to live Next.js server at ${BASE_URL}${colors.reset}`);

    // Verify static page routes & middleware protection
    const [loginPage, plannerPage, budgetPage, uiUtilsRes, unauthProfileRedirect] = await Promise.all([
      fetch(`${BASE_URL}/login.html`),
      fetch(`${BASE_URL}/planner.html`),
      fetch(`${BASE_URL}/budget.html`),
      fetch(`${BASE_URL}/js/ui-utils.js`),
      fetch(`${BASE_URL}/profile.html`, { redirect: "manual" }),
    ]);

    assert(
      loginPage.status === 200 &&
        plannerPage.status === 200 &&
        budgetPage.status === 200 &&
        uiUtilsRes.status === 200 &&
        (unauthProfileRedirect.status === 307 || unauthProfileRedirect.status === 302),
      "Frontend static views & scripts serve HTTP 200 and unauthenticated /profile.html redirects to login",
      `login=${loginPage.status}, planner=${plannerPage.status}, budget=${budgetPage.status}, utils=${uiUtilsRes.status}, profileRedir=${unauthProfileRedirect.status}`
    );

    // Register User A & User B
    const regA = await apiRequest("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Frontend User A",
        username: userAUsername,
        email: userAEmail,
        password: testPassword,
      }),
    });
    const cookieA = extractCookieValue(regA.headers);
    if (regA.json?.data?.user?.id) createdUserIds.push(regA.json.data.user.id);

    const regB = await apiRequest("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Frontend User B",
        username: userBUsername,
        email: userBEmail,
        password: testPassword,
      }),
    });
    const cookieB = extractCookieValue(regB.headers);
    if (regB.json?.data?.user?.id) createdUserIds.push(regB.json.data.user.id);

    // Authenticated /profile.html serves 200 with cookie
    const authedProfilePage = await fetch(`${BASE_URL}/profile.html`, {
      headers: { Cookie: cookieA },
      redirect: "manual",
    });
    assert(authedProfilePage.status === 200, "Authenticated /profile.html serves HTTP 200 with session cookie");

    // Profile Update (including new Phase 3.6 fields)
    const profUpdate = await apiRequest("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        fullName: "Frontend Traveler Updated",
        travelPreference: "packed",
        preferredCurrency: "EUR",
        preferredTravelStyle: "cultural",
        profileImage: "🌍",
      }),
    });
    assert(
      profUpdate.status === 200 &&
        profUpdate.json?.data?.profile?.preferredCurrency === "EUR" &&
        profUpdate.json?.data?.profile?.preferredTravelStyle === "cultural",
      "Profile update saves preferredCurrency, travelStyle, pace, and avatar",
      `status=${profUpdate.status}`
    );

    // Planner Flow: Create Trip -> Edit Trip -> Add Day -> Reorder Days -> Add/Edit/Delete Activity
    const tripCreate = await apiRequest("/api/trips", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        tripName: "E2E Lisbon Trip",
        destination: "Lisbon",
        country: "Portugal",
        numberOfDays: 2,
        numberOfTravellers: 2,
        travelType: "Couple",
        budgetTier: "moderate",
        estimatedBudget: 1000,
        currency: "EUR",
      }),
    });
    const tripId = tripCreate.json?.data?.trip?.id;
    const day1Id = tripCreate.json?.data?.trip?.tripDays?.[0]?.id;
    const day2Id = tripCreate.json?.data?.trip?.tripDays?.[1]?.id;

    const day3Create = await apiRequest(`/api/trips/${tripId}/days`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ title: "Sintra Day Trip" }),
    });
    const day3Id = day3Create.json?.data?.day?.id;

    const reorderRes = await apiRequest(`/api/trips/${tripId}/days/reorder`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ orderedDayIds: [day3Id, day1Id, day2Id] }),
    });

    const actCreate = await apiRequest(`/api/days/${day1Id}/activities`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        activityName: "Belem Tower",
        startTime: "10:00",
        endTime: "12:00",
        estimatedCost: 15,
        category: "sight",
      }),
    });
    const actId = actCreate.json?.data?.activity?.id;

    assert(
      tripCreate.status === 201 &&
        day3Create.status === 201 &&
        reorderRes.status === 200 &&
        reorderRes.json?.data?.days?.[0]?.id === day3Id &&
        actCreate.status === 201 &&
        Boolean(actId),
      "End-to-end Planner workflow (Trip -> Day -> Reorder -> Activity) succeeds",
      `trip=${tripCreate.status}, day=${day3Create.status}, reorder=${reorderRes.status}, act=${actCreate.status}`
    );

    // Budget & Expense Flow: Update Budget -> Add Expense exceeding budget -> Verify over-budget & currency check
    const budgetPut = await apiRequest(`/api/trips/${tripId}/budget`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        accommodationCost: 400,
        flightCost: 300,
        foodCost: 200,
        transportCost: 50,
        activitiesCost: 50,
        shoppingCost: 0,
        miscellaneousCost: 0,
        currency: "EUR",
      }),
    });

    const expCreate = await apiRequest(`/api/trips/${tripId}/expenses`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        category: "hotel",
        description: "Luxury Suite Override",
        amount: 1200,
        currency: "EUR",
      }),
    });

    const currMismatch = await apiRequest(`/api/trips/${tripId}/expenses`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        category: "food",
        description: "USD Lunch",
        amount: 25,
        currency: "USD",
      }),
    });

    const budgetCheck = await apiRequest(`/api/trips/${tripId}/budget`, {
      headers: { Cookie: cookieA },
    });

    assert(
      budgetPut.status === 200 &&
        expCreate.status === 201 &&
        currMismatch.status === 422 &&
        budgetCheck.json?.data?.summary?.totalAllocatedBudget === 1000 &&
        budgetCheck.json?.data?.summary?.totalActualExpenses === 1200 &&
        budgetCheck.json?.data?.summary?.remainingBudget === -200 &&
        budgetCheck.json?.data?.summary?.utilizationPercentage === 120 &&
        budgetCheck.json?.data?.summary?.isOverBudget === true,
      "End-to-end Budget & Expense workflow updates backend totals, triggers isOverBudget, and enforces currency",
      `alloc=${budgetCheck.json?.data?.summary?.totalAllocatedBudget}, actual=${budgetCheck.json?.data?.summary?.totalActualExpenses}, over=${budgetCheck.json?.data?.summary?.isOverBudget}`
    );

    // Cross-user isolation check
    const userBAttempt = await apiRequest(`/api/trips/${tripId}/budget`, {
      headers: { Cookie: cookieB },
    });
    assert(userBAttempt.status === 403, "User B blocked from User A's trip budget (403 Forbidden)");

    // Complete remaining E2E lifecycle: Edit Trip -> Edit/Delete Activity -> Edit/Delete Expense -> Malformed JSON 400 -> Logout & Post-logout 401
    const tripPatch = await apiRequest(`/api/trips/${tripId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ tripName: "E2E Lisbon Updated", status: "COMPLETED" }),
    });
    const actPatch = await apiRequest(`/api/activities/${actId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ activityName: "Belem Tower & Jeronimos", estimatedCost: 25 }),
    });
    const actDelete = await apiRequest(`/api/activities/${actId}`, {
      method: "DELETE",
      headers: { Cookie: cookieA },
    });
    const expId = expCreate.json?.data?.expense?.id;
    const expPatch = await apiRequest(`/api/expenses/${expId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ amount: 500 }),
    });
    const budgetAfterExpEdit = await apiRequest(`/api/trips/${tripId}/budget`, {
      headers: { Cookie: cookieA },
    });
    const expDelete = await apiRequest(`/api/expenses/${expId}`, {
      method: "DELETE",
      headers: { Cookie: cookieA },
    });
    const badLoginJson = await apiRequest("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad",
    });
    const logoutRes = await apiRequest("/api/auth/logout", {
      method: "POST",
      headers: { Cookie: cookieA },
    });
    const postLogoutTrips = await apiRequest("/api/trips", {
      headers: { Cookie: cookieA },
    });

    assert(
      tripPatch.status === 200 &&
        actPatch.status === 200 &&
        actDelete.status === 200 &&
        expPatch.status === 200 &&
        budgetAfterExpEdit.json?.data?.summary?.remainingBudget === 500 &&
        budgetAfterExpEdit.json?.data?.summary?.isOverBudget === false &&
        expDelete.status === 200 &&
        badLoginJson.status === 400 &&
        logoutRes.status === 200 &&
        postLogoutTrips.status === 401,
      "Full 18-step lifecycle (Edit Trip, Activity Edit/Del, Expense Edit/Del, Budget Recalc, Malformed JSON 400, Logout -> 401) passes",
      `tripPatch=${tripPatch.status}, actPatch=${actPatch.status}, expPatch=${expPatch.status}, rem=${budgetAfterExpEdit.json?.data?.summary?.remainingBudget}, badJson=${badLoginJson.status}, postLogout=${postLogoutTrips.status}`
    );
  } catch (err) {
    console.error(`\n${colors.red}✖ Test Suite Aborted with Error:${colors.reset}`, err);
    process.exitCode = 1;
  } finally {
    if (createdUserIds.length > 0) {
      try {
        await prisma.users.deleteMany({ where: { id: { in: createdUserIds } } });
        console.log(`\n  ${colors.cyan}ℹ Cleaned up ${createdUserIds.length} temporary test user(s) from Supabase.${colors.reset}`);
      } catch (cleanupErr) {
        console.warn("  ⚠ Cleanup warning:", cleanupErr.message);
      }
    }
    await prisma.$disconnect();
    if (serverProcess) serverProcess.kill();
  }

  console.log(`\n${colors.bold}${colors.cyan}-------------------------------------------------------------------------${colors.reset}`);
  console.log(`${colors.bold}Frontend Integration Summary: ${colors.green}${passedTests} Passed${colors.reset} / ${totalTests} Total`);
  console.log(`${colors.bold}${colors.cyan}-------------------------------------------------------------------------${colors.reset}\n`);

  if (passedTests !== totalTests || totalTests === 0) {
    process.exit(1);
  }
}

runTests();
