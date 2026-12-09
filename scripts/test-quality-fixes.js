/**
 * TripPlanner 2.0 - Comprehensive Search, Navbar, Maps, Hotels, Budget & UI QA Suite
 * Path: scripts/test-quality-fixes.js
 */

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");
const Module = require("module");
const ts = require("typescript");

const ROOT = path.resolve(__dirname, "..");
const SRC = path.join(ROOT, "src");

let passed = 0;
let failed = 0;

function assert(cond, label, detail = "") {
  if (cond) {
    passed++;
    console.log(`  \x1b[32m✔ PASS\x1b[0m ${label}`);
  } else {
    failed++;
    console.error(`  \x1b[31m✖ FAIL\x1b[0m ${label}${detail ? ` — ${detail}` : ""}`);
  }
}

const tsCache = new Map();
function loadTs(relPath, mocks = {}) {
  const fullPath = path.resolve(SRC, relPath);
  const key = fullPath + JSON.stringify(Object.keys(mocks).sort());
  if (tsCache.has(key)) return tsCache.get(key);

  const code = fs.readFileSync(fullPath, "utf8");
  const { outputText } = ts.transpileModule(code, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
    fileName: fullPath,
  });

  const mod = { exports: {} };
  tsCache.set(key, mod.exports);

  const localReq = (spec) => {
    if (mocks[spec]) return mocks[spec];
    if (spec.startsWith("@/")) {
      const sub = spec.slice(2);
      for (const cand of [`${sub}.ts`, path.join(sub, "index.ts")]) {
        if (fs.existsSync(path.join(SRC, cand))) return loadTs(cand, mocks);
      }
    }
    if (spec.startsWith(".")) {
      const base = path.resolve(path.dirname(fullPath), spec);
      for (const ext of [".ts", ".js"]) {
        if (fs.existsSync(base + ext)) return loadTs(path.relative(SRC, base + ext), mocks);
      }
    }
    return Module.createRequire(fullPath)(spec);
  };

  new Function("require", "module", "exports", "__filename", "__dirname", outputText)(
    localReq,
    mod,
    mod.exports,
    fullPath,
    path.dirname(fullPath)
  );
  tsCache.set(key, mod.exports);
  return mod.exports;
}

async function run() {
  console.log("\n=== TripPlanner 2.0 Quality Fixes Regression Suite ===\n");

  // -------------------------------------------------------------------------
  // 1. Hero Search & Destinations Single-Action Auto-Search
  // -------------------------------------------------------------------------
  console.log("1. Single-Action Hero Search & Destinations Initialization:");
  const destJs = fs.readFileSync(path.join(ROOT, "frontend/js/destinations.js"), "utf8");
  assert(
    !destJs.includes("runLiveDiscovery"),
    "Removed undefined runLiveDiscovery calls from destinations.js"
  );
  assert(
    destJs.includes("await runDiscoveryForLocation(currentCenter, true)") &&
      destJs.includes("syncDestinationSearchUrl") &&
      destJs.includes("renderPlacesErrorState"),
    "Destinations auto-runs discovery on URL load, syncs query URL for refresh, and renders retryable error states"
  );

  // Verify JS syntax for all modified frontend controllers
  for (const rel of [
    "public/js/app.js",
    "public/js/destinations.js",
    "public/js/map.js",
    "public/js/recommendations.js",
    "public/js/budget.js",
    "public/js/ui-utils.js",
  ]) {
    let syntaxOk = true;
    try {
      new vm.Script(fs.readFileSync(path.join(ROOT, rel), "utf8"), { filename: rel });
    } catch {
      syntaxOk = false;
    }
    assert(syntaxOk, `Valid JS syntax: ${rel}`);
  }

  // -------------------------------------------------------------------------
  // 2. Unified Navbar, Typography & Clutter Removal Across All 9 Pages
  // -------------------------------------------------------------------------
  console.log("\n2. Unified Navbar, Typography & UI Cleanup:");
  const pagesDir = path.join(ROOT, "frontend/pages");
  const htmlFiles = fs.readdirSync(pagesDir).filter((f) => f.endsWith(".html"));
  let noStaleFont = true;
  let allHaveWordmarkNav = true;
  let noJargonPostgres = true;
  for (const file of htmlFiles) {
    const html = fs.readFileSync(path.join(pagesDir, file), "utf8");
    if (html.includes("Plus Jakarta Sans")) noStaleFont = false;
    if (!html.includes('class="logo tp-wordmark"') || !html.includes('aria-label="Main navigation"')) {
      allHaveWordmarkNav = false;
    }
    if (html.includes("PostgreSQL")) noJargonPostgres = false;
  }
  assert(noStaleFont, "Zero stale 'Plus Jakarta Sans' font declarations across all 9 HTML pages");
  assert(allHaveWordmarkNav, "All 9 HTML pages share the unified TripPlanner wordmark navbar");
  assert(noJargonPostgres, "Removed internal 'PostgreSQL' implementation jargon from user-facing HTML copy");

  const searchHtml = fs.readFileSync(path.join(pagesDir, "search.html"), "utf8");
  const recHtml = fs.readFileSync(path.join(pagesDir, "recommendations.html"), "utf8");
  const loginHtml = fs.readFileSync(path.join(pagesDir, "login.html"), "utf8");
  assert(
    searchHtml.includes('class="navbar navbar-transparent"') &&
      recHtml.includes('class="navbar navbar-transparent"') &&
      !loginHtml.includes("Encrypted Session"),
    "Hero pages use transparent hero navbar; login page uses consistent Login/Sign Up actions"
  );

  // -------------------------------------------------------------------------
  // 3. Map Accuracy, (0,0) Rejection & Commercial Category Classification
  // -------------------------------------------------------------------------
  console.log("\n3. Map Coordinate Accuracy & Discovery Filtering:");
  const uiCode = fs.readFileSync(path.join(ROOT, "frontend/js/ui-utils.js"), "utf8");
  const uiSandbox = {
    window: { location: { pathname: "/map.html", search: "", origin: "https://tripplanner.local" } },
    document: { addEventListener: () => {}, querySelectorAll: () => [], getElementById: () => null },
    URL,
    URLSearchParams,
    console,
    setTimeout,
    clearTimeout,
  };
  uiSandbox.global = uiSandbox;
  uiSandbox.self = uiSandbox;
  vm.createContext(uiSandbox);
  vm.runInContext(uiCode, uiSandbox);
  const TripUI = uiSandbox.window.TripUI;

  assert(
    TripUI.isValidCoordinate(0, 0) === false &&
      TripUI.toLeafletLatLng(0, 0) === null &&
      TripUI.toLeafletLatLng(48.8566, 2.3522)?.[0] === 48.8566 &&
      TripUI.toLeafletLatLng(48.8566, 2.3522)?.[1] === 2.3522 &&
      TripUI.geoJsonToLeafletLatLng([139.6503, 35.6762])?.[0] === 35.6762,
    "Rejects (0,0) Null Island coordinates and preserves exact [lat, lng] Leaflet order"
  );

  // Test OpenTravelGeoProvider strict radius, country, and shopping/entertainment category handling
  const openTravelMod = loadTs("lib/geo/providers/openTravelProvider.ts");
  const origFetch = global.fetch;
  global.fetch = async (urlStr) => {
    const u = String(urlStr);
    if (u.includes("photon.komoot.io")) {
      return {
        ok: true,
        json: async () => ({
          features: [
            // Valid shopping mall inside Paris 10km
            {
              geometry: { coordinates: [2.332, 48.8738] },
              properties: {
                osm_type: "W",
                osm_id: 101,
                osm_key: "shop",
                osm_value: "department_store",
                name: "Galeries Lafayette",
                city: "Paris",
                country: "France",
                countrycode: "FR",
              },
            },
            // Invalid (0,0) coordinate
            {
              geometry: { coordinates: [0, 0] },
              properties: { osm_type: "N", osm_id: 102, osm_key: "shop", osm_value: "mall", name: "Null Mall", countrycode: "FR" },
            },
            // Unrelated country / far away (London, 344 km away!)
            {
              geometry: { coordinates: [-0.1276, 51.5072] },
              properties: { osm_type: "W", osm_id: 103, osm_key: "shop", osm_value: "mall", name: "Westfield London", city: "London", country: "United Kingdom", countrycode: "GB" },
            },
          ],
        }),
      };
    }
    return { ok: true, json: async () => ({ results: { bindings: [] }, query: { pages: {} } }) };
  };
  const provider = new openTravelMod.OpenTravelGeoProvider();
  const shoppingRes = await provider.discoverPlaces({
    latitude: 48.8566,
    longitude: 2.3522,
    radiusMeters: 10000,
    category: "shopping",
    countryCode: "FR",
    placeName: "Paris",
    limit: 10,
    offset: 0,
    sort: "distance",
  });
  global.fetch = origFetch;
  assert(
    shoppingRes.items.length === 1 &&
      shoppingRes.items[0].name === "Galeries Lafayette" &&
      shoppingRes.items[0].category === "shopping" &&
      Math.abs(shoppingRes.items[0].latitude - 48.8738) < 1e-4,
    "OpenTravel shopping discovery preserves 'shopping' category (not lodging), rejects (0,0) and unrelated-country places",
    JSON.stringify(shoppingRes.items)
  );

  // Verify map.js View on Map preserves center & includes abort guard
  const mapJs = fs.readFileSync(path.join(ROOT, "frontend/js/map.js"), "utf8");
  assert(
    mapJs.includes("MAP_DISCOVER_ABORT") &&
      mapJs.includes("preserveCenter: true") &&
      mapJs.includes("getZoomForPlaceType") &&
      mapJs.includes("openstreetmap.org/copyright"),
    "map.js guards stale requests, preserves View on Map center/zoom, and retains OSM attribution"
  );

  // -------------------------------------------------------------------------
  // 4. Overpass Hotel Failover, Malformed Record Guard & Timeout Recovery
  // -------------------------------------------------------------------------
  console.log("\n4. Overpass Hotel Discovery Reliability & Failover:");
  const overpassMod = loadTs("lib/hotels/overpassProvider.ts");
  let callCount = 0;
  global.fetch = async () => {
    callCount++;
    if (callCount === 1) {
      return { ok: false, status: 429, headers: new Headers({ "content-type": "text/html" }) };
    }
    if (callCount === 2) {
      return { ok: false, status: 504, headers: new Headers({ "content-type": "text/html" }) };
    }
    return {
      ok: true,
      status: 200,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => ({
        elements: [
          // Malformed element (null/bad)
          null,
          { type: "node", id: 1, lat: 0, lon: 0, tags: { tourism: "hotel", name: "Broken Null Hotel" } },
          // Valid hotel with verified website
          {
            type: "way",
            id: 5001,
            center: { lat: 48.8575, lon: 2.3514 },
            tags: {
              tourism: "hotel",
              name: "Hotel Le Marais Real",
              website: "https://hotellemarais.example.com",
              "addr:street": "Rue de Rivoli",
              "addr:city": "Paris",
            },
          },
          // Hotel with unsafe javascript: website (website must be nulled)
          {
            type: "node",
            id: 5002,
            lat: 48.858,
            lon: 2.352,
            tags: {
              tourism: "hostel",
              name: "Paris Central Hostel",
              website: "javascript:alert(1)",
            },
          },
        ],
      }),
    };
  };

  const failoverHotels = await overpassMod.queryOverpassHotels({
    latitude: 48.8566,
    longitude: 2.3522,
    radiusKm: 5,
    category: "all",
    limit: 10,
    timeoutMs: 3000,
  });
  global.fetch = origFetch;

  assert(
    callCount === 3 &&
      failoverHotels.length === 2 &&
      failoverHotels[0].name === "Hotel Le Marais Real" &&
      failoverHotels[0].website === "https://hotellemarais.example.com/" &&
      failoverHotels[1].category === "hostel" &&
      failoverHotels[1].website === null,
    "Overpass fails over past 429 & 504 mirrors, skips malformed/(0,0) records, validates websites & categories",
    `calls=${callCount}, hotels=${JSON.stringify(failoverHotels.map((h) => ({ n: h.name, c: h.category, w: h.website })))}`
  );

  // -------------------------------------------------------------------------
  // 5. Budget Backend CRUD, Calculations & Frontend Controller Verification
  // -------------------------------------------------------------------------
  console.log("\n5. Budget & Expense CRUD, Calculations & Frontend State:");

  const tripId = crypto.randomUUID();
  const userId = crypto.randomUUID();
  const otherUserId = crypto.randomUUID();
  const mockStore = {
    trip: {
      id: tripId,
      userId,
      tripName: "Kyoto Autumn Trip",
      destination: "Kyoto",
      country: "Japan",
      currency: "USD",
      estimatedBudget: 0,
      budget: null,
      expenses: [],
      tripDays: [{ activities: [{ estimatedCost: 75, currency: "USD" }] }],
    },
  };

  const mockBudgetPrisma = {
    $transaction: async (fn) => fn(mockBudgetPrisma),
    trips: {
      findUnique: async ({ where }) => (where.id === tripId ? { ...mockStore.trip, expenses: [...mockStore.trip.expenses] } : null),
      update: async ({ data }) => {
        mockStore.trip.estimatedBudget = data.estimatedBudget;
        mockStore.trip.currency = data.currency;
        return mockStore.trip;
      },
    },
    budgets: {
      upsert: async ({ create, update }) => {
        mockStore.trip.budget = {
          id: mockStore.trip.budget?.id || crypto.randomUUID(),
          ...(mockStore.trip.budget ? update : create),
        };
        return mockStore.trip.budget;
      },
    },
    expenses: {
      findMany: async ({ where }) =>
        mockStore.trip.expenses.filter((e) => (!where.category || e.category === where.category) && e.userId === where.userId),
      create: async ({ data }) => {
        const rec = { id: crypto.randomUUID(), createdAt: new Date(), ...data };
        mockStore.trip.expenses.push(rec);
        return rec;
      },
      findUnique: async ({ where }) => {
        const found = mockStore.trip.expenses.find((e) => e.id === where.id);
        return found ? { ...found, trip: mockStore.trip } : null;
      },
      update: async ({ where, data }) => {
        const found = mockStore.trip.expenses.find((e) => e.id === where.id);
        Object.assign(found, data);
        return found;
      },
      delete: async ({ where }) => {
        const idx = mockStore.trip.expenses.findIndex((e) => e.id === where.id);
        return mockStore.trip.expenses.splice(idx, 1)[0];
      },
    },
  };

  const budgetMocks = { "@/lib/prisma": { prisma: mockBudgetPrisma } };
  const budgetSvc = loadTs("services/budgetService.ts", budgetMocks);
  const expenseSvc = loadTs("services/expenseService.ts", budgetMocks);

  // 5a. Set trip budget
  const savedBudget = await budgetSvc.upsertTripBudgetForUser(tripId, userId, {
    accommodationCost: 1000,
    flightCost: 600,
    foodCost: 300,
    transportCost: 100,
    activitiesCost: 200,
    shoppingCost: 150,
    miscellaneousCost: 50,
    currency: "USD",
  });
  assert(
    savedBudget.summary.totalAllocatedBudget === 2400 &&
      savedBudget.summary.remainingBudget === 2400 &&
      savedBudget.summary.totalActualExpenses === 0,
    "Set trip budget computes exact totalAllocatedBudget ($2,400) and remaining ($2,400)"
  );

  // 5b. Add expenses
  const exp1 = await expenseSvc.createExpenseForTrip(tripId, userId, {
    category: "hotel",
    description: "Ryokan Deposit",
    amount: 450.25,
    currency: "USD",
  });
  const exp2 = await expenseSvc.createExpenseForTrip(tripId, userId, {
    category: "food",
    description: "Nishiki Market Dinner",
    amount: 89.75,
    currency: "USD",
  });
  const afterAdd = await budgetSvc.getTripBudgetSummaryForUser(tripId, userId);
  assert(
    afterAdd.summary.totalActualExpenses === 540 &&
      afterAdd.summary.remainingBudget === 1860 &&
      afterAdd.actualSpending.byCategory.hotel.actual === 450.25 &&
      afterAdd.actualSpending.byCategory.food.actual === 89.75,
    "Add expenses accurately updates total expenses ($540), remaining ($1,860), and category breakdown"
  );

  // 5c. Edit expense
  await expenseSvc.updateExpenseForUser(exp2.id, userId, { amount: 110.75, description: "Updated Dinner" });
  const afterEdit = await budgetSvc.getTripBudgetSummaryForUser(tripId, userId);
  assert(
    afterEdit.summary.totalActualExpenses === 561 && afterEdit.summary.remainingBudget === 1839,
    "Edit expense updates total expenses ($561) and remaining balance ($1,839) accurately"
  );

  // 5d. Ownership isolation
  let crossUserBlocked = false;
  try {
    await budgetSvc.getTripBudgetSummaryForUser(tripId, otherUserId);
  } catch (e) {
    crossUserBlocked = e.statusCode === 403;
  }
  assert(crossUserBlocked, "Rejects unauthorized access to another user's trip budget (403)");

  // 5e. Delete expense
  await expenseSvc.deleteExpenseForUser(exp1.id, userId);
  const afterDelete = await budgetSvc.getTripBudgetSummaryForUser(tripId, userId);
  assert(
    afterDelete.summary.totalActualExpenses === 110.75 &&
      afterDelete.summary.remainingBudget === 2289.25 &&
      afterDelete.actualSpending.byCategory.hotel.actual === 0,
    "Delete expense updates remaining balance ($2,289.25) and zeroes category total accurately"
  );

  // 5f. Frontend budget.js currency change preserves expenses & doesn't clobber button text after edit
  const budgetJs = fs.readFileSync(path.join(ROOT, "frontend/js/budget.js"), "utf8");
  assert(
    budgetJs.includes("const list = Array.isArray(expenses) ? expenses : activeTripExpenses;") &&
      budgetJs.includes("function onTotalLimitInput()") &&
      budgetJs.includes("didSucceed ? '+ Add Expense' : (editId ? 'Update Expense' : '+ Add Expense')"),
    "budget.js preserves expenses on currency change, separates total cap input from guest calculator, and resets button label after update"
  );

  console.log(`\n=== Result: ${passed} Passed / ${passed + failed} Total (${failed} Failed) ===\n`);
  process.exit(failed === 0 ? 0 : 1);
}

run().catch((err) => {
  console.error("QA suite crashed:", err);
  process.exit(1);
});
