/**
 * TripPlanner 2.0 - Phase 3.5 Real HTTP + Supabase PostgreSQL Budget Management Test Suite
 * Path: scripts/test-budget.js
 *
 * Tests budget creation/upsert, duplicate prevention, floating-point precision,
 * zero-budget safety, category totals, currency handling, ownership isolation,
 * invalid monetary values, and regression integration against live Next.js & Supabase.
 */

const { spawn } = require("child_process");
const path = require("path");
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

const PORT = 3096;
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

function extractCookieValue(setCookieHeader) {
  if (!setCookieHeader) return null;
  const match = setCookieHeader.match(/tp_session=([^;]+)/);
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
  console.log(`${colors.bold}${colors.cyan}   TRIPPLANNER 2.0 - PHASE 3.5 BUDGET MANAGEMENT INTEGRATION SUITE      ${colors.reset}`);
  console.log(`${colors.bold}${colors.cyan}=========================================================================${colors.reset}\n`);

  const uniqueSuffix = Date.now().toString();
  const userAEmail = `__test_bud_a_${uniqueSuffix}@tripplanner.internal`;
  const userAUsername = `__bud_a_${uniqueSuffix.slice(-8)}`;
  const userBEmail = `__test_bud_b_${uniqueSuffix}@tripplanner.internal`;
  const userBUsername = `__bud_b_${uniqueSuffix.slice(-8)}`;
  const testPassword = "BudgetTestPassword123!";

  const createdUserIds = [];
  let serverProcess = null;

  try {
    const nextBin = path.join(__dirname, "..", "node_modules", "next", "dist", "bin", "next");
    serverProcess = spawn(process.execPath, [nextBin, "start", "-p", String(PORT), "-H", "127.0.0.1"], {
      cwd: path.join(__dirname, ".."),
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, NODE_ENV: "production" },
    });

    await waitForServer(BASE_URL);
    console.log(`  ${colors.cyan}ℹ Connected to live Next.js server at ${BASE_URL}${colors.reset}\n`);

    const regA = await apiRequest("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Budget User A",
        username: userAUsername,
        email: userAEmail,
        password: testPassword,
      }),
    });
    const cookieA = extractCookieValue(regA.headers.get("set-cookie"));
    if (regA.json?.data?.user?.id) createdUserIds.push(regA.json.data.user.id);

    const regB = await apiRequest("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Budget User B",
        username: userBUsername,
        email: userBEmail,
        password: testPassword,
      }),
    });
    const cookieB = extractCookieValue(regB.headers.get("set-cookie"));
    if (regB.json?.data?.user?.id) createdUserIds.push(regB.json.data.user.id);

    if (!cookieA || !cookieB) throw new Error("Failed to register test users.");

    // Create USD Trip for User A
    const tripRes = await apiRequest("/api/trips", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        tripName: "Rome Budget Test",
        destination: "Rome",
        country: "Italy",
        numberOfDays: 2,
        estimatedBudget: 0,
        currency: "USD",
      }),
    });
    const trip = tripRes.json?.data?.trip;
    const tripId = trip?.id;
    const day1Id = trip?.tripDays?.[0]?.id;

    // Create JPY Trip for User A (to test 0-decimal currency handling)
    const jpyTripRes = await apiRequest("/api/trips", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        tripName: "Tokyo JPY Trip",
        destination: "Tokyo",
        country: "Japan",
        numberOfDays: 2,
        estimatedBudget: 0,
        currency: "JPY",
      }),
    });
    const jpyTripId = jpyTripRes.json?.data?.trip?.id;

    // -------------------------------------------------------------------------
    // Test 1: Unauthenticated requests rejected (401)
    // -------------------------------------------------------------------------
    const unauthGet = await apiRequest(`/api/trips/${tripId}/budget`);
    const unauthPut = await apiRequest(`/api/trips/${tripId}/budget`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accommodationCost: 500 }),
    });

    assert(
      unauthGet.status === 401 && unauthPut.status === 401,
      "Reject unauthenticated GET & PUT budget requests (401)",
      `GET=${unauthGet.status}, PUT=${unauthPut.status}`
    );

    // -------------------------------------------------------------------------
    // Test 2: Zero budget handled safely on initial GET
    // -------------------------------------------------------------------------
    const zeroBudgetGet = await apiRequest(`/api/trips/${tripId}/budget`, {
      headers: { Cookie: cookieA },
    });

    assert(
      zeroBudgetGet.status === 200 &&
        zeroBudgetGet.json?.data?.summary?.totalAllocatedBudget === 0 &&
        zeroBudgetGet.json?.data?.summary?.utilizationPercentage === 0 &&
        zeroBudgetGet.json?.data?.summary?.isOverBudget === false,
      "Zero budget handled safely without NaN or Infinity",
      `status=${zeroBudgetGet.status}, pct=${zeroBudgetGet.json?.data?.summary?.utilizationPercentage}`
    );

    // -------------------------------------------------------------------------
    // Test 3: Create/upsert budget + floating-point precision + spoofed total ignored
    // -------------------------------------------------------------------------
    const putBudgetRes = await apiRequest(`/api/trips/${tripId}/budget`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        totalEstimatedCost: 999999, // Should be ignored & server-computed
        accommodationCost: 500.1,
        flightCost: 300.2,
        foodCost: 150.35,
        transportCost: 49.35,
        activitiesCost: 100.0,
        shoppingCost: 50.0,
        miscellaneousCost: 50.0,
        currency: "USD",
      }),
    });

    // 500.10 + 300.20 + 150.35 + 49.35 + 100 + 50 + 50 = 1200.00 exact
    assert(
      putBudgetRes.status === 200 &&
        putBudgetRes.json?.data?.allocatedBudget?.totalEstimatedCost === 1200 &&
        putBudgetRes.json?.data?.summary?.totalAllocatedBudget === 1200,
      "Create/upsert budget with exact decimal math (no IEEE-754 drift, ignores spoofed total)",
      `total=${putBudgetRes.json?.data?.allocatedBudget?.totalEstimatedCost}`
    );

    // -------------------------------------------------------------------------
    // Test 4: Update budget & prevent duplicate budget records
    // -------------------------------------------------------------------------
    const updateBudgetRes = await apiRequest(`/api/trips/${tripId}/budget`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        accommodationCost: 600,
        flightCost: 400,
        foodCost: 200,
        transportCost: 50,
        activitiesCost: 150,
        shoppingCost: 50,
        miscellaneousCost: 50,
      }),
    });
    const budgetRowCount = await prisma.budgets.count({ where: { tripId } });
    const tripRecord = await prisma.trips.findUnique({ where: { id: tripId } });

    assert(
      updateBudgetRes.status === 200 &&
        updateBudgetRes.json?.data?.summary?.totalAllocatedBudget === 1500 &&
        budgetRowCount === 1 &&
        tripRecord?.estimatedBudget === 1500,
      "Update budget succeeds, prevents duplicate Budgets rows (count=1), and syncs Trips.estimatedBudget",
      `total=${updateBudgetRes.json?.data?.summary?.totalAllocatedBudget}, rows=${budgetRowCount}, tripBudget=${tripRecord?.estimatedBudget}`
    );

    // -------------------------------------------------------------------------
    // Test 5: Remaining balance, category-wise spending, and estimated vs actual
    // -------------------------------------------------------------------------
    await apiRequest(`/api/days/${day1Id}/activities`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        activityName: "Colosseum Guided Tour",
        estimatedCost: 75,
        category: "tourism",
      }),
    });

    await apiRequest(`/api/trips/${tripId}/expenses`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        category: "hotel",
        description: "Boutique Hotel Deposit",
        amount: 250.55,
      }),
    });

    await apiRequest(`/api/trips/${tripId}/expenses`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        category: "food",
        description: "Trattoria Dinner",
        amount: 49.45,
      }),
    });

    const summaryRes = await apiRequest(`/api/trips/${tripId}/budget`, {
      headers: { Cookie: cookieA },
    });
    const summaryData = summaryRes.json?.data;
    // Total expenses: 250.55 + 49.45 = 300.00; Remaining: 1500 - 300 = 1200; Utilization: 300/1500 = 20%
    assert(
      summaryRes.status === 200 &&
        summaryData?.actualSpending?.totalExpenses === 300 &&
        summaryData?.summary?.remainingBudget === 1200 &&
        summaryData?.summary?.utilizationPercentage === 20 &&
        summaryData?.actualSpending?.byCategory?.hotel?.actual === 250.55 &&
        summaryData?.actualSpending?.byCategory?.hotel?.remaining === 349.45 &&
        summaryData?.actualSpending?.byCategory?.food?.actual === 49.45 &&
        summaryData?.summary?.plannedActivitiesCost === 75,
      "Retrieve budget calculates exact total expenses, remaining balance, utilization %, category breakdown & activity cost",
      `actual=${summaryData?.actualSpending?.totalExpenses}, rem=${summaryData?.summary?.remainingBudget}, util=${summaryData?.summary?.utilizationPercentage}, actCost=${summaryData?.summary?.plannedActivitiesCost}`
    );

    // -------------------------------------------------------------------------
    // Test 6: Currency precision & currency conflict prevention
    // -------------------------------------------------------------------------
    const invalidJpyPrecision = await apiRequest(`/api/trips/${jpyTripId}/budget`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        accommodationCost: 15000.5, // Invalid fractional yen
        currency: "JPY",
      }),
    });

    const validJpyBudget = await apiRequest(`/api/trips/${jpyTripId}/budget`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        accommodationCost: 45000,
        foodCost: 20000,
        currency: "JPY",
      }),
    });

    const currencyConflictRes = await apiRequest(`/api/trips/${tripId}/budget`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        accommodationCost: 600,
        currency: "EUR", // USD expenses already exist on tripId!
      }),
    });

    assert(
      invalidJpyPrecision.status === 422 &&
        validJpyBudget.status === 200 &&
        validJpyBudget.json?.data?.currency === "JPY" &&
        currencyConflictRes.status === 409,
      "Currency precision (JPY 0-decimal) enforced and currency switching blocked when expenses exist (409)",
      `jpyInvalid=${invalidJpyPrecision.status}, jpyValid=${validJpyBudget.status}, conflict=${currencyConflictRes.status}`
    );

    // -------------------------------------------------------------------------
    // Test 7: Invalid monetary values rejected (422)
    // -------------------------------------------------------------------------
    const negBudget = await apiRequest(`/api/trips/${tripId}/budget`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ accommodationCost: -100 }),
    });
    const excessiveDecimals = await apiRequest(`/api/trips/${tripId}/budget`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ foodCost: 12.345, currency: "USD" }),
    });

    assert(
      negBudget.status === 422 && excessiveDecimals.status === 422,
      "Reject negative costs and excessive monetary decimals (422)",
      `neg=${negBudget.status}, decimals=${excessiveDecimals.status}`
    );

    // -------------------------------------------------------------------------
    // Test 8: User B isolation & missing trip ID handling
    // -------------------------------------------------------------------------
    const crossGet = await apiRequest(`/api/trips/${tripId}/budget`, {
      headers: { Cookie: cookieB },
    });
    const crossPut = await apiRequest(`/api/trips/${tripId}/budget`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: cookieB },
      body: JSON.stringify({ accommodationCost: 10 }),
    });
    const fakeUuid = "00000000-0000-4000-8000-000000000000";
    const missingTripGet = await apiRequest(`/api/trips/${fakeUuid}/budget`, {
      headers: { Cookie: cookieA },
    });

    assert(
      crossGet.status === 403 && crossPut.status === 403 && missingTripGet.status === 404,
      "Prevent User B access/modification to User A's budget (403) and return 404 for missing trip",
      `crossGet=${crossGet.status}, crossPut=${crossPut.status}, missing=${missingTripGet.status}`
    );
  } catch (err) {
    console.error(`\n${colors.red}✖ Test Suite Aborted with Error:${colors.reset}`, err);
    process.exitCode = 1;
  } finally {
    if (createdUserIds.length > 0) {
      try {
        await prisma.users.deleteMany({
          where: { id: { in: createdUserIds } },
        });
        console.log(`\n  ${colors.cyan}ℹ Cleaned up ${createdUserIds.length} temporary test user(s) from Supabase.${colors.reset}`);
      } catch (cleanupErr) {
        console.warn("  ⚠ Cleanup warning:", cleanupErr.message);
      }
    }
    await prisma.$disconnect();

    if (serverProcess) {
      serverProcess.kill();
    }
  }

  console.log(`\n${colors.bold}${colors.cyan}-------------------------------------------------------------------------${colors.reset}`);
  console.log(`${colors.bold}Budget Management Integration Summary: ${colors.green}${passedTests} Passed${colors.reset} / ${totalTests} Total`);
  console.log(`${colors.bold}${colors.cyan}-------------------------------------------------------------------------${colors.reset}\n`);

  if (passedTests !== totalTests || totalTests === 0) {
    process.exit(1);
  }
}

runTests();
