/**
 * TripPlanner 2.0 - Phase 3.4 Real HTTP + Supabase PostgreSQL Activity Management Test Suite
 * Path: scripts/test-activities.js
 *
 * Tests all 15 required Phase 3.4 scenarios against the real Next.js API routes
 * and real Supabase PostgreSQL database, with automatic server lifecycle & cleanup.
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

const PORT = 3097;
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
      // Server still starting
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
  console.log(`${colors.bold}${colors.cyan}   TRIPPLANNER 2.0 - PHASE 3.4 ACTIVITY MANAGEMENT INTEGRATION SUITE    ${colors.reset}`);
  console.log(`${colors.bold}${colors.cyan}=========================================================================${colors.reset}\n`);

  const uniqueSuffix = Date.now().toString();
  const userAEmail = `__test_act_a_${uniqueSuffix}@tripplanner.internal`;
  const userAUsername = `__act_a_${uniqueSuffix.slice(-8)}`;
  const userBEmail = `__test_act_b_${uniqueSuffix}@tripplanner.internal`;
  const userBUsername = `__act_b_${uniqueSuffix.slice(-8)}`;
  const testPassword = "ActTestPassword123!";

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

    // Register User A & User B
    const regA = await apiRequest("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Activity Test User A",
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
        name: "Activity Test User B",
        username: userBUsername,
        email: userBEmail,
        password: testPassword,
      }),
    });
    const cookieB = extractCookieValue(regB.headers.get("set-cookie"));
    if (regB.json?.data?.user?.id) createdUserIds.push(regB.json.data.user.id);

    if (!cookieA || !cookieB) {
      throw new Error("Failed to register temporary test users.");
    }

    // Create Trip 1 & Trip 2 for User A, and Trip B for User B
    const trip1Res = await apiRequest("/api/trips", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        tripName: "Paris Heritage Tour",
        destination: "Paris",
        country: "France",
        numberOfDays: 2,
        currency: "EUR",
      }),
    });
    const trip1 = trip1Res.json?.data?.trip;
    const day1Id = trip1?.tripDays?.[0]?.id;

    const trip2Res = await apiRequest("/api/trips", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        tripName: "Lyon Culinary Weekend",
        destination: "Lyon",
        country: "France",
        numberOfDays: 1,
        currency: "EUR",
      }),
    });
    const trip2DayId = trip2Res.json?.data?.trip?.tripDays?.[0]?.id;

    const tripBRes = await apiRequest("/api/trips", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieB },
      body: JSON.stringify({
        tripName: "User B London Trip",
        destination: "London",
        country: "UK",
        numberOfDays: 1,
      }),
    });
    const tripBDayId = tripBRes.json?.data?.trip?.tripDays?.[0]?.id;

    if (!day1Id || !trip2DayId || !tripBDayId) {
      throw new Error("Failed to create initial trips/days for activity tests.");
    }

    // -------------------------------------------------------------------------
    // Scenario 6: Unauthenticated requests are rejected (401)
    // -------------------------------------------------------------------------
    const fakeUuid = "00000000-0000-4000-8000-000000000000";
    const unauthList = await apiRequest(`/api/days/${day1Id}/activities`);
    const unauthPost = await apiRequest(`/api/days/${day1Id}/activities`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ activityName: "Unauth Activity" }),
    });
    const unauthGetOne = await apiRequest(`/api/activities/${fakeUuid}`);
    const unauthPatch = await apiRequest(`/api/activities/${fakeUuid}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ activityName: "Unauth Patch" }),
    });
    const unauthDelete = await apiRequest(`/api/activities/${fakeUuid}`, {
      method: "DELETE",
    });

    assert(
      unauthList.status === 401 &&
        unauthPost.status === 401 &&
        unauthGetOne.status === 401 &&
        unauthPatch.status === 401 &&
        unauthDelete.status === 401,
      "Scenario 6: Unauthenticated requests are rejected (401 on GET/POST/GET-id/PATCH/DELETE)",
      `Statuses: ${unauthList.status}, ${unauthPost.status}, ${unauthGetOne.status}, ${unauthPatch.status}, ${unauthDelete.status}`
    );

    // -------------------------------------------------------------------------
    // Scenario 2: Authenticated user can create activities (+ trip currency inheritance)
    // -------------------------------------------------------------------------
    const createAfternoonRes = await apiRequest(`/api/days/${day1Id}/activities`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        tripDayId: tripBDayId, // Attempted mass-assignment to another user's day
        activityName: "Louvre Museum Visit",
        description: "Explore Renaissance galleries and Denon Wing.",
        location: "Rue de Rivoli, Paris",
        estimatedCost: 22,
        startTime: "14:00",
        endTime: "17:00",
        category: "tourism",
      }),
    });
    const actAfternoon = createAfternoonRes.json?.data?.activity;

    const createMorningRes = await apiRequest(`/api/days/${day1Id}/activities`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        activityName: "Seine Cafe Breakfast",
        location: "Saint-Germain-des-Pres",
        estimatedCost: 18.5,
        startTime: "08:30",
        endTime: "09:30",
        category: "dining",
      }),
    });
    const actMorning = createMorningRes.json?.data?.activity;

    assert(
      createAfternoonRes.status === 201 &&
        createMorningRes.status === 201 &&
        actAfternoon?.tripDayId === day1Id &&
        actAfternoon?.currency === "EUR" &&
        actMorning?.estimatedCost === 18.5,
      "Scenario 2: Authenticated user can create activities (inherits trip currency, blocks mass-assignment)",
      `statuses=${createAfternoonRes.status}/${createMorningRes.status}, dayMatch=${actAfternoon?.tripDayId === day1Id}, cur=${actAfternoon?.currency}`
    );

    // -------------------------------------------------------------------------
    // Scenarios 1 & 13: List activities & chronological startTime ordering
    // -------------------------------------------------------------------------
    const listActRes = await apiRequest(`/api/days/${day1Id}/activities`, {
      headers: { Cookie: cookieA },
    });
    const listedActivities = listActRes.json?.data?.activities || [];

    assert(
      listActRes.status === 200 &&
        listActRes.json?.data?.count === 2 &&
        listedActivities[0]?.id === actMorning.id &&
        listedActivities[0]?.startTime === "08:30" &&
        listedActivities[1]?.id === actAfternoon.id &&
        listedActivities[1]?.startTime === "14:00",
      "Scenarios 1 & 13: Authenticated user can list activities in chronological scheduled order",
      `count=${listActRes.json?.data?.count}, order=${listedActivities.map((a) => a.startTime).join(" -> ")}`
    );

    // -------------------------------------------------------------------------
    // Scenario 3: Retrieve an individual activity
    // -------------------------------------------------------------------------
    const getOneActRes = await apiRequest(`/api/activities/${actAfternoon.id}`, {
      headers: { Cookie: cookieA },
    });

    assert(
      getOneActRes.status === 200 &&
        getOneActRes.json?.data?.activity?.id === actAfternoon.id &&
        getOneActRes.json?.data?.activity?.tripDay?.tripId === trip1.id,
      "Scenario 3: Authenticated user can retrieve an individual activity",
      `status=${getOneActRes.status}, actName=${getOneActRes.json?.data?.activity?.activityName}`
    );

    // -------------------------------------------------------------------------
    // Scenario 4 & 14: Update activity (blocks protected tripDayId move across trips/days)
    // -------------------------------------------------------------------------
    const patchActRes = await apiRequest(`/api/activities/${actAfternoon.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        tripDayId: trip2DayId, // Attempt cross-trip day reassignment
        activityName: "Louvre Guided Evening Tour",
        estimatedCost: 45,
        startTime: "15:00",
        endTime: "18:00",
      }),
    });

    assert(
      patchActRes.status === 200 &&
        patchActRes.json?.data?.activity?.activityName === "Louvre Guided Evening Tour" &&
        patchActRes.json?.data?.activity?.estimatedCost === 45 &&
        patchActRes.json?.data?.activity?.tripDayId === day1Id,
      "Scenario 4: Authenticated user can update activity fields while tripDayId remains protected",
      `status=${patchActRes.status}, dayId=${patchActRes.json?.data?.activity?.tripDayId}`
    );

    // Verify trip2DayId remains completely isolated from trip1's activities
    const trip2ActsRes = await apiRequest(`/api/days/${trip2DayId}/activities`, {
      headers: { Cookie: cookieA },
    });

    assert(
      trip2ActsRes.status === 200 && trip2ActsRes.json?.data?.count === 0,
      "Scenario 14: Cross-trip activity isolation enforced (Trip 2 remains isolated)",
      `trip2ActCount=${trip2ActsRes.json?.data?.count}`
    );

    // -------------------------------------------------------------------------
    // Scenarios 7, 8, 9: User B cannot access, update, or delete User A's activities
    // -------------------------------------------------------------------------
    const crossListAct = await apiRequest(`/api/days/${day1Id}/activities`, {
      headers: { Cookie: cookieB },
    });
    const crossCreateAct = await apiRequest(`/api/days/${day1Id}/activities`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieB },
      body: JSON.stringify({ activityName: "Hijack Activity" }),
    });
    const crossGetOneAct = await apiRequest(`/api/activities/${actAfternoon.id}`, {
      headers: { Cookie: cookieB },
    });

    assert(
      crossListAct.status === 403 && crossCreateAct.status === 403 && crossGetOneAct.status === 403,
      "Scenario 7: User B cannot access User A's activities (403 Forbidden)",
      `Statuses: list=${crossListAct.status}, create=${crossCreateAct.status}, getOne=${crossGetOneAct.status}`
    );

    const crossPatchAct = await apiRequest(`/api/activities/${actAfternoon.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookieB },
      body: JSON.stringify({ activityName: "Hijacked" }),
    });

    assert(
      crossPatchAct.status === 403 && crossPatchAct.json?.error?.code === "FORBIDDEN",
      "Scenario 8: User B cannot update User A's activities (403 Forbidden)",
      `status=${crossPatchAct.status}`
    );

    const crossDeleteAct = await apiRequest(`/api/activities/${actAfternoon.id}`, {
      method: "DELETE",
      headers: { Cookie: cookieB },
    });

    assert(
      crossDeleteAct.status === 403 && crossDeleteAct.json?.error?.code === "FORBIDDEN",
      "Scenario 9: User B cannot delete User A's activities (403 Forbidden)",
      `status=${crossDeleteAct.status}`
    );

    // -------------------------------------------------------------------------
    // Scenarios 10 & 11: Invalid input & negative costs rejected
    // -------------------------------------------------------------------------
    const emptyNameRes = await apiRequest(`/api/days/${day1Id}/activities`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ activityName: "   " }),
    });
    const badTimeRes = await apiRequest(`/api/days/${day1Id}/activities`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        activityName: "Bad Time",
        startTime: "25:99",
      }),
    });
    const endBeforeStartRes = await apiRequest(`/api/days/${day1Id}/activities`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        activityName: "Inverted Time",
        startTime: "16:00",
        endTime: "10:00",
      }),
    });
    const badCategoryRes = await apiRequest(`/api/days/${day1Id}/activities`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        activityName: "Invalid Category",
        category: "unsupported_cat",
      }),
    });

    assert(
      emptyNameRes.status === 422 &&
        badTimeRes.status === 422 &&
        endBeforeStartRes.status === 422 &&
        badCategoryRes.status === 422,
      "Scenario 10: Invalid activity inputs rejected (422 for empty name, bad time, inverted range, invalid category)",
      `Statuses: name=${emptyNameRes.status}, time=${badTimeRes.status}, range=${endBeforeStartRes.status}, cat=${badCategoryRes.status}`
    );

    const negCostPost = await apiRequest(`/api/days/${day1Id}/activities`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        activityName: "Negative Cost",
        estimatedCost: -10,
      }),
    });
    const negCostPatch = await apiRequest(`/api/activities/${actAfternoon.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ estimatedCost: -5 }),
    });

    assert(
      negCostPost.status === 422 && negCostPatch.status === 422,
      "Scenario 11: Negative costs are rejected on POST and PATCH (422)",
      `post=${negCostPost.status}, patch=${negCostPatch.status}`
    );

    // -------------------------------------------------------------------------
    // Scenario 12: Missing activity & day IDs return 404
    // -------------------------------------------------------------------------
    const missingGetAct = await apiRequest(`/api/activities/${fakeUuid}`, {
      headers: { Cookie: cookieA },
    });
    const missingPatchAct = await apiRequest(`/api/activities/${fakeUuid}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ activityName: "Missing" }),
    });
    const missingDeleteAct = await apiRequest(`/api/activities/${fakeUuid}`, {
      method: "DELETE",
      headers: { Cookie: cookieA },
    });
    const missingDayActs = await apiRequest(`/api/days/${fakeUuid}/activities`, {
      headers: { Cookie: cookieA },
    });

    assert(
      missingGetAct.status === 404 &&
        missingPatchAct.status === 404 &&
        missingDeleteAct.status === 404 &&
        missingDayActs.status === 404,
      "Scenario 12: Missing activity and day IDs return 404 Not Found",
      `Statuses: ${missingGetAct.status}, ${missingPatchAct.status}, ${missingDeleteAct.status}, ${missingDayActs.status}`
    );

    // -------------------------------------------------------------------------
    // Scenario 5: Authenticated user can delete an activity
    // -------------------------------------------------------------------------
    const deleteActRes = await apiRequest(`/api/activities/${actAfternoon.id}`, {
      method: "DELETE",
      headers: { Cookie: cookieA },
    });
    const getAfterDelete = await apiRequest(`/api/activities/${actAfternoon.id}`, {
      headers: { Cookie: cookieA },
    });

    assert(
      deleteActRes.status === 200 &&
        deleteActRes.json?.data?.deleted === true &&
        getAfterDelete.status === 404,
      "Scenario 5: Authenticated user can delete an activity cleanly",
      `deleteStatus=${deleteActRes.status}, postDeleteGet=${getAfterDelete.status}`
    );

    // -------------------------------------------------------------------------
    // Scenario 15: Existing Trip CRUD & Day Management remain unaffected
    // -------------------------------------------------------------------------
    const tripVerifyRes = await apiRequest(`/api/trips/${trip1.id}`, {
      headers: { Cookie: cookieA },
    });
    const dayVerifyRes = await apiRequest(`/api/trips/${trip1.id}/days`, {
      headers: { Cookie: cookieA },
    });

    assert(
      tripVerifyRes.status === 200 &&
        dayVerifyRes.status === 200 &&
        dayVerifyRes.json?.data?.days?.[0]?.activities?.length === 1 &&
        dayVerifyRes.json?.data?.days?.[0]?.activities?.[0]?.id === actMorning.id,
      "Scenario 15: Existing Trip CRUD & Day Management remain unaffected with synced nested activities",
      `tripStatus=${tripVerifyRes.status}, dayStatus=${dayVerifyRes.status}, day1Acts=${dayVerifyRes.json?.data?.days?.[0]?.activities?.length}`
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
  console.log(`${colors.bold}Activity Management Integration Summary: ${colors.green}${passedTests} Passed${colors.reset} / ${totalTests} Total`);
  console.log(`${colors.bold}${colors.cyan}-------------------------------------------------------------------------${colors.reset}\n`);

  if (passedTests !== totalTests || totalTests === 0) {
    process.exit(1);
  }
}

runTests();
