/**
 * TripPlanner 2.0 - Phase 3.3 Real HTTP + Supabase PostgreSQL Day Management Integration Suite
 * Path: scripts/test-days.js
 *
 * Tests all 13 required Phase 3.3 scenarios against the real Next.js API routes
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

const PORT = 3098;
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
  console.log(`${colors.bold}${colors.cyan}   TRIPPLANNER 2.0 - PHASE 3.3 DAY MANAGEMENT INTEGRATION SUITE         ${colors.reset}`);
  console.log(`${colors.bold}${colors.cyan}=========================================================================${colors.reset}\n`);

  const uniqueSuffix = Date.now().toString();
  const userAEmail = `__test_day_a_${uniqueSuffix}@tripplanner.internal`;
  const userAUsername = `__day_a_${uniqueSuffix.slice(-8)}`;
  const userBEmail = `__test_day_b_${uniqueSuffix}@tripplanner.internal`;
  const userBUsername = `__day_b_${uniqueSuffix.slice(-8)}`;
  const testPassword = "DayTestPassword123!";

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
        name: "Day Test User A",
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
        name: "Day Test User B",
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

    // Create Trip 1 (2 days) & Trip 2 (1 day) for User A, and Trip B (1 day) for User B
    const trip1Res = await apiRequest("/api/trips", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        tripName: "Tokyo Explorer",
        destination: "Tokyo",
        country: "Japan",
        startDate: "2026-12-01T00:00:00.000Z",
        numberOfDays: 2,
      }),
    });
    const trip1Id = trip1Res.json?.data?.trip?.id;

    const trip2Res = await apiRequest("/api/trips", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        tripName: "Osaka Short Trip",
        destination: "Osaka",
        country: "Japan",
        numberOfDays: 1,
      }),
    });
    const trip2OtherDayId = trip2Res.json?.data?.trip?.tripDays?.[0]?.id;

    if (!trip1Id || !trip2OtherDayId) {
      throw new Error("Failed to seed initial trips for day testing.");
    }

    // -------------------------------------------------------------------------
    // Scenario 8: Unauthenticated requests are rejected (401)
    // -------------------------------------------------------------------------
    const fakeUuid = "00000000-0000-4000-8000-000000000000";
    const unauthList = await apiRequest(`/api/trips/${trip1Id}/days`);
    const unauthCreate = await apiRequest(`/api/trips/${trip1Id}/days`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Unauth Day" }),
    });
    const unauthPatch = await apiRequest(`/api/days/${fakeUuid}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Unauth Patch" }),
    });
    const unauthDelete = await apiRequest(`/api/days/${fakeUuid}`, {
      method: "DELETE",
    });
    const unauthReorder = await apiRequest(`/api/trips/${trip1Id}/days/reorder`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderedDayIds: [fakeUuid] }),
    });

    assert(
      unauthList.status === 401 &&
        unauthCreate.status === 401 &&
        unauthPatch.status === 401 &&
        unauthDelete.status === 401 &&
        unauthReorder.status === 401,
      "Scenario 8: Unauthenticated requests are rejected (401 on GET/POST/PATCH/DELETE/REORDER)",
      `Statuses: ${unauthList.status}, ${unauthCreate.status}, ${unauthPatch.status}, ${unauthDelete.status}, ${unauthReorder.status}`
    );

    // -------------------------------------------------------------------------
    // Scenario 1: Authenticated user can list trip days (sorted ascending)
    // -------------------------------------------------------------------------
    const listDaysRes = await apiRequest(`/api/trips/${trip1Id}/days`, {
      headers: { Cookie: cookieA },
    });
    const initialDays = listDaysRes.json?.data?.days || [];

    assert(
      listDaysRes.status === 200 &&
        listDaysRes.json?.data?.count === 2 &&
        initialDays[0]?.dayNumber === 1 &&
        initialDays[1]?.dayNumber === 2,
      "Scenario 1: Authenticated user can list trip days sorted by dayNumber ascending",
      `count=${listDaysRes.json?.data?.count}, nums=${initialDays.map((d) => d.dayNumber).join(",")}`
    );

    // -------------------------------------------------------------------------
    // Scenario 2: Authenticated user can create a day (auto dayNumber = 3)
    // -------------------------------------------------------------------------
    const createDayRes = await apiRequest(`/api/trips/${trip1Id}/days`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        tripId: "99999999-9999-4999-8999-999999999999", // Attempted mass-assignment override
        title: "Shibuya & Meiji Shrine",
        description: "Morning shrine walk and evening Shibuya Crossing.",
      }),
    });
    const day3 = createDayRes.json?.data?.day;

    assert(
      createDayRes.status === 201 &&
        day3?.tripId === trip1Id &&
        day3?.dayNumber === 3 &&
        day3?.title === "Shibuya & Meiji Shrine",
      "Scenario 2: Authenticated user can create a day with auto-assigned dayNumber (3)",
      `status=${createDayRes.status}, dayNumber=${day3?.dayNumber}, tripId=${day3?.tripId}`
    );

    // -------------------------------------------------------------------------
    // Scenario 9: Duplicate day numbers are prevented (409)
    // -------------------------------------------------------------------------
    const dupCreateRes = await apiRequest(`/api/trips/${trip1Id}/days`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        dayNumber: 2,
        title: "Duplicate Day Two",
      }),
    });

    const dupPatchRes = await apiRequest(`/api/days/${day3.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ dayNumber: 1 }),
    });

    assert(
      dupCreateRes.status === 409 &&
        dupCreateRes.json?.error?.code === "DUPLICATE_DAY_NUMBER" &&
        dupPatchRes.status === 409 &&
        dupPatchRes.json?.error?.code === "DUPLICATE_DAY_NUMBER",
      "Scenario 9: Duplicate day numbers are prevented on POST and PATCH (409 Conflict)",
      `dupCreate=${dupCreateRes.status}, dupPatch=${dupPatchRes.status}`
    );

    // -------------------------------------------------------------------------
    // Scenario 3: Authenticated user can update a day
    // -------------------------------------------------------------------------
    const updateDayRes = await apiRequest(`/api/days/${day3.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        title: "Harajuku, Meiji Shrine & Shibuya",
        description: "Updated full-day cultural itinerary.",
      }),
    });

    assert(
      updateDayRes.status === 200 &&
        updateDayRes.json?.data?.day?.title === "Harajuku, Meiji Shrine & Shibuya" &&
        updateDayRes.json?.data?.day?.dayNumber === 3,
      "Scenario 3: Authenticated user can update a day",
      `status=${updateDayRes.status}, title=${updateDayRes.json?.data?.day?.title}`
    );

    // -------------------------------------------------------------------------
    // Scenario 11: Day reordering works safely inside transaction (and prevents cross-trip)
    // -------------------------------------------------------------------------
    const day1Id = initialDays[0].id;
    const day2Id = initialDays[1].id;
    const day3Id = day3.id;

    // Cross-trip reorder attempt should be rejected
    const crossTripReorder = await apiRequest(`/api/trips/${trip1Id}/days/reorder`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        orderedDayIds: [day1Id, day2Id, trip2OtherDayId],
      }),
    });

    // Valid reorder: reverse order [day3, day1, day2]
    const reorderRes = await apiRequest(`/api/trips/${trip1Id}/days/reorder`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        orderedDayIds: [day3Id, day1Id, day2Id],
      }),
    });
    const reorderedDays = reorderRes.json?.data?.days || [];

    assert(
      crossTripReorder.status === 422 &&
        reorderRes.status === 200 &&
        reorderedDays[0]?.id === day3Id &&
        reorderedDays[0]?.dayNumber === 1 &&
        reorderedDays[1]?.id === day1Id &&
        reorderedDays[1]?.dayNumber === 2 &&
        reorderedDays[2]?.id === day2Id &&
        reorderedDays[2]?.dayNumber === 3,
      "Scenario 11: Day reordering respects unique constraint sequentially & blocks cross-trip IDs",
      `crossTrip=${crossTripReorder.status}, reorder=${reorderRes.status}, order=${reorderedDays.map((d) => d.id.slice(0, 6) + ":" + d.dayNumber).join(",")}`
    );

    // -------------------------------------------------------------------------
    // Scenarios 5, 6, 7: Cross-user isolation (User B cannot access/modify/delete User A's days)
    // -------------------------------------------------------------------------
    const crossListDays = await apiRequest(`/api/trips/${trip1Id}/days`, {
      headers: { Cookie: cookieB },
    });
    const crossCreateDay = await apiRequest(`/api/trips/${trip1Id}/days`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieB },
      body: JSON.stringify({ title: "Hijack Day" }),
    });
    const crossReorderDay = await apiRequest(`/api/trips/${trip1Id}/days/reorder`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: cookieB },
      body: JSON.stringify({ orderedDayIds: [day1Id, day2Id, day3Id] }),
    });

    assert(
      crossListDays.status === 403 && crossCreateDay.status === 403 && crossReorderDay.status === 403,
      "Scenario 5: User B cannot access/list/create/reorder User A's trip days (403 Forbidden)",
      `Statuses: list=${crossListDays.status}, create=${crossCreateDay.status}, reorder=${crossReorderDay.status}`
    );

    const crossPatchDay = await apiRequest(`/api/days/${day3Id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookieB },
      body: JSON.stringify({ title: "Hijacked Title" }),
    });

    assert(
      crossPatchDay.status === 403 && crossPatchDay.json?.error?.code === "FORBIDDEN",
      "Scenario 6: User B cannot modify User A's day (403 Forbidden)",
      `status=${crossPatchDay.status}`
    );

    const crossDeleteDay = await apiRequest(`/api/days/${day3Id}`, {
      method: "DELETE",
      headers: { Cookie: cookieB },
    });

    assert(
      crossDeleteDay.status === 403 && crossDeleteDay.json?.error?.code === "FORBIDDEN",
      "Scenario 7: User B cannot delete User A's day (403 Forbidden)",
      `status=${crossDeleteDay.status}`
    );

    // -------------------------------------------------------------------------
    // Scenario 10: Invalid inputs are rejected
    // -------------------------------------------------------------------------
    const invalidTitle = await apiRequest(`/api/trips/${trip1Id}/days`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ title: "   " }),
    });
    const invalidDayNum = await apiRequest(`/api/trips/${trip1Id}/days`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ title: "Bad Number", dayNumber: 0 }),
    });
    const invalidDayUuid = await apiRequest("/api/days/not-a-uuid", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ title: "Valid" }),
    });
    const dupIdsReorder = await apiRequest(`/api/trips/${trip1Id}/days/reorder`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ orderedDayIds: [day1Id, day1Id] }),
    });
    const missingDayPatch = await apiRequest(`/api/days/${fakeUuid}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ title: "Missing" }),
    });

    assert(
      invalidTitle.status === 422 &&
        invalidDayNum.status === 422 &&
        invalidDayUuid.status === 422 &&
        dupIdsReorder.status === 422 &&
        missingDayPatch.status === 404,
      "Scenario 10: Invalid inputs & missing day IDs are rejected (422 / 404)",
      `Statuses: title=${invalidTitle.status}, num=${invalidDayNum.status}, uuid=${invalidDayUuid.status}, dupReorder=${dupIdsReorder.status}, missing=${missingDayPatch.status}`
    );

    // -------------------------------------------------------------------------
    // Scenarios 4 & 12: Delete day safely (re-sequences) + Activity cascade deletion
    // -------------------------------------------------------------------------
    // Seed a temporary activity under day1Id (currently dayNumber 2) via Prisma to test cascade
    const seededActivity = await prisma.activities.create({
      data: {
        tripDayId: day1Id,
        activityName: "Temp Cascade Check Activity",
        location: "Tokyo Tower",
        estimatedCost: 25,
        currency: "USD",
        category: "sight",
      },
    });

    const deleteDayRes = await apiRequest(`/api/days/${day1Id}`, {
      method: "DELETE",
      headers: { Cookie: cookieA },
    });

    const afterDeleteDaysRes = await apiRequest(`/api/trips/${trip1Id}/days`, {
      headers: { Cookie: cookieA },
    });
    const remainingDays = afterDeleteDaysRes.json?.data?.days || [];
    const remainingActivityCount = await prisma.activities.count({
      where: { id: seededActivity.id },
    });

    assert(
      deleteDayRes.status === 200 &&
        deleteDayRes.json?.data?.deleted === true &&
        remainingDays.length === 2 &&
        remainingDays[0]?.dayNumber === 1 &&
        remainingDays[1]?.dayNumber === 2,
      "Scenario 4: Authenticated user can delete a day and remaining days stay sequential (1, 2)",
      `deleteStatus=${deleteDayRes.status}, remainingNums=${remainingDays.map((d) => d.dayNumber).join(",")}`
    );

    assert(
      remainingActivityCount === 0,
      "Scenario 12: Activity cascade deletion works when parent TripDay is deleted",
      `remainingActivityCount=${remainingActivityCount}`
    );

    // -------------------------------------------------------------------------
    // Scenario 13: Existing Trip CRUD remains unaffected (and numberOfDays synced)
    // -------------------------------------------------------------------------
    const tripCheckRes = await apiRequest(`/api/trips/${trip1Id}`, {
      headers: { Cookie: cookieA },
    });

    assert(
      tripCheckRes.status === 200 &&
        tripCheckRes.json?.data?.trip?.numberOfDays === 2 &&
        tripCheckRes.json?.data?.trip?.tripDays?.length === 2,
      "Scenario 13: Existing Trip CRUD functionality remains unaffected with synced numberOfDays",
      `status=${tripCheckRes.status}, numberOfDays=${tripCheckRes.json?.data?.trip?.numberOfDays}`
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
  console.log(`${colors.bold}Day Management Integration Summary: ${colors.green}${passedTests} Passed${colors.reset} / ${totalTests} Total`);
  console.log(`${colors.bold}${colors.cyan}-------------------------------------------------------------------------${colors.reset}\n`);

  if (passedTests !== totalTests || totalTests === 0) {
    process.exit(1);
  }
}

runTests();
