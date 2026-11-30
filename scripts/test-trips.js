/**
 * TripPlanner 2.0 - Phase 3.2 Real HTTP + Supabase PostgreSQL Trip API Test Suite
 * Path: scripts/test-trips.js
 *
 * Tests all 12 required Phase 3.2 scenarios against the real Next.js API routes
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

const PORT = 3099;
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
  console.log(`${colors.bold}${colors.cyan}   TRIPPLANNER 2.0 - PHASE 3.2 TRIP CRUD LIVE INTEGRATION SUITE         ${colors.reset}`);
  console.log(`${colors.bold}${colors.cyan}=========================================================================${colors.reset}\n`);

  const uniqueSuffix = Date.now().toString();
  const userAEmail = `__test_trip_a_${uniqueSuffix}@tripplanner.internal`;
  const userAUsername = `__trip_a_${uniqueSuffix.slice(-8)}`;
  const userBEmail = `__test_trip_b_${uniqueSuffix}@tripplanner.internal`;
  const userBUsername = `__trip_b_${uniqueSuffix.slice(-8)}`;
  const testPassword = "TripTestPassword123!";

  const createdUserIds = [];
  let serverProcess = null;

  try {
    // Spawn production Next.js server on isolated test port
    const nextBin = path.join(__dirname, "..", "node_modules", "next", "dist", "bin", "next");
    serverProcess = spawn(process.execPath, [nextBin, "start", "-p", String(PORT), "-H", "127.0.0.1"], {
      cwd: path.join(__dirname, ".."),
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, NODE_ENV: "production" },
    });

    await waitForServer(BASE_URL);
    console.log(`  ${colors.cyan}ℹ Connected to live Next.js server at ${BASE_URL}${colors.reset}\n`);

    // Register User A & User B via real /api/auth/register
    const regA = await apiRequest("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Trip Test User A",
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
        name: "Trip Test User B",
        username: userBUsername,
        email: userBEmail,
        password: testPassword,
      }),
    });
    const cookieB = extractCookieValue(regB.headers.get("set-cookie"));
    if (regB.json?.data?.user?.id) createdUserIds.push(regB.json.data.user.id);

    if (!cookieA || !cookieB || regA.status !== 201 || regB.status !== 201) {
      throw new Error(`Failed to register test users: regA=${regA.status}, regB=${regB.status}`);
    }

    // -------------------------------------------------------------------------
    // Scenario 6: Unauthenticated requests are rejected (401)
    // -------------------------------------------------------------------------
    const unauthGet = await apiRequest("/api/trips");
    const unauthPost = await apiRequest("/api/trips", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tripName: "Unauth Trip",
        destination: "Paris",
        country: "France",
      }),
    });
    const fakeUuid = "00000000-0000-4000-8000-000000000000";
    const unauthGetOne = await apiRequest(`/api/trips/${fakeUuid}`);
    const unauthPatch = await apiRequest(`/api/trips/${fakeUuid}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tripName: "Hack" }),
    });
    const unauthDelete = await apiRequest(`/api/trips/${fakeUuid}`, {
      method: "DELETE",
    });

    assert(
      unauthGet.status === 401 &&
        unauthPost.status === 401 &&
        unauthGetOne.status === 401 &&
        unauthPatch.status === 401 &&
        unauthDelete.status === 401,
      "Scenario 6: Unauthenticated requests are rejected (401 on GET/POST/GET-id/PATCH/DELETE)",
      `Statuses: ${unauthGet.status}, ${unauthPost.status}, ${unauthGetOne.status}, ${unauthPatch.status}, ${unauthDelete.status}`
    );

    // -------------------------------------------------------------------------
    // Scenario 1: Authenticated user can create a trip (+ mass assignment check)
    // -------------------------------------------------------------------------
    const userBId = regB.json.data.user.id;
    const userAId = regA.json.data.user.id;

    const createRes = await apiRequest("/api/trips", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieA,
      },
      body: JSON.stringify({
        userId: userBId, // Attempted mass-assignment injection
        tripName: "Kyoto Autumn Escape",
        destination: "Kyoto",
        country: "Japan",
        startDate: "2026-11-15T00:00:00.000Z",
        endDate: "2026-11-18T00:00:00.000Z",
        numberOfDays: 4,
        numberOfTravellers: 2,
        travelType: "Couple",
        budgetTier: "moderate",
        estimatedBudget: 2400,
        currency: "USD",
        status: "ACTIVE",
      }),
    });

    const createdTrip = createRes.json?.data?.trip;
    const tripAId = createdTrip?.id;

    assert(
      createRes.status === 201 &&
        createRes.json?.success === true &&
        createdTrip?.userId === userAId &&
        createdTrip?.tripName === "Kyoto Autumn Escape" &&
        createdTrip?.tripDays?.length === 4 &&
        createdTrip?.budget?.totalEstimatedCost === 2400,
      "Scenario 1: Authenticated user can create a trip (with transaction days/budget & mass-assignment ignored)",
      `status=${createRes.status}, ownerMatch=${createdTrip?.userId === userAId}, days=${createdTrip?.tripDays?.length}`
    );

    // Create a second trip for User A to test sorting/filtering
    const createSecondRes = await apiRequest("/api/trips", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieA,
      },
      body: JSON.stringify({
        tripName: "Swiss Alps Draft",
        destination: "Interlaken",
        country: "Switzerland",
        numberOfDays: 5,
        numberOfTravellers: 1,
        travelType: "Solo",
        budgetTier: "luxury",
        estimatedBudget: 4500,
        currency: "CHF",
        status: "DRAFT",
      }),
    });
    const tripA2Id = createSecondRes.json?.data?.trip?.id;

    // -------------------------------------------------------------------------
    // Scenario 2: Authenticated user can retrieve their trips (list + filter + sort)
    // -------------------------------------------------------------------------
    const listRes = await apiRequest("/api/trips?sortBy=estimatedBudget&order=desc", {
      headers: { Cookie: cookieA },
    });
    const filteredListRes = await apiRequest("/api/trips?status=ACTIVE&search=Kyoto", {
      headers: { Cookie: cookieA },
    });

    assert(
      listRes.status === 200 &&
        listRes.json?.data?.count === 2 &&
        listRes.json?.data?.trips?.[0]?.id === tripA2Id &&
        filteredListRes.json?.data?.count === 1 &&
        filteredListRes.json?.data?.trips?.[0]?.id === tripAId,
      "Scenario 2: Authenticated user can retrieve, filter, and sort their trips",
      `totalCount=${listRes.json?.data?.count}, filteredCount=${filteredListRes.json?.data?.count}`
    );

    // -------------------------------------------------------------------------
    // Scenario 3: User can retrieve an individual trip
    // -------------------------------------------------------------------------
    const getOneRes = await apiRequest(`/api/trips/${tripAId}`, {
      headers: { Cookie: cookieA },
    });

    assert(
      getOneRes.status === 200 &&
        getOneRes.json?.data?.trip?.id === tripAId &&
        getOneRes.json?.data?.trip?.destination === "Kyoto" &&
        Array.isArray(getOneRes.json?.data?.trip?.tripDays),
      "Scenario 3: User can retrieve an individual trip",
      `status=${getOneRes.status}, dest=${getOneRes.json?.data?.trip?.destination}`
    );

    // -------------------------------------------------------------------------
    // Scenario 4: User can update their trip
    // -------------------------------------------------------------------------
    const patchRes = await apiRequest(`/api/trips/${tripAId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieA,
      },
      body: JSON.stringify({
        userId: userBId, // Attempted ownership hijack via PATCH
        tripName: "Kyoto & Osaka Autumn Escape",
        numberOfTravellers: 3,
        estimatedBudget: 3100,
        status: "COMPLETED",
      }),
    });

    const patchedTrip = patchRes.json?.data?.trip;
    assert(
      patchRes.status === 200 &&
        patchedTrip?.tripName === "Kyoto & Osaka Autumn Escape" &&
        patchedTrip?.numberOfTravellers === 3 &&
        patchedTrip?.estimatedBudget === 3100 &&
        patchedTrip?.status === "COMPLETED" &&
        patchedTrip?.userId === userAId,
      "Scenario 4: User can update their trip (with ownership intact)",
      `status=${patchRes.status}, name=${patchedTrip?.tripName}, userId=${patchedTrip?.userId}`
    );

    // -------------------------------------------------------------------------
    // Scenario 7: User A (or User B) cannot access another user's trip
    // -------------------------------------------------------------------------
    const crossListRes = await apiRequest("/api/trips", {
      headers: { Cookie: cookieB },
    });
    const crossGetOneRes = await apiRequest(`/api/trips/${tripAId}`, {
      headers: { Cookie: cookieB },
    });

    assert(
      crossListRes.status === 200 &&
        crossListRes.json?.data?.count === 0 &&
        crossGetOneRes.status === 403 &&
        crossGetOneRes.json?.error?.code === "FORBIDDEN",
      "Scenario 7: User B cannot access User A's trip (403 Forbidden & isolated list)",
      `listCountForB=${crossListRes.json?.data?.count}, getOneStatus=${crossGetOneRes.status}`
    );

    // -------------------------------------------------------------------------
    // Scenario 8: User B cannot modify User A's trip
    // -------------------------------------------------------------------------
    const crossPatchRes = await apiRequest(`/api/trips/${tripAId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieB,
      },
      body: JSON.stringify({ tripName: "Hijacked Trip" }),
    });

    assert(
      crossPatchRes.status === 403 && crossPatchRes.json?.error?.code === "FORBIDDEN",
      "Scenario 8: User B cannot modify User A's trip (403 Forbidden)",
      `status=${crossPatchRes.status}, code=${crossPatchRes.json?.error?.code}`
    );

    // -------------------------------------------------------------------------
    // Scenario 9: User B cannot delete User A's trip
    // -------------------------------------------------------------------------
    const crossDeleteRes = await apiRequest(`/api/trips/${tripAId}`, {
      method: "DELETE",
      headers: { Cookie: cookieB },
    });
    const verifyStillExists = await apiRequest(`/api/trips/${tripAId}`, {
      headers: { Cookie: cookieA },
    });

    assert(
      crossDeleteRes.status === 403 && verifyStillExists.status === 200,
      "Scenario 9: User B cannot delete User A's trip (403 Forbidden, record preserved)",
      `deleteStatus=${crossDeleteRes.status}, verifyStatus=${verifyStillExists.status}`
    );

    // -------------------------------------------------------------------------
    // Scenario 10: Invalid inputs are rejected
    // -------------------------------------------------------------------------
    const invalidDateRes = await apiRequest("/api/trips", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieA,
      },
      body: JSON.stringify({
        tripName: "Bad Dates",
        destination: "Rome",
        country: "Italy",
        startDate: "2026-12-10T00:00:00.000Z",
        endDate: "2026-12-05T00:00:00.000Z", // End before start
      }),
    });

    const invalidUuidRes = await apiRequest("/api/trips/not-a-valid-uuid", {
      headers: { Cookie: cookieA },
    });

    const invalidBudgetRes = await apiRequest(`/api/trips/${tripAId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieA,
      },
      body: JSON.stringify({ estimatedBudget: -500 }),
    });

    const malformedJsonRes = await apiRequest("/api/trips", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieA,
      },
      body: "{bad json",
    });

    assert(
      invalidDateRes.status === 422 &&
        invalidUuidRes.status === 422 &&
        invalidBudgetRes.status === 422 &&
        malformedJsonRes.status === 400,
      "Scenario 10: Invalid inputs & malformed payloads are rejected (422 / 400)",
      `Statuses: date=${invalidDateRes.status}, uuid=${invalidUuidRes.status}, budget=${invalidBudgetRes.status}, json=${malformedJsonRes.status}`
    );

    // -------------------------------------------------------------------------
    // Scenario 11: Missing trip IDs return appropriate errors (404)
    // -------------------------------------------------------------------------
    const missingGet = await apiRequest(`/api/trips/${fakeUuid}`, {
      headers: { Cookie: cookieA },
    });
    const missingPatch = await apiRequest(`/api/trips/${fakeUuid}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ tripName: "Non-existent" }),
    });
    const missingDelete = await apiRequest(`/api/trips/${fakeUuid}`, {
      method: "DELETE",
      headers: { Cookie: cookieA },
    });

    assert(
      missingGet.status === 404 && missingPatch.status === 404 && missingDelete.status === 404,
      "Scenario 11: Missing trip IDs return 404 Not Found on GET, PATCH, and DELETE",
      `Statuses: ${missingGet.status}, ${missingPatch.status}, ${missingDelete.status}`
    );

    // -------------------------------------------------------------------------
    // Scenario 5: User can delete their trip (cascades cleanly)
    // -------------------------------------------------------------------------
    const deleteRes = await apiRequest(`/api/trips/${tripAId}`, {
      method: "DELETE",
      headers: { Cookie: cookieA },
    });
    const afterDeleteGet = await apiRequest(`/api/trips/${tripAId}`, {
      headers: { Cookie: cookieA },
    });
    const orphanDaysCount = await prisma.tripDays.count({ where: { tripId: tripAId } });
    const orphanBudgetCount = await prisma.budgets.count({ where: { tripId: tripAId } });

    assert(
      deleteRes.status === 200 &&
        deleteRes.json?.data?.deleted === true &&
        afterDeleteGet.status === 404 &&
        orphanDaysCount === 0 &&
        orphanBudgetCount === 0,
      "Scenario 5: User can delete their trip (cascades TripDays & Budgets cleanly)",
      `deleteStatus=${deleteRes.status}, postDeleteGet=${afterDeleteGet.status}, orphanDays=${orphanDaysCount}`
    );

    // -------------------------------------------------------------------------
    // Scenario 12: Existing authentication & profile stats remain functional
    // -------------------------------------------------------------------------
    const meRes = await apiRequest("/api/auth/me", {
      headers: { Cookie: cookieA },
    });
    const profileRes = await apiRequest("/api/profile", {
      headers: { Cookie: cookieA },
    });
    const logoutRes = await apiRequest("/api/auth/logout", {
      method: "POST",
      headers: { Cookie: cookieA },
    });
    const afterLogoutMe = await apiRequest("/api/auth/me", {
      headers: { Cookie: cookieA },
    });

    assert(
      meRes.status === 200 &&
        profileRes.status === 200 &&
        profileRes.json?.data?.stats?.savedTripsCount === 1 &&
        logoutRes.status === 200 &&
        afterLogoutMe.status === 401,
      "Scenario 12: Existing auth & profile stats remain unaffected and accurate",
      `me=${meRes.status}, profileTrips=${profileRes.json?.data?.stats?.savedTripsCount}, postLogout=${afterLogoutMe.status}`
    );
  } catch (err) {
    console.error(`\n${colors.red}✖ Test Suite Aborted with Error:${colors.reset}`, err);
    process.exitCode = 1;
  } finally {
    // Cleanup temporary test users (cascades remaining trips, sessions, profiles)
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
  console.log(`${colors.bold}Trip CRUD Integration Summary: ${colors.green}${passedTests} Passed${colors.reset} / ${totalTests} Total`);
  console.log(`${colors.bold}${colors.cyan}-------------------------------------------------------------------------${colors.reset}\n`);

  if (passedTests !== totalTests || totalTests === 0) {
    process.exit(1);
  }
}

runTests();
