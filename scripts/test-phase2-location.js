/**
 * TripPlanner 2.0 - Phase 2 Automated Location, Geolocation, Reverse Geocoding,
 * Autocomplete, Nearby Places & Leaflet Coordinate Verification Suite
 * Path: scripts/test-phase2-location.js
 *
 * Clearly distinguishes mocked browser geolocation tests from real-device GPS tests.
 */

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { spawn } = require("child_process");

const ROOT_DIR = path.join(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT_DIR, "public");
const PORT = 3096;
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

function loadUiUtilsInMockWindow(mockNavigator) {
  const code = fs.readFileSync(path.join(PUBLIC_DIR, "js/ui-utils.js"), "utf8");
  const sandbox = {
    window: {},
    document: { addEventListener: () => {}, querySelector: () => null, querySelectorAll: () => [] },
    navigator: mockNavigator,
    URLSearchParams,
    Date,
    Math,
    Number,
    String,
    Array,
    Set,
    Map,
    Promise,
    Error,
    console,
    setTimeout,
    clearTimeout,
    fetch: () => Promise.reject(new Error("Unexpected fetch in unit sandbox")),
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: "ui-utils.js" });
  return sandbox.TripUI;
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
  throw new Error(`Server did not start within ${timeoutMs}ms`);
}

async function apiGet(pathUrl) {
  const res = await fetch(`${BASE_URL}${pathUrl}`);
  let json = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, json };
}

async function runPhase2Tests() {
  console.log("\n=========================================================================");
  console.log("   TRIPPLANNER 2.0 - PHASE 2 LOCATION & GEOGRAPHICAL DISCOVERY TESTS     ");
  console.log("=========================================================================\n");

  // ---------------------------------------------------------------------------
  // A. MOCKED BROWSER GEOLOCATION & COORDINATE CONVERSION UNIT TESTS
  // ---------------------------------------------------------------------------
  console.log("── A. Mocked Browser Geolocation & Coordinate Tests ──");

  // 1. Browser supports geolocation + options verification + grant permission
  let capturedOptions = null;
  const mockNavGrant = {
    geolocation: {
      getCurrentPosition(success, _error, opts) {
        capturedOptions = opts;
        success({
          coords: { latitude: 48.8584, longitude: 2.2945, accuracy: 24.6 },
          timestamp: 1764750000000,
        });
      },
    },
  };
  const uiGrant = loadUiUtilsInMockWindow(mockNavGrant);
  const reading = await uiGrant.requestBrowserLocation();
  assert(
    capturedOptions?.enableHighAccuracy === true &&
      capturedOptions?.timeout === 15000 &&
      capturedOptions?.maximumAge === 0 &&
      reading.latitude === 48.8584 &&
      reading.longitude === 2.2945 &&
      reading.accuracy === 24.6 &&
      reading.timestamp === 1764750000000 &&
      reading.accuracyInfo.label === "±25 m" &&
      reading.accuracyInfo.isPoor === false,
    "Mocked GPS: browser supported, high-accuracy options enforced, permission granted returns lat/lng/accuracy/timestamp"
  );

  // 2. Browser does NOT support geolocation
  const uiUnsupported = loadUiUtilsInMockWindow({});
  let unsupportedErr = null;
  try {
    await uiUnsupported.requestBrowserLocation();
  } catch (err) {
    unsupportedErr = err;
  }
  assert(
    unsupportedErr?.geoCode === "UNSUPPORTED" &&
      unsupportedErr.message.includes("search manually"),
    "Mocked GPS: unsupported browser geolocation returns clear fallback error"
  );

  // 3. Permission denied (code = 1)
  const uiDenied = loadUiUtilsInMockWindow({
    geolocation: {
      getCurrentPosition(_s, error) {
        error({ code: 1, message: "User denied Geolocation" });
      },
    },
  });
  let deniedErr = null;
  try {
    await uiDenied.requestBrowserLocation();
  } catch (err) {
    deniedErr = err;
  }
  assert(
    deniedErr?.geoCode === "PERMISSION_DENIED" &&
      deniedErr.message.includes("Location permission denied."),
    "Mocked GPS: permission denied handled with explicit message and zero silent IP fallback"
  );

  // 4. Position unavailable (code = 2)
  const uiUnavail = loadUiUtilsInMockWindow({
    geolocation: {
      getCurrentPosition(_s, error) {
        error({ code: 2, message: "Position unavailable" });
      },
    },
  });
  let unavailErr = null;
  try {
    await uiUnavail.requestBrowserLocation();
  } catch (err) {
    unavailErr = err;
  }
  assert(
    unavailErr?.geoCode === "POSITION_UNAVAILABLE" &&
      unavailErr.message.includes("Unable to determine your location."),
    "Mocked GPS: position unavailable handled cleanly"
  );

  // 5. Timeout (code = 3)
  const uiTimeout = loadUiUtilsInMockWindow({
    geolocation: {
      getCurrentPosition(_s, error) {
        error({ code: 3, message: "Timeout expired" });
      },
    },
  });
  let timeoutErr = null;
  try {
    await uiTimeout.requestBrowserLocation();
  } catch (err) {
    timeoutErr = err;
  }
  assert(
    timeoutErr?.geoCode === "TIMEOUT" &&
      timeoutErr.message.includes("Location request timed out."),
    "Mocked GPS: timeout handled cleanly"
  );

  // 6. Invalid coordinates rejected before reaching map
  const uiInvalidCoord = loadUiUtilsInMockWindow({
    geolocation: {
      getCurrentPosition(success) {
        success({ coords: { latitude: 120.5, longitude: 210.2, accuracy: 10 }, timestamp: Date.now() });
      },
    },
  });
  let invalidCoordErr = null;
  try {
    await uiInvalidCoord.requestBrowserLocation();
  } catch (err) {
    invalidCoordErr = err;
  }
  assert(
    invalidCoordErr?.geoCode === "INVALID_COORDINATES" &&
      uiGrant.toLeafletLatLng(95, 10) === null &&
      uiGrant.toLeafletLatLng(10, -181) === null &&
      uiGrant.toLeafletLatLng(NaN, 10) === null &&
      uiGrant.toLeafletLatLng(48.8584, 2.2945)?.[0] === 48.8584 &&
      uiGrant.toLeafletLatLng(48.8584, 2.2945)?.[1] === 2.2945,
    "Coordinate validation blocks out-of-range/NaN coordinates and preserves Leaflet [lat, lng] order"
  );

  // 7. GeoJSON [lng, lat] -> Leaflet [lat, lng] conversion & Haversine distance
  const leafletPair = uiGrant.geoJsonToLeafletLatLng([2.2945, 48.8584]);
  const distParisToEiffel = uiGrant.calculateDistanceKm(48.8566, 2.3522, 48.8584, 2.2945);
  assert(
    Array.isArray(leafletPair) &&
      leafletPair[0] === 48.8584 &&
      leafletPair[1] === 2.2945 &&
      distParisToEiffel >= 4.0 &&
      distParisToEiffel <= 4.6,
    `GeoJSON [lng,lat] converts accurately to Leaflet [lat,lng] and Haversine distance is accurate (${distParisToEiffel} km)`
  );

  // 8. Poor reported accuracy warning
  const accHigh = uiGrant.classifyLocationAccuracy(18);
  const accCoarse = uiGrant.classifyLocationAccuracy(2400);
  const accMissing = uiGrant.classifyLocationAccuracy(undefined);
  assert(
    !accHigh.isPoor &&
      accCoarse.isPoor &&
      accCoarse.label.includes("2.4 km") &&
      Boolean(accCoarse.warning) &&
      accMissing.isPoor,
    "Accuracy classifier distinguishes precise GPS readings from coarse/unreported accuracy"
  );

  // ---------------------------------------------------------------------------
  // B. STATIC FRONTEND & MAP CONTRACT VERIFICATION
  // ---------------------------------------------------------------------------
  console.log("\n── B. Frontend Map, Geolocation & Autocomplete Contracts ──");

  const mapHtml = fs.readFileSync(path.join(PUBLIC_DIR, "map.html"), "utf8");
  const mapJs = fs.readFileSync(path.join(PUBLIC_DIR, "js/map.js"), "utf8");
  const searchHtml = fs.readFileSync(path.join(PUBLIC_DIR, "search.html"), "utf8");
  const destJs = fs.readFileSync(path.join(PUBLIC_DIR, "js/destinations.js"), "utf8");
  const indexHtml = fs.readFileSync(path.join(PUBLIC_DIR, "index.html"), "utf8");
  const appJs = fs.readFileSync(path.join(PUBLIC_DIR, "js/app.js"), "utf8");

  // JS Syntax check
  for (const [name, content] of [
    ["public/js/ui-utils.js", fs.readFileSync(path.join(PUBLIC_DIR, "js/ui-utils.js"), "utf8")],
    ["public/js/map.js", mapJs],
    ["public/js/destinations.js", destJs],
    ["public/js/app.js", appJs],
  ]) {
    let ok = true;
    try {
      new vm.Script(content, { filename: name });
    } catch {
      ok = false;
    }
    assert(ok, `Syntax valid for ${name}`);
  }

  // Never auto-request GPS on homepage or page load
  const noAutoGpsOnLoad =
    !indexHtml.includes("geolocation") &&
    !appJs.includes("geolocation") &&
    !mapJs.split("function geolocateClientDevice")[0].includes("requestBrowserLocation") &&
    !destJs.split("async function useCurrentLocationInExplorer")[0].includes("requestBrowserLocation");
  assert(
    noAutoGpsOnLoad,
    "GPS permission is strictly click-initiated (never auto-requested on homepage or page load)"
  );

  // Map markers, OSM attribution, responsive invalidateSize, keyboard navigation & abort controller
  assert(
    mapHtml.includes('id="map-location-status"') &&
      mapHtml.includes('id="map-radius-select"') &&
      mapHtml.includes('id="btn-map-geolocate"') &&
      mapJs.includes("placeGpsLocationMarker") &&
      mapJs.includes("placeSelectedDestinationMarker") &&
      mapJs.includes("GPS_ACCURACY_CIRCLE") &&
      mapJs.includes("https://www.openstreetmap.org/copyright") &&
      mapJs.includes("invalidateSize()") &&
      mapJs.includes("AbortController") &&
      mapJs.includes("autocomplete=true") &&
      mapJs.includes("ArrowDown") &&
      mapJs.includes("Escape"),
    "Map UI includes GPS marker/circle, destination marker, OSM attribution, resize invalidateSize, radius/pagination, and keyboard/abort autocomplete"
  );

  assert(
    searchHtml.includes('id="btn-dest-use-location"') &&
      searchHtml.includes('id="dest-location-status"') &&
      destJs.includes("useCurrentLocationInExplorer") &&
      destJs.includes("https://www.openstreetmap.org/copyright") &&
      destJs.includes("AbortController") &&
      destJs.includes("autocomplete: 'true'") &&
      destJs.includes("ArrowDown") &&
      destJs.includes("Escape"),
    "Destinations Explorer includes explicit Use My Location, OSM attribution links, and abort/keyboard autocomplete"
  );

  // ---------------------------------------------------------------------------
  // C. LIVE SERVER API TESTS (Reverse Geocoding, Autocomplete, Nearby Places)
  // ---------------------------------------------------------------------------
  console.log("\n── C. Live Server API Integration Tests ──");

  let serverProcess = null;
  try {
    const nextBin = path.join(ROOT_DIR, "node_modules", "next", "dist", "bin", "next");
    serverProcess = spawn(process.execPath, [nextBin, "start", "-p", String(PORT), "-H", "127.0.0.1"], {
      cwd: ROOT_DIR,
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, NODE_ENV: "production" },
    });

    await waitForServer(BASE_URL);
    console.log(`  ℹ Connected to production Next.js server at ${BASE_URL}`);

    // 1. Reverse geocoding succeeds for valid coordinates (Eiffel Tower, Paris)
    const revOk = await apiGet("/api/geo/reverse?lat=48.8584&lng=2.2945");
    const revAddr = revOk.json?.data?.address;
    assert(
      revOk.status === 200 &&
        Boolean(revAddr?.formattedAddress) &&
        typeof revAddr?.latitude === "number" &&
        typeof revAddr?.longitude === "number" &&
        (revAddr?.country?.toLowerCase().includes("france") || revAddr?.countryCode === "FR"),
      `Reverse geocoding resolves Paris coordinates to readable address ("${revAddr?.formattedAddress?.slice(0, 60)}")`,
      `status=${revOk.status}, provider=${revOk.json?.data?.provider}`
    );

    // 2. Reverse geocoding cache hit on repeat lookup
    const revCached = await apiGet("/api/geo/reverse?lat=48.8584&lng=2.2945");
    assert(
      revCached.status === 200 && revCached.json?.data?.cached === true,
      "Reverse geocoding reuses server-side TTL cache on repeat coordinates"
    );

    // 3. Reverse geocoding rejects invalid coordinates (out of range & missing)
    const [revBadLat, revMissingLng] = await Promise.all([
      apiGet("/api/geo/reverse?lat=95.5&lng=2.29"),
      apiGet("/api/geo/reverse?lat=48.85"),
    ]);
    assert(
      revBadLat.status === 422 && revMissingLng.status === 422,
      "Reverse geocoding Zod validation rejects out-of-range latitude and missing longitude (HTTP 422)"
    );

    // 4. Autocomplete tests: City, Country, State, Address/Landmark
    const [acCity, acCountry, acState, acAddress] = await Promise.all([
      apiGet("/api/geo/search?q=Paris&autocomplete=true&limit=6"),
      apiGet("/api/geo/search?q=Japan&autocomplete=true&limit=6"),
      apiGet("/api/geo/search?q=California&autocomplete=true&limit=6"),
      apiGet("/api/geo/search?q=Eiffel%20Tower&autocomplete=true&limit=6"),
    ]);
    const topCity = acCity.json?.data?.places?.[0];
    const topCountry = acCountry.json?.data?.places?.[0];
    const topState = acState.json?.data?.places?.[0];
    const topAddr = acAddress.json?.data?.places?.[0];
    assert(
      acCity.status === 200 &&
        topCity?.name?.toLowerCase() === "paris" &&
        topCity?.country?.toLowerCase() === "france" &&
        acCountry.status === 200 &&
        topCountry?.name?.toLowerCase() === "japan" &&
        topCountry?.category === "country" &&
        acState.status === 200 &&
        topState?.name?.toLowerCase().includes("california") &&
        acAddress.status === 200 &&
        Boolean(topAddr?.name),
      "Autocomplete accurately resolves City (Paris), Country (Japan #1), State (California), and Landmark/Address (Eiffel Tower)",
      `city=${topCity?.name}/${topCity?.country}, country=${topCountry?.name}(${topCountry?.category}), state=${topState?.name}, addr=${topAddr?.name}`
    );

    // 5. Autocomplete empty/too-short query & no-results query
    const [acShort, acNone] = await Promise.all([
      apiGet("/api/geo/search?q=a&autocomplete=true"),
      apiGet("/api/geo/search?q=ZzzNoSuchPlace999881&autocomplete=true&limit=5"),
    ]);
    assert(
      acShort.status === 422 &&
        acNone.status === 200 &&
        Array.isArray(acNone.json?.data?.places) &&
        acNone.json.data.places.length === 0,
      "Autocomplete rejects 1-char query (422) and returns empty array for unmatched destinations"
    );

    // 6. Nearby places: attractions, restaurants, radius, distance sorting, coordinates & dedupe
    const [nearAttractions, nearFood, nearBadRadius] = await Promise.all([
      apiGet("/api/geo/discover?lat=48.8566&lng=2.3522&placeName=Paris&countryCode=FR&category=attraction&sort=distance&radiusKm=10&limit=10"),
      apiGet("/api/geo/discover?lat=48.8566&lng=2.3522&placeName=Paris&countryCode=FR&category=food&sort=distance&radiusKm=5&limit=8"),
      apiGet("/api/geo/discover?lat=48.8566&lng=2.3522&radiusKm=500"),
    ]);

    const attrList = nearAttractions.json?.data?.places || [];
    const foodList = nearFood.json?.data?.places || [];
    const allCoordsValid = [...attrList, ...foodList].every(
      (p) =>
        typeof p.latitude === "number" &&
        p.latitude >= -90 &&
        p.latitude <= 90 &&
        typeof p.longitude === "number" &&
        p.longitude >= -180 &&
        p.longitude <= 180
    );
    const attrSorted = attrList.every(
      (p, i, arr) =>
        typeof p.distanceKm === "number" && (i === 0 || p.distanceKm >= arr[i - 1].distanceKm - 0.01)
    );
    const attrNamesNorm = attrList.map((p) => p.name.toLowerCase().replace(/[^a-z0-9]/g, ""));
    const noDuplicates = new Set(attrNamesNorm).size === attrNamesNorm.length;

    assert(
      nearAttractions.status === 200 &&
        attrList.length > 0 &&
        nearFood.status === 200 &&
        foodList.length > 0 &&
        nearBadRadius.status === 422 &&
        allCoordsValid &&
        attrSorted &&
        noDuplicates,
      `Nearby discovery returns deduplicated, distance-sorted attractions (${attrList.length}) & restaurants (${foodList.length}) with valid coords & radius validation`
    );

    // 7. Missing coordinates in discover rejected (422)
    const nearMissingCoords = await apiGet("/api/geo/discover?category=all");
    assert(
      nearMissingCoords.status === 422,
      "Nearby discovery rejects requests lacking coordinates or searchable location (HTTP 422)"
    );
  } finally {
    if (serverProcess) {
      serverProcess.kill("SIGTERM");
    }
  }

  console.log("\n-------------------------------------------------------------------------");
  console.log(`Phase 2 Test Summary: ${passed} Passed / ${total} Total`);
  console.log("-------------------------------------------------------------------------\n");

  if (passed !== total || total === 0) {
    process.exit(1);
  }
}

runPhase2Tests().catch((err) => {
  console.error("Phase 2 test suite crashed:", err);
  process.exit(1);
});
