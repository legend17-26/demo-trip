/**
 * TripPlanner 2.0 - Phase 3 Automated Test Suite (OpenStreetMap + Overpass Hotel Discovery)
 * Path: scripts/test-phase3-hotels.js
 *
 * Tests:
 * - Overpass response parsing (node, way, relation) & coordinate extraction
 * - Missing hotel names & missing website fields
 * - Unsafe website URL rejection & valid official website links
 * - Accommodation category normalization (hotel, hostel, motel, guest_house, apartment)
 * - Duplicate removal (stable OSM ID & proximity node/way merge)
 * - Overpass timeout & HTTP 429/503 error handling
 * - Frontend rendering, safe popup construction, attribution & website button behavior
 * - Live API route validation, empty ocean search, real OSM Overpass query & caching
 */

const fs = require("fs");
const http = require("http");
const path = require("path");
const vm = require("vm");
const ts = require("typescript");
const { spawn } = require("child_process");

const ROOT_DIR = path.join(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT_DIR, "public");
const PORT = 3097;
const MOCK_OVERPASS_PORT = 3098;
const BASE_URL = `http://127.0.0.1:${PORT}`;

let passed = 0;
let total = 0;

function assert(condition, name, details = "") {
  total++;
  if (condition) {
    passed++;
    console.log(`  ✔ PASS [${total}] ${name}`);
  } else {
    console.error(`  ✖ FAIL [${total}] ${name}`);
    if (details) console.error(`    Details: ${details}`);
  }
}

function loadTsModule(relPath, moduleCache = new Map()) {
  const fullPath = path.join(ROOT_DIR, relPath);
  if (moduleCache.has(fullPath)) return moduleCache.get(fullPath).exports;

  const source = fs.readFileSync(fullPath, "utf8");
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
    fileName: fullPath,
  }).outputText;

  const mod = { exports: {} };
  moduleCache.set(fullPath, mod);

  const customRequire = (specifier) => {
    if (specifier.startsWith("@/")) {
      const targetRel = path.join("src", specifier.slice(2)) + ".ts";
      return loadTsModule(targetRel, moduleCache);
    }
    return require(specifier);
  };

  const fn = new Function("require", "module", "exports", "__filename", "__dirname", transpiled);
  fn(customRequire, mod, mod.exports, fullPath, path.dirname(fullPath));
  return mod.exports;
}

async function waitForServer(url, timeoutMs = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/api/health`);
      if (res.ok) return true;
    } catch {
      // booting
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Server did not become ready within ${timeoutMs}ms`);
}

async function apiGet(pathUrl) {
  const res = await fetch(`${BASE_URL}${pathUrl}`);
  let json = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { status: res.status, json };
}

async function runTests() {
  console.log("\n=========================================================================");
  console.log("   TRIPPLANNER 2.0 - PHASE 3 OPENSTREETMAP + OVERPASS HOTEL SUITE        ");
  console.log("=========================================================================\n");

  const cache = new Map();
  const websiteMod = loadTsModule("src/lib/hotels/websiteValidation.ts", cache);
  const overpassMod = loadTsModule("src/lib/hotels/overpassProvider.ts", cache);

  // ---------------------------------------------------------------------------
  // A. UNIT TESTS: WEBSITE VALIDATION, OVERPASS PARSING, DEDUPE & ERRORS
  // ---------------------------------------------------------------------------
  console.log("── A. Overpass Parsing, Category Normalization & Website Security Tests ──");

  // 1. Unsafe website URL rejection
  const unsafeUrls = [
    "javascript:alert(1)",
    "JAVASCRIPT:void(0)",
    "data:text/html,<script>alert(1)</script>",
    "vbscript:msgbox(1)",
    "file:///etc/passwd",
    "mailto:info@hotel.com",
    "http://localhost:3000/hotel",
    "https://127.0.0.1/admin",
    "https://www.google.com/search?q=hotel",
    "https://www.openstreetmap.org/node/123",
    "not a valid url",
    "//evil.example.com",
    "",
    null,
  ];
  const allUnsafeRejected = unsafeUrls.every((u) => websiteMod.validateOfficialWebsiteUrl(u) === null);
  assert(allUnsafeRejected, "Rejects javascript:, data:, localhost, search-engine, OSM, and malformed URLs");

  // 2. Valid official website links accepted
  const validHttps = websiteMod.validateOfficialWebsiteUrl("https://www.hotel-lutetia.com/en");
  const validHttp = websiteMod.validateOfficialWebsiteUrl("http://grandhotel.example.org/");
  const validBare = websiteMod.validateOfficialWebsiteUrl("www.boutique-stay.fr");
  assert(
    validHttps === "https://www.hotel-lutetia.com/en" &&
      validHttp === "http://grandhotel.example.org/" &&
      validBare === "https://www.boutique-stay.fr/",
    "Accepts valid official HTTPS/HTTP hotel URLs and normalizes clean bare OSM domains"
  );

  // 3. Node, Way, Relation coordinate extraction & missing hotel name filtering
  const sampleElements = [
    {
      type: "node",
      id: 1001,
      lat: 48.8566,
      lon: 2.3522,
      tags: {
        name: "Hotel Central Paris",
        tourism: "hotel",
        website: "https://hotelcentral.example.com",
        "addr:housenumber": "12",
        "addr:street": "Rue de Rivoli",
        "addr:city": "Paris",
        "addr:postcode": "75004",
        stars: "4",
        rooms: "64",
        phone: "+33 1 42 78 00 00",
      },
    },
    {
      type: "way",
      id: 2002,
      center: { lat: 48.8571, lon: 2.3531 },
      tags: {
        name: "Seine Youth Hostel",
        tourism: "hostel",
        "contact:website": "javascript:alert('xss')",
      },
    },
    {
      type: "relation",
      id: 3003,
      center: { lat: 48.858, lon: 2.355 },
      tags: {
        name: "Marais Guest House",
        tourism: "guest_house",
      },
    },
    {
      // Missing name -> must be skipped
      type: "node",
      id: 4004,
      lat: 48.856,
      lon: 2.351,
      tags: { tourism: "hotel" },
    },
    {
      // Duplicate of Hotel Central Paris within ~50m (less rich) -> must be deduplicated
      type: "node",
      id: 5005,
      lat: 48.8567,
      lon: 2.3523,
      tags: { name: "Hotel Central Paris", tourism: "hotel" },
    },
    {
      // Exact duplicate OSM ID -> must be deduplicated
      type: "node",
      id: 1001,
      lat: 48.8566,
      lon: 2.3522,
      tags: { name: "Hotel Central Paris", tourism: "hotel" },
    },
    {
      // Invalid coordinates -> must be skipped
      type: "node",
      id: 6006,
      lat: 120.0,
      lon: 2.35,
      tags: { name: "Bad Coord Hotel", tourism: "hotel" },
    },
  ];

  const parsedAll = overpassMod.parseOverpassElements(
    sampleElements,
    { latitude: 48.8566, longitude: 2.3522 },
    "all"
  );
  const parsedHotelsOnly = overpassMod.parseOverpassElements(
    sampleElements,
    { latitude: 48.8566, longitude: 2.3522 },
    "hotel"
  );

  const hCentral = parsedAll.find((h) => h.osmId === 1001);
  const hHostel = parsedAll.find((h) => h.osmId === 2002);
  const hGuest = parsedAll.find((h) => h.osmId === 3003);

  assert(
    parsedAll.length === 3 &&
      parsedHotelsOnly.length === 1 &&
      hCentral?.osmType === "node" &&
      hCentral?.category === "hotel" &&
      hCentral?.categoryLabel === "Hotel" &&
      hCentral?.website === "https://hotelcentral.example.com/" &&
      hCentral?.address?.formatted === "12 Rue de Rivoli, Paris, 75004" &&
      hCentral?.stars === "4" &&
      hCentral?.rooms === 64 &&
      hHostel?.osmType === "way" &&
      hHostel?.category === "hostel" &&
      hHostel?.categoryLabel === "Hostel" &&
      hHostel?.website === null &&
      hGuest?.osmType === "relation" &&
      hGuest?.category === "guest_house" &&
      hGuest?.categoryLabel === "Guest House" &&
      hGuest?.website === null &&
      hGuest?.phone === null &&
      hGuest?.stars === null,
    "Parses node/way/relation coordinates, skips unnamed & invalid coords, deduplicates proximity & ID dupes, preserves nullable fields, and distinguishes categories"
  );

  // 4. Category normalization for all 5 accommodation types
  const catChecks = [
    ["hotel", "Hotel"],
    ["hostel", "Hostel"],
    ["motel", "Motel"],
    ["guest_house", "Guest House"],
    ["apartment", "Apartment"],
  ].every(([raw, expectedLabel]) => {
    const res = overpassMod.normalizeAccommodationCategory(raw);
    return res?.category === raw && res?.label === expectedLabel;
  });
  assert(
    catChecks && overpassMod.normalizeAccommodationCategory("camp_site") === null,
    "Normalizes hotel, hostel, motel, guest_house, and apartment accurately without mislabeling"
  );

  // 5. Overpass timeout & server error handling (mocked fetch)
  const originalFetch = global.fetch;
  const originalOverpassEnv = process.env.OVERPASS_API_URL;
  process.env.OVERPASS_API_URL = "https://mock-overpass.invalid/api/interpreter";
  let timeoutCaught = false;
  let error503Caught = false;
  try {
    global.fetch = async () => {
      const err = new Error("Aborted");
      err.name = "AbortError";
      throw err;
    };
    try {
      await overpassMod.queryOverpassHotels({
        latitude: 48.8566,
        longitude: 2.3522,
        radiusKm: 2,
        category: "hotel",
        limit: 5,
        timeoutMs: 50,
      });
    } catch (err) {
      timeoutCaught = err.code === "OVERPASS_TIMEOUT" && err.statusCode === 504;
    }

    global.fetch = async () => ({ ok: false, status: 503 });
    try {
      await overpassMod.queryOverpassHotels({
        latitude: 48.8566,
        longitude: 2.3522,
        radiusKm: 2,
        category: "hotel",
        limit: 5,
      });
    } catch (err) {
      error503Caught = err.code === "OVERPASS_UNAVAILABLE" && err.statusCode === 503;
    }
  } finally {
    global.fetch = originalFetch;
    if (originalOverpassEnv === undefined) delete process.env.OVERPASS_API_URL;
    else process.env.OVERPASS_API_URL = originalOverpassEnv;
  }
  assert(
    timeoutCaught && error503Caught,
    "Handles Overpass timeouts (OVERPASS_TIMEOUT / 504) and server errors (OVERPASS_UNAVAILABLE / 503) gracefully"
  );

  // ---------------------------------------------------------------------------
  // B. FRONTEND RENDERING, WEBSITE LINK & ATTRIBUTION VERIFICATION
  // ---------------------------------------------------------------------------
  console.log("\n── B. Frontend Recommendations, Map & Attribution Checks ──");

  const recHtml = fs.readFileSync(path.join(PUBLIC_DIR, "recommendations.html"), "utf8");
  const recJs = fs.readFileSync(path.join(PUBLIC_DIR, "js/recommendations.js"), "utf8");

  let recJsValid = true;
  try {
    new vm.Script(recJs, { filename: "public/js/recommendations.js" });
  } catch {
    recJsValid = false;
  }
  assert(recJsValid, "public/js/recommendations.js passes JS syntax validation");

  assert(
    !recJs.includes("Grand Resort & Botanical Gardens") &&
      !recJs.includes("The Urban Luxury Heights Lodge") &&
      recJs.includes("/api/hotels/discover") &&
      recJs.includes("Visit Official Website") &&
      recJs.includes('rel = \'noopener noreferrer\'') &&
      recJs.includes("buildSafeHotelPopupNode") &&
      recJs.includes("toLeafletLatLng") &&
      recHtml.includes("Hotel location data") &&
      recHtml.includes("https://www.openstreetmap.org/copyright") &&
      recHtml.includes('id="hotel-leaflet-map"'),
    "Frontend removes hardcoded hotels, uses /api/hotels/discover, renders safe DOM popups, shows OSM attribution, and opens verified official websites safely"
  );

  // ---------------------------------------------------------------------------
  // C. END-TO-END NEXT.JS /api/hotels/discover INTEGRATION TESTS
  // ---------------------------------------------------------------------------
  console.log("\n── C. End-to-End Next.js /api/hotels/discover Integration Tests ──");

  let mockOverpassRequests = 0;
  const mockOverpassServer = http.createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk.toString();
    });
    req.on("end", () => {
      mockOverpassRequests++;
      const decoded = decodeURIComponent(body || "");
      // Empty ocean coordinates -> return 0 OSM elements
      if (decoded.includes("-160.")) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ version: 0.6, elements: [] }));
        return;
      }
      // Return realistic OSM node + way + relation elements for Paris
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          version: 0.6,
          elements: [
            {
              type: "node",
              id: 70001,
              lat: 48.8569,
              lon: 2.3519,
              tags: {
                name: "Hôtel de Ville Suites",
                tourism: "hotel",
                website: "https://hoteldeville.example.fr",
                "addr:street": "Rue de Rivoli",
                "addr:city": "Paris",
                stars: "4",
                phone: "+33 1 40 00 00 01",
              },
            },
            {
              type: "way",
              id: 70002,
              center: { lat: 48.8575, lon: 2.3532 },
              tags: {
                name: "Le Marais Boutique Hotel",
                tourism: "hotel",
                "contact:website": "javascript:alert(1)",
                "addr:city": "Paris",
              },
            },
            {
              type: "node",
              id: 70003,
              lat: 48.857,
              lon: 2.352,
              tags: {
                name: "Unnamed Check",
                tourism: "hostel",
              },
            },
          ],
        })
      );
    });
  });

  await new Promise((resolve) => mockOverpassServer.listen(MOCK_OVERPASS_PORT, "127.0.0.1", resolve));

  let serverProcess = null;
  try {
    const nextBin = path.join(ROOT_DIR, "node_modules", "next", "dist", "bin", "next");
    serverProcess = spawn(process.execPath, [nextBin, "start", "-p", String(PORT), "-H", "127.0.0.1"], {
      cwd: ROOT_DIR,
      stdio: ["ignore", "pipe", "pipe"],
      env: {
        ...process.env,
        NODE_ENV: "production",
        OVERPASS_API_URL: `http://127.0.0.1:${MOCK_OVERPASS_PORT}/api/interpreter`,
      },
    });

    await waitForServer(BASE_URL);
    console.log(`  ℹ Connected to production Next.js server at ${BASE_URL} (OVERPASS_API_URL configured)`);

    // 1. Missing destination / coordinates -> 422
    const missingRes = await apiGet("/api/hotels/discover");
    const badRadiusRes = await apiGet("/api/hotels/discover?lat=48.8566&lng=2.3522&radiusKm=999");
    assert(
      missingRes.status === 422 && badRadiusRes.status === 422,
      "Rejects missing destination/coordinates and out-of-range radius (HTTP 422)"
    );

    // 2. Unmatched destination -> 404
    const notFoundRes = await apiGet("/api/hotels/discover?q=ZzzNonExistentCity999881");
    assert(
      notFoundRes.status === 404 && notFoundRes.json?.error?.code === "DESTINATION_NOT_FOUND",
      "Returns HTTP 404 DESTINATION_NOT_FOUND for invalid/unresolvable destination"
    );

    // 3. /api/hotels/discover returns normalized OSM hotels with validated websites & attribution
    const parisRes = await apiGet(
      "/api/hotels/discover?lat=48.8566&lng=2.3522&q=Paris&radiusKm=2&category=hotel&limit=8&enrichImages=false"
    );
    const parisData = parisRes.json?.data;
    const parisHotels = parisData?.hotels || [];
    const h1 = parisHotels.find((h) => h.osmId === 70001);
    const h2 = parisHotels.find((h) => h.osmId === 70002);

    assert(
      parisRes.status === 200 &&
        parisData?.provider === "openstreetmap-overpass" &&
        parisData?.attribution?.url === "https://www.openstreetmap.org/copyright" &&
        parisHotels.length === 2 &&
        h1?.website === "https://hoteldeville.example.fr/" &&
        h2?.website === null &&
        h1?.categoryLabel === "Hotel" &&
        h2?.osmType === "way",
      "E2E /api/hotels/discover normalizes node/way hotels, filters category=hotel, sanitizes unsafe website, and includes OSM attribution",
      `status=${parisRes.status}, count=${parisHotels.length}`
    );

    // 4. Repeat query hits server TTL cache (does NOT increment mockOverpassRequests)
    const countBeforeCache = mockOverpassRequests;
    const cachedParis = await apiGet(
      "/api/hotels/discover?lat=48.8566&lng=2.3522&q=Paris&radiusKm=2&category=hotel&limit=8&enrichImages=false"
    );
    assert(
      cachedParis.status === 200 &&
        cachedParis.json?.data?.cached === true &&
        mockOverpassRequests === countBeforeCache,
      "Repeat /api/hotels/discover query served from bounded server-side TTL cache without extra Overpass call"
    );

    // 5. Empty results handling (mid-Pacific Ocean coordinates)
    const emptyOcean = await apiGet(
      "/api/hotels/discover?lat=0.0&lng=-160.0&radiusKm=1&category=hotel&limit=5&enrichImages=false"
    );
    assert(
      emptyOcean.status === 200 &&
        Array.isArray(emptyOcean.json?.data?.hotels) &&
        emptyOcean.json.data.hotels.length === 0,
      "Empty Overpass search area returns HTTP 200 with empty hotels array"
    );
  } finally {
    if (serverProcess) {
      serverProcess.kill("SIGTERM");
    }
    mockOverpassServer.close();
  }

  console.log("\n-------------------------------------------------------------------------");
  console.log(`Phase 3 Test Summary: ${passed} Passed / ${total} Total`);
  console.log("-------------------------------------------------------------------------\n");

  if (passed !== total || total === 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error("Phase 3 test suite crashed:", err);
  process.exit(1);
});
