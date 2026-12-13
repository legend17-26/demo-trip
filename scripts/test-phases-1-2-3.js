/**
 * TripPlanner 2.0 - Phase 1, 2 & 3 Verification Suite
 * Path: scripts/test-phases-1-2-3.js
 *
 * Phase 1: Automatic Inclusive Trip Duration Calculation & Validation
 * Phase 2: Automatic ISO 3166-1 Country -> ISO 4217 Currency Selection & Override
 * Phase 3: Overpass Ban/HTML/429/5xx Failover, OSM Nominatim Fallback, & Flights Handoff
 */

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const Module = require("module");
const ts = require("typescript");

const ROOT = path.resolve(__dirname, "..");
const SRC = path.join(ROOT, "src");

let passed = 0;
let failed = 0;

function assert(cond, name, detail = "") {
  if (cond) {
    passed++;
    console.log(`  \x1b[32m✔ PASS\x1b[0m ${name}`);
  } else {
    failed++;
    console.error(`  \x1b[31m✖ FAIL\x1b[0m ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

const moduleCache = new Map();
function loadTsModule(relPath, customMocks = {}) {
  const fullPath = path.resolve(SRC, relPath);
  const cacheKey = fullPath + JSON.stringify(Object.keys(customMocks).sort());
  if (moduleCache.has(cacheKey)) return moduleCache.get(cacheKey);
  const source = fs.readFileSync(fullPath, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
    fileName: fullPath,
  });
  const mod = { exports: {} };
  moduleCache.set(cacheKey, mod.exports);
  const localRequire = (spec) => {
    if (customMocks[spec]) return customMocks[spec];
    if (spec.startsWith("@/")) {
      const targetRel = spec.slice(2);
      for (const cand of [`${targetRel}.ts`, path.join(targetRel, "index.ts")]) {
        if (fs.existsSync(path.join(SRC, cand))) return loadTsModule(cand, customMocks);
      }
    }
    if (spec.startsWith(".")) {
      const base = path.resolve(path.dirname(fullPath), spec);
      for (const ext of [".ts", ".js"]) {
        if (fs.existsSync(base + ext)) return loadTsModule(path.relative(SRC, base + ext), customMocks);
      }
    }
    return Module.createRequire(fullPath)(spec);
  };
  const fn = new Function("require", "module", "exports", "__filename", "__dirname", outputText);
  fn(localRequire, mod, mod.exports, fullPath, path.dirname(fullPath));
  moduleCache.set(cacheKey, mod.exports);
  return mod.exports;
}

async function run() {
  console.log("\n=== TripPlanner 2.0 — Phase 1, 2 & 3 Verification Suite ===\n");

  const uiUtilsSrc = fs.readFileSync(path.join(ROOT, "frontend/js/ui-utils.js"), "utf8");
  const plannerHtml = fs.readFileSync(path.join(ROOT, "frontend/pages/planner.html"), "utf8");
  const plannerJs = fs.readFileSync(path.join(ROOT, "frontend/js/planner.js"), "utf8");
  const budgetHtml = fs.readFileSync(path.join(ROOT, "frontend/pages/budget.html"), "utf8");
  const recJs = fs.readFileSync(path.join(ROOT, "frontend/js/recommendations.js"), "utf8");

  const sandbox = {
    window: { location: { origin: "https://demo-trip-nine.vercel.app", pathname: "/planner.html", search: "" } },
    document: { addEventListener: () => {}, querySelectorAll: () => [], getElementById: () => null },
    URL,
    URLSearchParams,
    Intl,
    console,
    setTimeout,
    clearTimeout,
  };
  sandbox.global = sandbox;
  sandbox.self = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(uiUtilsSrc, sandbox);
  const TripUI = sandbox.window.TripUI;

  const tripService = loadTsModule("services/tripService.ts", {
    "@/lib/prisma": { prisma: {} },
    "@/lib/services/profileService": { verifyOwnership: () => {} },
  });
  const countryDir = loadTsModule("lib/geo/countryDirectory.ts");

  // -------------------------------------------------------------------------
  // PHASE 1: AUTOMATIC TRIP DURATION CALCULATION
  // -------------------------------------------------------------------------
  console.log("PHASE 1 — Automatic Inclusive Trip Duration:");

  const sameDay = TripUI.calculateInclusiveTripDays("2026-12-10", "2026-12-10");
  const backendSameDay = tripService.calculateInclusiveTripDays(
    new Date("2026-12-10T00:00:00.000Z"),
    new Date("2026-12-10T00:00:00.000Z")
  );
  assert(
    sameDay.valid && sameDay.days === 1 && backendSameDay === 1,
    "Same-day selection (Dec 10 -> Dec 10) calculates 1 day consistently on frontend & backend"
  );

  const twoDay = TripUI.calculateInclusiveTripDays("2026-12-10", "2026-12-11");
  const backendTwoDay = tripService.calculateInclusiveTripDays(
    new Date("2026-12-10T00:00:00.000Z"),
    new Date("2026-12-11T00:00:00.000Z")
  );
  assert(
    twoDay.valid && twoDay.days === 2 && backendTwoDay === 2,
    "Two-day trip (Dec 10 -> Dec 11) calculates 2 days consistently"
  );

  const sevenDay = TripUI.calculateInclusiveTripDays("2026-12-10", "2026-12-16");
  const backendSevenDay = tripService.calculateInclusiveTripDays(
    new Date("2026-12-10T00:00:00.000Z"),
    new Date("2026-12-16T00:00:00.000Z")
  );
  assert(
    sevenDay.valid && sevenDay.days === 7 && backendSevenDay === 7,
    "Seven-day trip (Dec 10 -> Dec 16) calculates 7 days consistently"
  );

  // Changing start date after selecting end date & changing end date after start date
  const changedStart = TripUI.calculateInclusiveTripDays("2026-12-12", "2026-12-16");
  const changedEnd = TripUI.calculateInclusiveTripDays("2026-12-12", "2026-12-20");
  assert(
    changedStart.valid && changedStart.days === 5 && changedEnd.valid && changedEnd.days === 9,
    "Recalculates accurately when start date changes after end date (5d) and end date changes after start date (9d)"
  );

  // End date earlier than start date
  const reversed = TripUI.calculateInclusiveTripDays("2026-12-15", "2026-12-10");
  let backendReversedErr = false;
  try {
    tripService.calculateInclusiveTripDays(
      new Date("2026-12-15T00:00:00.000Z"),
      new Date("2026-12-10T00:00:00.000Z")
    );
  } catch (e) {
    backendReversedErr = e.code === "INVALID_DATE_RANGE" && e.statusCode === 422;
  }
  assert(
    !reversed.valid && reversed.errorCode === "END_BEFORE_START" && backendReversedErr,
    "End date earlier than start date is rejected cleanly on both frontend & backend (422)"
  );

  // Missing start/end date & >30 days
  const missingStart = TripUI.calculateInclusiveTripDays("", "2026-12-15");
  const missingEnd = TripUI.calculateInclusiveTripDays("2026-12-10", "");
  const tooLong = TripUI.calculateInclusiveTripDays("2026-12-01", "2027-01-15");
  assert(
    !missingStart.valid &&
      missingStart.errorCode === "MISSING_START_DATE" &&
      !missingEnd.valid &&
      missingEnd.errorCode === "MISSING_END_DATE" &&
      !tooLong.valid &&
      tooLong.errorCode === "EXCEEDS_MAX_DAYS",
    "Rejects empty start date, empty end date, and durations exceeding 30 days"
  );

  assert(
    !plannerHtml.includes('id="days-input"') &&
      plannerHtml.includes('id="trip-duration-display"') &&
      plannerHtml.includes('id="trip-dates-error"') &&
      plannerJs.includes("updateCalculatedDuration"),
    "Manual Duration input removed from planner.html and replaced with read-only display & inline date error"
  );

  // -------------------------------------------------------------------------
  // PHASE 2: AUTOMATIC COUNTRY-BASED CURRENCY SELECTION
  // -------------------------------------------------------------------------
  console.log("\nPHASE 2 — Automatic Country-Based Currency Selection:");

  const expectedPairs = [
    [{ countryCode: "IN", countryName: "India" }, "INR", "₹"],
    [{ countryCode: "US", countryName: "United States" }, "USD", "$"],
    [{ countryCode: "GB", countryName: "United Kingdom" }, "GBP", "£"],
    [{ countryCode: "JP", countryName: "Japan" }, "JPY", "¥"],
    [{ countryCode: "DE", countryName: "Germany" }, "EUR", "€"],
    [{ countryCode: "AE", countryName: "United Arab Emirates" }, "AED", "AED"],
    [{ countryCode: "SG", countryName: "Singapore" }, "SGD", "S$"],
    [{ countryCode: "CA", countryName: "Canada" }, "CAD", "C$"],
    [{ countryCode: "AU", countryName: "Australia" }, "AUD", "A$"],
  ];

  let allCurrencyPairsOk = true;
  for (const [input, expCode, expSym] of expectedPairs) {
    const front = TripUI.resolveCurrencyForCountry(input);
    const back = countryDir.resolveCurrencyForCountry(input);
    if (!front || front.code !== expCode || front.symbol !== expSym || !back || back.currency !== expCode) {
      allCurrencyPairsOk = false;
      console.error("  Mismatch:", input, front, back);
    }
  }
  assert(
    allCurrencyPairsOk,
    "Resolves IN->INR(₹), US->USD($), GB->GBP(£), JP->JPY(¥), DE->EUR(€), AE->AED, SG->SGD, CA->CAD, AU->AUD on frontend & backend"
  );

  // Name fallback when only country name is typed
  const byNameOnly = TripUI.resolveCurrencyForCountry({ countryName: "Karnataka, India" });
  const byUkAlias = TripUI.resolveCurrencyForCountry({ countryName: "UK" });
  assert(
    byNameOnly?.code === "INR" && byUkAlias?.code === "GBP",
    "Resolves multi-segment & alias country names cleanly (Karnataka, India -> INR; UK -> GBP)"
  );

  assert(
    plannerHtml.includes("₹ INR — Indian Rupee") &&
      plannerHtml.includes("S$ SGD — Singapore Dollar") &&
      budgetHtml.includes("₹ INR — Indian Rupee") &&
      budgetHtml.includes("S$ SGD — Singapore Dollar") &&
      plannerJs.includes("userOverrodeCurrency"),
    "Planner & Budget currency selectors include symbols/names (incl. INR, SGD) and manual override protection"
  );

  // -------------------------------------------------------------------------
  // PHASE 3: HOTELS & FLIGHTS DISCOVERY RELIABILITY
  // -------------------------------------------------------------------------
  console.log("\nPHASE 3 — Hotels Overpass Failover, OSM Nominatim Fallback & Flights:");

  const overpassMod = loadTsModule("lib/hotels/overpassProvider.ts");

  // 3a. Simulate Overpass ban + HTML + 429 + 504 -> automatic OSM Nominatim fallback returns valid OSM hotel
  const originalFetch = global.fetch;
  let calls = [];
  global.fetch = async (url) => {
    const u = String(url);
    calls.push(u);
    if (u.includes("overpass-api.de")) {
      return {
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({
          error: "Your queries are permanently banned from overpass-api.de.",
        }),
      };
    }
    if (u.includes("maps.mail.ru")) {
      return {
        ok: false,
        status: 429,
        headers: new Headers({ "content-type": "text/plain" }),
      };
    }
    if (u.includes("private.coffee")) {
      return {
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "text/html; charset=utf-8" }),
      };
    }
    if (u.includes("nominatim.openstreetmap.org")) {
      return {
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => [
          {
            osm_type: "way",
            osm_id: 9912345,
            lat: "15.2995",
            lon: "74.1242",
            class: "tourism",
            type: "hotel",
            name: "Goa Heritage Inn",
            extratags: {
              website: "https://goaheritageinn.example.com",
              stars: "4",
              phone: "+91 832 555 0101",
            },
            address: {
              road: "Calangute Beach Road",
              city: "Panaji",
              state: "Goa",
              country: "India",
            },
          },
          {
            // Invalid (0,0) coordinate must be rejected
            osm_type: "node",
            osm_id: 9912346,
            lat: "0",
            lon: "0",
            class: "tourism",
            type: "hotel",
            name: "Null Island Hotel",
          },
          {
            // Non-accommodation restaurant must be rejected
            osm_type: "node",
            osm_id: 9912347,
            lat: "15.3001",
            lon: "74.1249",
            class: "amenity",
            type: "restaurant",
            name: "Beach Cafe",
          },
        ],
      };
    }
    return { ok: false, status: 503, headers: new Headers() };
  };

  try {
    const fallbackHotels = await overpassMod.queryOverpassHotels({
      latitude: 15.2993,
      longitude: 74.124,
      radiusKm: 5,
      category: "hotel",
      limit: 10,
      timeoutMs: 2000,
    });
    assert(
      fallbackHotels.length === 1 &&
        fallbackHotels[0].name === "Goa Heritage Inn" &&
        fallbackHotels[0].website === "https://goaheritageinn.example.com/" &&
        fallbackHotels[0].id === "osm:way:9912345" &&
        fallbackHotels[0].osmType === "way" &&
        fallbackHotels[0].osmId === 9912345 &&
        calls.some((u) => u.includes("nominatim.openstreetmap.org")),
      "Fails over past banned JSON, 429, and HTML Overpass mirrors to OSM Nominatim fallback, rejecting (0,0) & non-hotels"
    );

    // 3b. Invalid coordinates (0,0) rejected cleanly
    let invalidCoordRejected = false;
    try {
      await overpassMod.queryOverpassHotels({
        latitude: 0,
        longitude: 0,
        radiusKm: 5,
        category: "hotel",
        limit: 5,
      });
    } catch {
      invalidCoordRejected = true;
    }
    assert(invalidCoordRejected, "Rejects invalid (0,0) coordinates before querying Overpass/Nominatim");
  } finally {
    global.fetch = originalFetch;
  }

  // 3c. Flights section honest reference labeling & planner handoff
  assert(
    recJs.includes("buildPlannerDealUrl") &&
      recJs.includes("params.set('countryCode'") &&
      recJs.includes("params.set('origin'") &&
      recJs.includes("does not process live flight bookings"),
    "Flights section labels reference planning estimates honestly and passes dest, countryCode & origin to Planner"
  );

  // 3d. Valid JS syntax of synchronized public files
  let syntaxOk = true;
  for (const rel of ["public/js/ui-utils.js", "public/js/planner.js", "public/js/budget.js", "public/js/recommendations.js"]) {
    try {
      new vm.Script(fs.readFileSync(path.join(ROOT, rel), "utf8"));
    } catch (e) {
      syntaxOk = false;
      console.error("Syntax error in", rel, e.message);
    }
  }
  assert(syntaxOk, "All modified public/js files parse cleanly without syntax errors");

  console.log(`\n=== Result: ${passed} Passed / ${passed + failed} Total (${failed} Failed) ===\n`);
  process.exit(failed === 0 ? 0 : 1);
}

run().catch((err) => {
  console.error("Fatal test runner error:", err);
  process.exit(1);
});
