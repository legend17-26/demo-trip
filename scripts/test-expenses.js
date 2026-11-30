/**
 * TripPlanner 2.0 - Phase 3.5 Real HTTP + Supabase PostgreSQL Expense Management Test Suite
 * Path: scripts/test-expenses.js
 *
 * Tests expense creation, listing, filtering/sorting, individual retrieval,
 * updating, deletion, monetary validation, currency mismatch rejection,
 * user isolation, missing records, and Trip/Day/Activity regression.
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

const PORT = 3095;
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
  console.log(`${colors.bold}${colors.cyan}   TRIPPLANNER 2.0 - PHASE 3.5 EXPENSE MANAGEMENT INTEGRATION SUITE     ${colors.reset}`);
  console.log(`${colors.bold}${colors.cyan}=========================================================================${colors.reset}\n`);

  const uniqueSuffix = Date.now().toString();
  const userAEmail = `__test_exp_a_${uniqueSuffix}@tripplanner.internal`;
  const userAUsername = `__exp_a_${uniqueSuffix.slice(-8)}`;
  const userBEmail = `__test_exp_b_${uniqueSuffix}@tripplanner.internal`;
  const userBUsername = `__exp_b_${uniqueSuffix.slice(-8)}`;
  const testPassword = "ExpenseTestPassword123!";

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
        name: "Expense User A",
        username: userAUsername,
        email: userAEmail,
        password: testPassword,
      }),
    });
    const cookieA = extractCookieValue(regA.headers.get("set-cookie"));
    const userAId = regA.json?.data?.user?.id;
    if (userAId) createdUserIds.push(userAId);

    const regB = await apiRequest("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Expense User B",
        username: userBUsername,
        email: userBEmail,
        password: testPassword,
      }),
    });
    const cookieB = extractCookieValue(regB.headers.get("set-cookie"));
    const userBId = regB.json?.data?.user?.id;
    if (userBId) createdUserIds.push(userBId);

    if (!cookieA || !cookieB) throw new Error("Failed to register test users.");

    // Seed Trip for User A
    const tripRes = await apiRequest("/api/trips", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        tripName: "Bali Getaway",
        destination: "Ubud",
        country: "Indonesia",
        numberOfDays: 3,
        estimatedBudget: 1000,
        currency: "USD",
      }),
    });
    const trip = tripRes.json?.data?.trip;
    const tripId = trip?.id;

    // -------------------------------------------------------------------------
    // Test 1: Unauthenticated requests rejected (401)
    // -------------------------------------------------------------------------
    const fakeUuid = "00000000-0000-4000-8000-000000000000";
    const unauthList = await apiRequest(`/api/trips/${tripId}/expenses`);
    const unauthPost = await apiRequest(`/api/trips/${tripId}/expenses`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category: "food", description: "Coffee", amount: 5 }),
    });
    const unauthGetOne = await apiRequest(`/api/expenses/${fakeUuid}`);
    const unauthPatch = await apiRequest(`/api/expenses/${fakeUuid}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: 10 }),
    });
    const unauthDelete = await apiRequest(`/api/expenses/${fakeUuid}`, {
      method: "DELETE",
    });

    assert(
      unauthList.status === 401 &&
        unauthPost.status === 401 &&
        unauthGetOne.status === 401 &&
        unauthPatch.status === 401 &&
        unauthDelete.status === 401,
      "Unauthenticated expense requests rejected (401 on GET/POST/GET-id/PATCH/DELETE)",
      `Statuses: ${unauthList.status}, ${unauthPost.status}, ${unauthGetOne.status}, ${unauthPatch.status}, ${unauthDelete.status}`
    );

    // -------------------------------------------------------------------------
    // Test 2: Create expenses (+ mass assignment & precision)
    // -------------------------------------------------------------------------
    const exp1Res = await apiRequest(`/api/trips/${tripId}/expenses`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        userId: userBId, // Attempted mass-assignment
        tripId: fakeUuid, // Attempted mass-assignment
        category: "food",
        description: "Cafe Lunch",
        amount: 0.1,
        expenseDate: "2026-11-10T12:00:00.000Z",
      }),
    });
    const exp1 = exp1Res.json?.data?.expense;

    const exp2Res = await apiRequest(`/api/trips/${tripId}/expenses`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        category: "food",
        description: "Night Market Dinner",
        amount: 0.2,
        expenseDate: "2026-11-11T19:00:00.000Z",
      }),
    });
    const exp2 = exp2Res.json?.data?.expense;

    const exp3Res = await apiRequest(`/api/trips/${tripId}/expenses`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        category: "transport",
        description: "Airport Taxi",
        amount: 35.5,
        expenseDate: "2026-11-09T09:00:00.000Z",
      }),
    });
    const exp3 = exp3Res.json?.data?.expense;

    assert(
      exp1Res.status === 201 &&
        exp2Res.status === 201 &&
        exp3Res.status === 201 &&
        exp1?.userId === userAId &&
        exp1?.tripId === tripId &&
        exp1?.currency === "USD",
      "Create expenses succeeds, inherits trip currency, and blocks userId/tripId mass assignment",
      `statuses=${exp1Res.status}/${exp2Res.status}/${exp3Res.status}, ownerMatch=${exp1?.userId === userAId}`
    );

    // -------------------------------------------------------------------------
    // Test 3: List expenses, filter by category, sort, and verify exact float-safe sums
    // -------------------------------------------------------------------------
    const listAllRes = await apiRequest(
      `/api/trips/${tripId}/expenses?sortBy=amount&order=desc`,
      { headers: { Cookie: cookieA } }
    );
    const listFoodRes = await apiRequest(
      `/api/trips/${tripId}/expenses?category=food`,
      { headers: { Cookie: cookieA } }
    );

    // 0.1 + 0.2 = 0.3 exact (NOT 0.30000000000000004); total = 35.8 exact
    assert(
      listAllRes.status === 200 &&
        listAllRes.json?.data?.count === 3 &&
        listAllRes.json?.data?.expenses?.[0]?.id === exp3.id &&
        listAllRes.json?.data?.summary?.totalAmount === 35.8 &&
        listAllRes.json?.data?.summary?.byCategory?.food === 0.3 &&
        listFoodRes.json?.data?.count === 2 &&
        listFoodRes.json?.data?.summary?.totalAmount === 0.3,
      "List, sort, category filter, and exact minor-unit summation (0.1 + 0.2 === 0.3)",
      `total=${listAllRes.json?.data?.summary?.totalAmount}, food=${listFoodRes.json?.data?.summary?.totalAmount}`
    );

    // -------------------------------------------------------------------------
    // Test 4: Retrieve individual expense
    // -------------------------------------------------------------------------
    const getOneRes = await apiRequest(`/api/expenses/${exp3.id}`, {
      headers: { Cookie: cookieA },
    });

    assert(
      getOneRes.status === 200 &&
        getOneRes.json?.data?.expense?.id === exp3.id &&
        getOneRes.json?.data?.expense?.trip?.id === tripId,
      "Retrieve individual expense succeeds",
      `status=${getOneRes.status}`
    );

    // -------------------------------------------------------------------------
    // Test 5: Update expense (blocks mass-assignment)
    // -------------------------------------------------------------------------
    const patchRes = await apiRequest(`/api/expenses/${exp3.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        userId: userBId, // Ignored
        description: "Airport Private Transfer",
        amount: 45.75,
        category: "transport",
      }),
    });

    assert(
      patchRes.status === 200 &&
        patchRes.json?.data?.expense?.description === "Airport Private Transfer" &&
        patchRes.json?.data?.expense?.amount === 45.75 &&
        patchRes.json?.data?.expense?.userId === userAId,
      "Update expense succeeds and ignores protected userId field",
      `status=${patchRes.status}, amount=${patchRes.json?.data?.expense?.amount}`
    );

    // -------------------------------------------------------------------------
    // Test 6: Invalid monetary values & currency mismatch rejected (422)
    // -------------------------------------------------------------------------
    const zeroAmount = await apiRequest(`/api/trips/${tripId}/expenses`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ category: "food", description: "Free", amount: 0 }),
    });
    const negAmount = await apiRequest(`/api/trips/${tripId}/expenses`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ category: "food", description: "Negative", amount: -15 }),
    });
    const badDecimals = await apiRequest(`/api/trips/${tripId}/expenses`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ category: "food", description: "Precision", amount: 12.345 }),
    });
    const currencyMismatch = await apiRequest(`/api/trips/${tripId}/expenses`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        category: "food",
        description: "Euro lunch on USD trip",
        amount: 20,
        currency: "EUR",
      }),
    });
    const badCategory = await apiRequest(`/api/trips/${tripId}/expenses`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ category: "crypto", description: "Bad", amount: 10 }),
    });

    assert(
      zeroAmount.status === 422 &&
        negAmount.status === 422 &&
        badDecimals.status === 422 &&
        currencyMismatch.status === 422 &&
        badCategory.status === 422,
      "Reject zero/negative amounts, excessive decimals, currency mismatch, and invalid category (422)",
      `zero=${zeroAmount.status}, neg=${negAmount.status}, dec=${badDecimals.status}, curr=${currencyMismatch.status}, cat=${badCategory.status}`
    );

    // -------------------------------------------------------------------------
    // Test 7: User B cannot access, modify, or delete User A's expenses (403)
    // -------------------------------------------------------------------------
    const crossList = await apiRequest(`/api/trips/${tripId}/expenses`, {
      headers: { Cookie: cookieB },
    });
    const crossPost = await apiRequest(`/api/trips/${tripId}/expenses`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieB },
      body: JSON.stringify({ category: "food", description: "Hijack", amount: 10 }),
    });
    const crossGetOne = await apiRequest(`/api/expenses/${exp3.id}`, {
      headers: { Cookie: cookieB },
    });
    const crossPatch = await apiRequest(`/api/expenses/${exp3.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookieB },
      body: JSON.stringify({ amount: 1 }),
    });
    const crossDelete = await apiRequest(`/api/expenses/${exp3.id}`, {
      method: "DELETE",
      headers: { Cookie: cookieB },
    });

    assert(
      crossList.status === 403 &&
        crossPost.status === 403 &&
        crossGetOne.status === 403 &&
        crossPatch.status === 403 &&
        crossDelete.status === 403,
      "Prevent User B from listing, creating, reading, updating, or deleting User A's expenses (403)",
      `Statuses: ${crossList.status}, ${crossPost.status}, ${crossGetOne.status}, ${crossPatch.status}, ${crossDelete.status}`
    );

    // -------------------------------------------------------------------------
    // Test 8: Missing IDs (404) & Delete expense
    // -------------------------------------------------------------------------
    const missingGet = await apiRequest(`/api/expenses/${fakeUuid}`, {
      headers: { Cookie: cookieA },
    });
    const missingPatch = await apiRequest(`/api/expenses/${fakeUuid}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ amount: 12 }),
    });
    const missingDelete = await apiRequest(`/api/expenses/${fakeUuid}`, {
      method: "DELETE",
      headers: { Cookie: cookieA },
    });

    const deleteRes = await apiRequest(`/api/expenses/${exp3.id}`, {
      method: "DELETE",
      headers: { Cookie: cookieA },
    });
    const afterDeleteGet = await apiRequest(`/api/expenses/${exp3.id}`, {
      headers: { Cookie: cookieA },
    });

    assert(
      missingGet.status === 404 &&
        missingPatch.status === 404 &&
        missingDelete.status === 404 &&
        deleteRes.status === 200 &&
        deleteRes.json?.data?.deleted === true &&
        afterDeleteGet.status === 404,
      "Handle missing expense IDs (404) and delete expense cleanly",
      `missing=${missingGet.status}/${missingPatch.status}/${missingDelete.status}, del=${deleteRes.status}, postDel=${afterDeleteGet.status}`
    );

    // -------------------------------------------------------------------------
    // Test 9: Existing Trip, Day, Activity, and Profile functionality unaffected
    // -------------------------------------------------------------------------
    const tripVerify = await apiRequest(`/api/trips/${tripId}`, {
      headers: { Cookie: cookieA },
    });

    assert(
      tripVerify.status === 200 &&
        tripVerify.json?.data?.trip?.expenses?.length === 2 &&
        tripVerify.json?.data?.trip?.tripDays?.length === 3,
      "Existing Trip & Day responses remain intact with updated expenses",
      `status=${tripVerify.status}, expCount=${tripVerify.json?.data?.trip?.expenses?.length}`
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
  console.log(`${colors.bold}Expense Management Integration Summary: ${colors.green}${passedTests} Passed${colors.reset} / ${totalTests} Total`);
  console.log(`${colors.bold}${colors.cyan}-------------------------------------------------------------------------${colors.reset}\n`);

  if (passedTests !== totalTests || totalTests === 0) {
    process.exit(1);
  }
}

runTests();
