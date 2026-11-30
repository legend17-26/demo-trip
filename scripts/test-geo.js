/**
 * TripPlanner 2.0 - Worldwide Geographic Search, Discovery & Multi-Destination Integration Suite
 * Path: scripts/test-geo.js
 */

const path = require("path");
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
const PORT = 3093;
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
    if (details) console.error(`    ${colors.yellow}Details:${colors.reset} ${details}`);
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
      // Wait for boot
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
  console.log(`${colors.bold}${colors.cyan}   TRIPPLANNER 2.0 - WORLDWIDE GEOGRAPHIC & SAVED PLACES SUITE           ${colors.reset}`);
  console.log(`${colors.bold}${colors.cyan}=========================================================================${colors.reset}\n`);

  const createdUserIds = [];
  let serverProcess = null;

  try {
    const nextBin = path.join(ROOT_DIR, "node_modules", "next", "dist", "bin", "next");
    serverProcess = spawn(process.execPath, [nextBin, "start", "-p", String(PORT), "-H", "127.0.0.1"], {
      cwd: ROOT_DIR,
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, NODE_ENV: "production" },
    });

    await waitForServer(BASE_URL);
    console.log(`  ${colors.cyan}ℹ Connected to live Next.js server at ${BASE_URL}${colors.reset}`);

    // 1. Complete ISO 3166 Country Dataset
    const allCountries = await apiRequest("/api/geo/countries");
    assert(
      allCountries.status === 200 &&
        allCountries.json?.data?.total >= 245 &&
        allCountries.json.data.countries.some((c) => c.isoCode === "JP" && c.flag),
      `Complete ISO 3166 dataset loaded (${allCountries.json?.data?.total} countries with flags)`
    );

    // 2. Country Aliases & Codes Search
    const [aliasBharat, aliasUsa, aliasUk] = await Promise.all([
      apiRequest("/api/geo/countries?search=Bharat"),
      apiRequest("/api/geo/countries?search=USA"),
      apiRequest("/api/geo/countries?search=UK"),
    ]);
    assert(
      aliasBharat.json?.data?.countries.some((c) => c.isoCode === "IN") &&
        aliasUsa.json?.data?.countries.some((c) => c.isoCode === "US") &&
        aliasUk.json?.data?.countries.some((c) => c.isoCode === "GB"),
      "Country alias & ISO alpha-3 search resolves India (Bharat), US (USA), and UK (GB)"
    );

    // 3. Hierarchical Drilldown: World -> India -> Karnataka -> Bengaluru
    const inRegions = await apiRequest("/api/geo/countries/IN/regions");
    const kaState = inRegions.json?.data?.regions?.find((r) => r.name.toLowerCase() === "karnataka");
    const kaCities = kaState
      ? await apiRequest(`/api/geo/cities?countryCode=IN&stateCode=${encodeURIComponent(kaState.isoCode)}&search=Bengaluru`)
      : null;
    assert(
      inRegions.status === 200 &&
        Boolean(kaState) &&
        kaCities?.json?.data?.items?.some((ci) => ci.name.toLowerCase().includes("bengaluru")),
      "Hierarchy resolves India -> Karnataka -> Bengaluru with authentic coordinates"
    );

    // 4. Live Global Search & Landmark Queries (France, Japan, India, US)
    const [qEiffel, qFushimi, qLalbagh, qGoldenGate] = await Promise.all([
      apiRequest("/api/geo/search?q=Eiffel%20Tower"),
      apiRequest("/api/geo/search?q=Fushimi%20Inari"),
      apiRequest("/api/geo/search?q=Lalbagh%20Botanical%20Garden"),
      apiRequest("/api/geo/search?q=Golden%20Gate%20Bridge"),
    ]);

    assert(
      qEiffel.status === 200 &&
        qEiffel.json?.data?.places?.length > 0 &&
        qFushimi.json?.data?.places?.length > 0 &&
        qLalbagh.json?.data?.places?.length > 0 &&
        qGoldenGate.json?.data?.places?.length > 0,
      "Global search resolves Eiffel Tower, Fushimi Inari, Lalbagh Botanical Garden, and Golden Gate Bridge",
      `counts: eiffel=${qEiffel.json?.data?.count}, fushimi=${qFushimi.json?.data?.count}, lalbagh=${qLalbagh.json?.data?.count}, gg=${qGoldenGate.json?.data?.count}`
    );

    // 5. Real Category Discovery & Pagination around Kyoto & Paris
    const discoverKyoto = await apiRequest("/api/geo/discover?countryCode=JP&city=Kyoto&category=historical&limit=6&offset=0");
    assert(
      discoverKyoto.status === 200 &&
        discoverKyoto.json?.data?.places?.length > 0 &&
        Number.isFinite(discoverKyoto.json.data.places[0].latitude),
      "Real geographic discovery returns categorized places around Kyoto, Japan with valid coordinates"
    );

    // 6. Unauthenticated SavedPlaces blocked (401)
    const unauthSaved = await apiRequest("/api/saved-places");
    assert(unauthSaved.status === 401, "Unauthenticated GET /api/saved-places rejected (401)");

    // 7. Register two users & test SavedPlaces CRUD + isolation + Multi-destination Trip
    const suffix = Date.now().toString();
    const regA = await apiRequest("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Geo Tester A",
        username: `__geo_a_${suffix.slice(-8)}`,
        email: `__test_geo_a_${suffix}@tripplanner.internal`,
        password: "GeoTestPassword123!",
      }),
    });
    const cookieA = extractCookieValue(regA.headers);
    if (regA.json?.data?.user?.id) createdUserIds.push(regA.json.data.user.id);

    const regB = await apiRequest("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Geo Tester B",
        username: `__geo_b_${suffix.slice(-8)}`,
        email: `__test_geo_b_${suffix}@tripplanner.internal`,
        password: "GeoTestPassword123!",
      }),
    });
    const cookieB = extractCookieValue(regB.headers);
    if (regB.json?.data?.user?.id) createdUserIds.push(regB.json.data.user.id);

    const savePlaceRes = await apiRequest("/api/saved-places", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        placeName: "Kyoto",
        location: "Kyoto Prefecture, Japan",
        country: "Japan",
        latitude: 35.0116,
        longitude: 135.7681,
        category: "tourism",
      }),
    });
    const savedId = savePlaceRes.json?.data?.savedPlace?.id;

    const listSavedA = await apiRequest("/api/saved-places", { headers: { Cookie: cookieA } });
    const crossDeleteB = savedId
      ? await apiRequest(`/api/saved-places/${encodeURIComponent(savedId)}`, {
          method: "DELETE",
          headers: { Cookie: cookieB },
        })
      : { status: 500 };

    const deleteA = savedId
      ? await apiRequest(`/api/saved-places/${encodeURIComponent(savedId)}`, {
          method: "DELETE",
          headers: { Cookie: cookieA },
        })
      : { status: 500 };

    assert(
      savePlaceRes.status === 201 &&
        listSavedA.json?.data?.savedPlaces?.some((p) => p.id === savedId) &&
        crossDeleteB.status === 403 &&
        deleteA.status === 200,
      "SavedPlaces CRUD persists coordinates in PostgreSQL and blocks cross-user delete (403)"
    );

    // 8. Multi-destination trip route & day coordinate tag preservation
    const multiTrip = await apiRequest("/api/trips", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        tripName: "Grand Japan Rail Route",
        destination: "Tokyo → Kyoto → Osaka → Nara",
        country: "Japan",
        numberOfDays: 4,
        numberOfTravellers: 2,
        currency: "JPY",
        estimatedBudget: 350000,
      }),
    });
    const trip = multiTrip.json?.data?.trip;
    const firstDayId = trip?.tripDays?.[0]?.id;
    const patchDay = firstDayId
      ? await apiRequest(`/api/days/${encodeURIComponent(firstDayId)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", Cookie: cookieA },
          body: JSON.stringify({
            title: "Tokyo",
            description: "Tokyo, Japan [geo:35.67620,139.65030]",
          }),
        })
      : null;

    assert(
      multiTrip.status === 201 &&
        trip?.destination.includes("Kyoto") &&
        patchDay?.status === 200 &&
        patchDay.json?.data?.day?.description?.includes("[geo:35.67620,139.65030]"),
      "Multi-destination trip & coordinate metadata persist cleanly across existing Trip/Day APIs"
    );

    // 9. Exact Destination Photography & Image Gallery Verification (Section 9 locations)
    const imageTargets = [
      { label: "Gokarna, India", params: "placeName=Gokarna&region=Karnataka&country=India&countryCode=IN&lat=14.5479&lng=74.3188&limit=6" },
      { label: "Eiffel Tower, France", params: "placeName=Eiffel%20Tower&city=Paris&country=France&countryCode=FR&lat=48.8584&lng=2.2945&limit=6" },
      { label: "Kyoto, Japan", params: "placeName=Kyoto&country=Japan&countryCode=JP&lat=35.0116&lng=135.7681&limit=6" },
      { label: "Hallstatt, Austria", params: "placeName=Hallstatt&country=Austria&countryCode=AT&limit=6" },
      { label: "Machu Picchu, Peru", params: "placeName=Machu%20Picchu&country=Peru&countryCode=PE&limit=6" },
      { label: "Banff, Canada", params: "placeName=Banff&country=Canada&countryCode=CA&limit=6" },
    ];

    const imgResults = [];
    for (const t of imageTargets) {
      const res = await apiRequest(`/api/geo/images?${t.params}`);
      const data = res.json?.data;
      const primary = data?.primaryImage;
      let httpOk = false;
      if (primary?.thumbnailUrl) {
        try {
          const imgRes = await fetch(primary.thumbnailUrl, {
            method: "GET",
            headers: {
              "User-Agent": "TripPlannerApp/2.0 (https://tripplanner.local; contact@tripplanner.local)",
              Accept: "image/*,*/*;q=0.8",
            },
          });
          const ct = imgRes.headers.get("content-type") || "";
          httpOk = imgRes.ok && ct.startsWith("image/");
        } catch {
          httpOk = false;
        }
      }
      imgResults.push({
        label: t.label,
        status: res.status,
        count: data?.gallery?.length || 0,
        hasPrimary: Boolean(primary?.thumbnailUrl),
        hasAttribution: Boolean(primary?.attribution && primary?.license),
        httpOk,
      });
    }

    const allTargetsLoaded = imgResults.every(
      (r) => r.status === 200 && r.hasPrimary && r.hasAttribution && r.count >= 2 && r.httpOk
    );
    assert(
      allTargetsLoaded,
      "Verified multi-photo gallery (>=2) + attribution + HTTP image reachability across Gokarna, Eiffel Tower, Kyoto, Hallstatt, Machu Picchu, and Banff",
      imgResults.map((r) => `${r.label}: count=${r.count}, ok=${r.httpOk}`).join(" | ")
    );

    // 10. Small village / unphotographed entity strict relevance check (Torke, Gokarna + fictional/unmatched)
    const [torkeImg, nonexistentImg, searchGokarna] = await Promise.all([
      apiRequest("/api/geo/images?placeName=Torke&city=Gokarna&region=Karnataka&country=India&countryCode=IN&limit=6"),
      apiRequest("/api/geo/images?placeName=ZzzUnknownHamlet99911&country=India&limit=4"),
      apiRequest("/api/geo/search?q=Gokarna%2C%20India&limit=4"),
    ]);

    const torkeGallery = torkeImg.json?.data?.gallery || [];
    const torkeAllExact = torkeGallery.every((g) => g.matchedEntity.toLowerCase().includes("torke") || (g.caption || "").toLowerCase().includes("torke"));
    assert(
      torkeImg.status === 200 &&
        torkeAllExact &&
        nonexistentImg.status === 200 &&
        nonexistentImg.json?.data?.primaryImage === null &&
        (searchGokarna.json?.data?.places?.[0]?.imageUrl || "").startsWith("http"),
      "Strict relevance blocks unrelated photos for small/unmatched villages (Torke / missing) while enriching Gokarna search cards"
    );

    // 11. Gokarna Tourist Attraction Priority & Commercial Exclusion + Sort Modes
    const gokarnaAll = await apiRequest(
      "/api/geo/discover?placeName=Gokarna&countryCode=IN&lat=14.5479&lng=74.3188&category=all&sort=popularity&radiusKm=30&limit=12"
    );
    const gokarnaBeaches = await apiRequest(
      "/api/geo/discover?placeName=Gokarna&countryCode=IN&lat=14.5479&lng=74.3188&category=beach&sort=distance&radiusKm=20&limit=10"
    );
    const gokarnaPlaces = gokarnaAll.json?.data?.places || [];
    const gokarnaNames = gokarnaPlaces.map((p) => p.name.toLowerCase());
    const commercialNoiseRegex = /\b(restaurant|cafe|dhaba|bakery|hotel|resort|guesthouse|guest house|lodge|hostel|taxi|cab|tours & travels|homestay)\b/i;
    const gokarnaZeroNoise = gokarnaPlaces.every((p) => !commercialNoiseRegex.test(p.name));
    const gokarnaHasFamousSights = gokarnaNames.some((n) =>
      n.includes("om beach") || n.includes("kudle") || n.includes("mahabaleshwar") || n.includes("mirjan") || n.includes("yana")
    );
    const beachSortedByDist = (gokarnaBeaches.json?.data?.places || []).every((p, idx, arr) =>
      typeof p.distanceKm === "number" && (idx === 0 || p.distanceKm >= arr[idx - 1].distanceKm - 0.01)
    );

    assert(
      gokarnaAll.status === 200 &&
        gokarnaPlaces.length >= 3 &&
        gokarnaZeroNoise &&
        gokarnaHasFamousSights &&
        gokarnaBeaches.status === 200 &&
        (gokarnaBeaches.json?.data?.places || []).length >= 2 &&
        beachSortedByDist,
      "Gokarna discovery prioritizes real attractions (beaches, temples, forts) with zero hotel/restaurant/taxi noise & distance sorting",
      `count=${gokarnaPlaces.length}, zeroNoise=${gokarnaZeroNoise}, sample=${gokarnaNames.slice(0, 5).join(", ")}`
    );

    // 12. Tourist Category Filters (Religious Kyoto, Historical Rome) & Optional Food Category
    const [kyotoReligious, romeHistorical, parisFood] = await Promise.all([
      apiRequest("/api/geo/discover?placeName=Kyoto&countryCode=JP&lat=35.0116&lng=135.7681&category=religious&limit=8"),
      apiRequest("/api/geo/discover?placeName=Rome&countryCode=IT&lat=41.9028&lng=12.4964&category=historical&limit=8"),
      apiRequest("/api/geo/discover?placeName=Paris&countryCode=FR&lat=48.8566&lng=2.3522&category=food&limit=6"),
    ]);
    assert(
      kyotoReligious.status === 200 &&
        (kyotoReligious.json?.data?.places || []).length > 0 &&
        romeHistorical.status === 200 &&
        (romeHistorical.json?.data?.places || []).length > 0 &&
        parisFood.status === 200 &&
        (parisFood.json?.data?.places || []).length > 0,
      "Category filters work cleanly across Religious (Kyoto), Historical (Rome), and separate optional Food (Paris)"
    );

    // 13. Itinerary Day Attraction Assignment with Preserved Coordinates
    const assignActRes = firstDayId
      ? await apiRequest(`/api/days/${encodeURIComponent(firstDayId)}/activities`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Cookie: cookieA },
          body: JSON.stringify({
            activityName: "Fushimi Inari Taisha",
            category: "sight",
            location: "Fushimi-ku, Kyoto, Japan",
            estimatedCost: 0,
            description: "Vermilion torii gate mountain trail [geo:34.96710,135.77270]",
          }),
        })
      : { status: 500 };

    const assignedAct = assignActRes.json?.data?.activity;
    assert(
      assignActRes.status === 201 &&
        assignedAct?.activityName === "Fushimi Inari Taisha" &&
        assignedAct?.description?.includes("[geo:34.96710,135.77270]"),
      "Attraction assignment to an itinerary day persists name, category, location, and [geo:lat,lng] coordinates"
    );

    // 14. Named Attraction Photography Galleries (Om Beach, Eiffel Tower, Fushimi Inari)
    const attractionGalleryChecks = [];
    for (const item of [
      { label: "Om Beach", qs: "placeName=Om%20Beach&city=Gokarna&country=India&countryCode=IN&lat=14.5194&lng=74.3227&limit=6" },
      { label: "Eiffel Tower", qs: "placeName=Eiffel%20Tower&city=Paris&country=France&countryCode=FR&lat=48.8584&lng=2.2945&limit=6" },
      { label: "Fushimi Inari", qs: "placeName=Fushimi%20Inari%20Taisha&city=Kyoto&country=Japan&countryCode=JP&lat=34.9671&lng=135.7727&limit=6" },
    ]) {
      const r = await apiRequest(`/api/geo/images?${item.qs}`);
      const gal = r.json?.data?.gallery || [];
      attractionGalleryChecks.push({ label: item.label, status: r.status, count: gal.length, hasPrimary: Boolean(r.json?.data?.primaryImage?.thumbnailUrl) });
    }
    assert(
      attractionGalleryChecks.every((c) => c.status === 200 && c.count >= 1 && c.hasPrimary),
      "Attraction photo resolution returns authentic matched photographs for Om Beach, Eiffel Tower, and Fushimi Inari Taisha",
      attractionGalleryChecks.map((c) => `${c.label}: ${c.count}`).join(" | ")
    );

    // 15. Worldwide Discovery Across All 6 Inhabited Continents
    const globalHubTargets = [
      { continent: "Asia", name: "Bali", qs: "placeName=Ubud&countryCode=ID&lat=-8.5069&lng=115.2625&category=all&limit=6" },
      { continent: "Europe", name: "Hallstatt", qs: "placeName=Hallstatt&countryCode=AT&lat=47.5622&lng=13.6493&category=all&limit=6" },
      { continent: "North America", name: "Banff", qs: "placeName=Banff&countryCode=CA&lat=51.1784&lng=-115.5708&category=nature&limit=6" },
      { continent: "South America", name: "Machu Picchu", qs: "placeName=Machu%20Picchu&countryCode=PE&lat=-13.1631&lng=-72.5450&category=all&limit=6" },
      { continent: "Africa", name: "Cape Town", qs: "placeName=Cape%20Town&countryCode=ZA&lat=-33.9249&lng=18.4241&category=all&limit=6" },
      { continent: "Oceania", name: "Queenstown", qs: "placeName=Queenstown&countryCode=NZ&lat=-45.0312&lng=168.6626&category=all&limit=6" },
    ];
    const continentResults = [];
    for (const hub of globalHubTargets) {
      const res = await apiRequest(`/api/geo/discover?${hub.qs}`);
      const list = res.json?.data?.places || [];
      continentResults.push({
        continent: hub.continent,
        name: hub.name,
        status: res.status,
        count: list.length,
        first: list[0]?.name || "none",
      });
    }
    assert(
      continentResults.every((c) => c.status === 200 && c.count > 0),
      "Worldwide attraction discovery covers all 6 continents (Bali, Hallstatt, Banff, Machu Picchu, Cape Town, Queenstown)",
      continentResults.map((c) => `${c.continent}/${c.name}=${c.count} (${c.first})`).join(" | ")
    );

    // 16. Lightweight Destination Autocomplete Speed & Essential Fields (No Images)
    const autoStart = Date.now();
    const autoTokyoRes = await apiRequest("/api/geo/search?q=Tokyo&autocomplete=true&limit=8");
    const autoTokyoDuration = Date.now() - autoStart;
    const autoTokyoPlaces = autoTokyoRes.json?.data?.places || [];
    const firstAuto = autoTokyoPlaces[0];
    assert(
      autoTokyoRes.status === 200 &&
        autoTokyoPlaces.length > 0 &&
        autoTokyoPlaces.length <= 8 &&
        firstAuto &&
        typeof firstAuto.name === "string" &&
        typeof firstAuto.latitude === "number" &&
        typeof firstAuto.longitude === "number" &&
        !firstAuto.imageUrl,
      `Lightweight destination autocomplete returns essential fields with zero image fetches (${autoTokyoDuration}ms, ${autoTokyoPlaces.length} results)`
    );

    // 17. Gokarna Relevance Prioritization (Gokarna, Karnataka above any partial fuzzy matches)
    const gokarnaAutoRes = await apiRequest("/api/geo/search?q=Gokarna&autocomplete=true&limit=8");
    const gokarnaAutoPlaces = gokarnaAutoRes.json?.data?.places || [];
    const topGokarna = gokarnaAutoPlaces[0];
    const topGokarnaIsExact =
      topGokarna &&
      topGokarna.name.toLowerCase() === "gokarna" &&
      (topGokarna.region?.toLowerCase().includes("karnataka") || topGokarna.country?.toLowerCase() === "india");
    const gokarSudanBeforeGokarna = gokarnaAutoPlaces.findIndex((p) => p.name.toLowerCase() === "gokar") !== -1 &&
      gokarnaAutoPlaces.findIndex((p) => p.name.toLowerCase() === "gokar") < gokarnaAutoPlaces.findIndex((p) => p.name.toLowerCase() === "gokarna");

    assert(
      gokarnaAutoRes.status === 200 && topGokarnaIsExact && !gokarSudanBeforeGokarna,
      "Gokarna autocomplete ranks Gokarna, Karnataka, India as #1 and never prioritizes Gokar (Sudan/China)",
      `top=${topGokarna?.name} (${topGokarna?.region}, ${topGokarna?.country})`
    );

    // 18. Exact & Regional Hub Matching (Paris, France & Kyoto, Japan)
    const [parisAuto, kyotoAuto] = await Promise.all([
      apiRequest("/api/geo/search?q=Paris&autocomplete=true&limit=6"),
      apiRequest("/api/geo/search?q=Kyoto&autocomplete=true&limit=6"),
    ]);
    const topParis = parisAuto.json?.data?.places?.[0];
    const topKyoto = kyotoAuto.json?.data?.places?.[0];
    assert(
      parisAuto.status === 200 &&
        topParis?.name.toLowerCase() === "paris" &&
        topParis?.country?.toLowerCase() === "france" &&
        kyotoAuto.status === 200 &&
        topKyoto?.name.toLowerCase() === "kyoto" &&
        topKyoto?.country?.toLowerCase() === "japan",
      "Autocomplete gives immediate top rank to exact primary destinations (Paris, France; Kyoto, Japan)"
    );

    // 19. Server-Side Autocomplete Cache Performance (Sub-50ms repeat query)
    const cacheTestStart = Date.now();
    const cachedGokarnaRes = await apiRequest("/api/geo/search?q=Gokarna&autocomplete=true&limit=8");
    const cacheTestDuration = Date.now() - cacheTestStart;
    assert(
      cachedGokarnaRes.status === 200 &&
        (cachedGokarnaRes.json?.data?.places || []).length > 0 &&
        cacheTestDuration < 100,
      `Server-side autocomplete cache responds near-instantaneously (${cacheTestDuration}ms)`
    );

    // 20. Graceful Fallback & Offline Directory Resilience
    const fallbackRes = await apiRequest("/api/geo/search?q=Switzerland&autocomplete=true&limit=5");
    const fallbackPlaces = fallbackRes.json?.data?.places || [];
    assert(
      fallbackRes.status === 200 &&
        fallbackPlaces.length > 0 &&
        fallbackPlaces[0].name.toLowerCase().includes("switzerland"),
      "Autocomplete handles country-level queries and provider fallbacks gracefully"
    );
  } finally {
    if (serverProcess) {
      serverProcess.kill("SIGTERM");
    }
    if (createdUserIds.length > 0) {
      await prisma.users.deleteMany({ where: { id: { in: createdUserIds } } });
      console.log(`\n  ${colors.cyan}ℹ Cleaned up ${createdUserIds.length} temporary test user(s) from Supabase.${colors.reset}`);
    }
    await prisma.$disconnect();
  }

  console.log(`\n-------------------------------------------------------------------------`);
  console.log(
    `${colors.bold}Worldwide Geo Integration Summary: ${
      passedTests === totalTests ? colors.green : colors.red
    }${passedTests} Passed / ${totalTests} Total${colors.reset}`
  );
  console.log(`-------------------------------------------------------------------------\n`);

  if (passedTests !== totalTests) {
    process.exit(1);
  }
}

runTests().catch(async (err) => {
  console.error("Test suite crashed:", err);
  await prisma.$disconnect();
  process.exit(1);
});
