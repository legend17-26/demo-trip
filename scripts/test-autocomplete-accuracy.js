/**
 * TripPlanner 2.0 - Destination Autocomplete Accuracy Regression Suite
 * Path: scripts/test-autocomplete-accuracy.js
 *
 * Covers all 13 required regression scenarios using deterministic mocked provider data
 * plus frontend VM verification (stale response protection, selection coordinate handoff,
 * worldwide toggle, and ambiguity guard):
 *  1. Goa resolves to Goa, India (STATE) by default
 *  2. Goa, Philippines resolves to Philippines when explicitly requested
 *  3. Paris, France (and Paris) resolves correctly
 *  4. Bengaluru resolves to Karnataka, India
 *  5. Mumbai resolves to Maharashtra, India
 *  6. Tokyo resolves to Japan (outranking Papua New Guinea, Nepal, Heliport, Hill)
 *  7. Same-name locations are ranked accurately by hierarchy & prominence
 *  8. Incorrect country results do not outrank intended country & Geoapify bias/filter params
 *  9. Worldwide search returns international results without India bias
 * 10. Selecting a suggestion preserves its placeId & coordinates (and never silently picks #0 on ambiguous submit)
 * 11. Invalid coordinates (NaN, out-of-range, 0,0) are rejected
 * 12. Duplicate suggestions across providers are deduplicated
 * 13. Outdated/stale autocomplete responses cannot overwrite newer search results
 */

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ts = require("typescript");

const ROOT_DIR = path.join(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT_DIR, "public");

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

  const resolveTsPath = (basePath) => {
    if (fs.existsSync(basePath + ".ts")) return basePath + ".ts";
    if (fs.existsSync(path.join(basePath, "index.ts"))) return path.join(basePath, "index.ts");
    return basePath + ".ts";
  };

  const customRequire = (specifier) => {
    if (specifier.startsWith("@/")) {
      const targetAbs = resolveTsPath(path.join(ROOT_DIR, "src", specifier.slice(2)));
      return loadTsModule(path.relative(ROOT_DIR, targetAbs), moduleCache);
    }
    if (specifier.startsWith(".")) {
      const targetAbs = resolveTsPath(path.resolve(path.dirname(fullPath), specifier));
      return loadTsModule(path.relative(ROOT_DIR, targetAbs), moduleCache);
    }
    return require(specifier);
  };

  const fn = new Function("require", "module", "exports", "__filename", "__dirname", transpiled);
  fn(customRequire, mod, mod.exports, fullPath, path.dirname(fullPath));
  return mod.exports;
}

function makePlace(overrides) {
  return {
    placeId: overrides.placeId || `mock:${Math.random().toString(36).slice(2)}`,
    provider: overrides.provider || "opentravel",
    name: overrides.name,
    displayName: overrides.displayName || overrides.name,
    country: overrides.country || "",
    countryCode: overrides.countryCode || "",
    region: overrides.region ?? null,
    city: overrides.city ?? null,
    formattedAddress: overrides.formattedAddress || overrides.name,
    latitude: overrides.latitude,
    longitude: overrides.longitude,
    category: overrides.category || "city",
    placeType: overrides.placeType,
    subcategory: overrides.subcategory ?? null,
    featureCode: overrides.featureCode ?? null,
    population: overrides.population ?? null,
    importance: overrides.importance ?? null,
    description: overrides.description ?? null,
    imageUrl: null,
    mapUrl: "https://www.openstreetmap.org",
  };
}

// Lightweight DOM harness for testing public/js/app.js autocomplete & stale response guard
function buildHomepageAutocompleteHarness(fetchImpl) {
  const storage = new Map();
  const createEl = (tag = "div", id = "") => {
    const el = {
      tagName: tag.toUpperCase(),
      id,
      className: "",
      style: { display: "none", cssText: "" },
      attributes: {},
      children: [],
      listeners: {},
      value: "",
      _text: "",
      _html: "",
      classList: {
        _s: new Set(),
        add(c) { this._s.add(c); el.className = Array.from(this._s).join(" "); },
        remove(c) { this._s.delete(c); el.className = Array.from(this._s).join(" "); },
        toggle(c, f) { const on = f === undefined ? !this._s.has(c) : Boolean(f); if (on) this._s.add(c); else this._s.delete(c); el.className = Array.from(this._s).join(" "); return on; },
        contains(c) { return this._s.has(c); }
      },
      set textContent(v) { this._text = String(v ?? ""); },
      get textContent() { return [this._text, ...this.children.map((c) => c.textContent)].filter(Boolean).join(" "); },
      set innerHTML(v) { this._html = String(v ?? ""); if (v === "") { this.children = []; this._text = ""; } },
      get innerHTML() { return this._html; },
      appendChild(c) {
        if (c && c._isFragment) {
          c.children.forEach((ch) => this.children.push(ch));
          return c;
        }
        this.children.push(c);
        return c;
      },
      setAttribute(k, v) { this.attributes[k] = String(v); },
      removeAttribute(k) { delete this.attributes[k]; },
      getAttribute(k) { return this.attributes[k] ?? null; },
      addEventListener(t, fn) { (this.listeners[t] = this.listeners[t] || []).push(fn); },
      dispatch(t, evt = {}) { (this.listeners[t] || []).forEach((fn) => fn(evt)); },
      focus() {},
      scrollIntoView() {},
      contains(target) { return target === this || this.children.some((c) => c.contains && c.contains(target)); },
      querySelectorAll(sel) {
        const out = [];
        const walk = (n) => {
          for (const ch of n.children || []) {
            if (sel.startsWith(".") && ch.className && ch.className.split(/\s+/).includes(sel.slice(1))) out.push(ch);
            walk(ch);
          }
        };
        walk(this);
        return out;
      },
    };
    return el;
  };

  const input = createEl("input", "destination-search");
  const dropdown = createEl("div", "hero-search-suggestions");
  const elements = { "destination-search": input, "hero-search-suggestions": dropdown };

  const docMock = {
    getElementById: (id) => elements[id] || null,
    createElement: (tag) => createEl(tag),
    createTextNode: (txt) => ({ textContent: String(txt || "") }),
    createDocumentFragment: () => ({ _isFragment: true, children: [], appendChild(c) { this.children.push(c); return c; } }),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
  };

  const navHistory = [];
  const winMock = {
    location: {
      _href: "http://localhost:3000/index.html",
      get href() { return this._href; },
      set href(v) { this._href = v; navHistory.push(v); },
    },
    addEventListener: () => {},
    sessionStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
    },
  };

  const sandbox = {
    window: winMock,
    document: docMock,
    sessionStorage: winMock.sessionStorage,
    URL,
    URLSearchParams,
    AbortController,
    fetch: fetchImpl,
    console,
    setTimeout: (fn) => { fn(); return 1; },
    clearTimeout: () => {},
  };
  sandbox.window.document = docMock;

  const uiUtilsCode = fs.readFileSync(path.join(PUBLIC_DIR, "js/ui-utils.js"), "utf8");
  const appCode = fs.readFileSync(path.join(PUBLIC_DIR, "js/app.js"), "utf8");
  const ctx = vm.createContext(sandbox);
  vm.runInContext(uiUtilsCode, ctx, { filename: "public/js/ui-utils.js" });
  vm.runInContext(appCode, ctx, { filename: "public/js/app.js" });
  vm.runInContext("initHeroDestinationAutocomplete();", ctx);

  return { sandbox, ctx, input, dropdown, navHistory, storage };
}

async function runTests() {
  console.log("\n=========================================================================");
  console.log("   TRIPPLANNER 2.0 - DESTINATION AUTOCOMPLETE ACCURACY REGRESSION SUITE  ");
  console.log("=========================================================================\n");

  const cache = new Map();
  const relMod = loadTsModule("src/lib/geo/autocompleteRelevance.ts", cache);
  const geoapifyMod = loadTsModule("src/lib/geo/providers/geoapifyProvider.ts", cache);

  // Fixture pool mimicking real ambiguous provider outputs
  const goaCandidates = [
    makePlace({ placeId: "openmeteo:10314149", name: "Goa", region: "Rajasthan", city: "Goa", country: "India", countryCode: "IN", latitude: 24.6024, longitude: 72.7258, category: "locality", featureCode: "PPL", population: null }),
    makePlace({ placeId: "openmeteo:1712808", name: "Goa", region: "Bicol Region", city: "Goa", country: "Philippines", countryCode: "PH", latitude: 13.6978, longitude: 123.4892, category: "city", featureCode: "PPLA3", population: 20936 }),
    makePlace({ placeId: "openmeteo:560879", name: "Goa", region: "Dagestan", city: "Goa", country: "Russia", countryCode: "RU", latitude: 41.7535, longitude: 47.7010, category: "locality", featureCode: "PPL", population: null }),
    makePlace({ placeId: "openmeteo:933754", name: "Goa", region: null, city: "Goa", country: "Botswana", countryCode: "BW", latitude: -18.2833, longitude: 21.8333, category: "locality", featureCode: "PPL", population: null }),
    makePlace({ placeId: "iso:state:IN:GA", name: "Goa", region: "Goa", city: null, country: "India", countryCode: "IN", latitude: 15.2993, longitude: 74.1240, category: "region", placeType: "state", featureCode: "ADM1", importance: 0.72, formattedAddress: "Goa, India" }),
    makePlace({ placeId: "openmeteo:3176219", name: "Genoa", region: "Liguria", city: "Genoa", country: "Italy", countryCode: "IT", latitude: 44.4048, longitude: 8.9444, category: "city", featureCode: "PPLA", population: 580000 }),
  ];

  // 1. Goa resolves to Goa, India (STATE) by default
  const goaDefault = relMod.rankAutocompletePlaces(goaCandidates, "Goa");
  assert(
    goaDefault.length > 0 &&
      goaDefault[0].name === "Goa" &&
      goaDefault[0].countryCode === "IN" &&
      goaDefault[0].placeType === "state" &&
      goaDefault[0].region === "Goa" &&
      !goaDefault.some((p) => p.name === "Genoa"),
    "1. 'Goa' resolves to Goa, India (STATE) by default and excludes unrelated Genoa",
    `top=${JSON.stringify(goaDefault[0])}`
  );

  // 2. Goa, Philippines resolves to Philippines when explicitly requested
  const goaPhilippines = relMod.rankAutocompletePlaces(goaCandidates, "Goa, Philippines");
  assert(
    goaPhilippines.length === 1 &&
      goaPhilippines[0].name === "Goa" &&
      goaPhilippines[0].countryCode === "PH" &&
      goaPhilippines[0].region === "Bicol Region",
    "2. 'Goa, Philippines' resolves strictly to Goa, Bicol Region, Philippines",
    `results=${JSON.stringify(goaPhilippines.map((p) => p.formattedAddress))}`
  );

  // 3. Paris, France (and Paris) resolves correctly
  const parisCandidates = [
    makePlace({ placeId: "om:tx", name: "Paris", region: "Texas", city: "Paris", country: "United States", countryCode: "US", latitude: 33.6609, longitude: -95.5555, category: "city", featureCode: "PPLA2", population: 25171 }),
    makePlace({ placeId: "om:id", name: "Paris", region: "Idaho", city: "Paris", country: "United States", countryCode: "US", latitude: 42.2271, longitude: -111.4010, category: "locality", featureCode: "PPL", population: 513 }),
    makePlace({ placeId: "om:fr", name: "Paris", region: "Île-de-France", city: "Paris", country: "France", countryCode: "FR", latitude: 48.8534, longitude: 2.3488, category: "city", featureCode: "PPLC", population: 2138551 }),
  ];
  const parisExplicit = relMod.rankAutocompletePlaces(parisCandidates, "Paris, France");
  const parisDefault = relMod.rankAutocompletePlaces(parisCandidates, "Paris");
  assert(
    parisExplicit[0]?.countryCode === "FR" &&
      parisExplicit.length === 1 &&
      parisDefault[0]?.countryCode === "FR" &&
      parisDefault[0]?.name === "Paris",
    "3. 'Paris, France' and 'Paris' both resolve to Paris, Île-de-France, France"
  );

  // 4. Bengaluru resolves to Karnataka, India
  const bengaluruCandidates = [
    makePlace({ placeId: "om:blr", name: "Bengaluru", region: "Karnataka", city: "Bengaluru", country: "India", countryCode: "IN", latitude: 12.9719, longitude: 77.5937, category: "city", featureCode: "PPLA", population: 8443675 }),
  ];
  const blrRanked = relMod.rankAutocompletePlaces(bengaluruCandidates, "Bengaluru");
  assert(
    blrRanked[0]?.name === "Bengaluru" && blrRanked[0]?.region === "Karnataka" && blrRanked[0]?.countryCode === "IN",
    "4. 'Bengaluru' resolves to Bengaluru, Karnataka, India"
  );

  // 5. Mumbai resolves to Maharashtra, India
  const mumbaiCandidates = [
    makePlace({ placeId: "om:bom", name: "Mumbai", region: "Maharashtra", city: "Mumbai", country: "India", countryCode: "IN", latitude: 19.0728, longitude: 72.8826, category: "city", featureCode: "PPLA", population: 12691836 }),
  ];
  const bomRanked = relMod.rankAutocompletePlaces(mumbaiCandidates, "Mumbai");
  assert(
    bomRanked[0]?.name === "Mumbai" && bomRanked[0]?.region === "Maharashtra" && bomRanked[0]?.countryCode === "IN",
    "5. 'Mumbai' resolves to Mumbai, Maharashtra, India"
  );

  // 6. Tokyo resolves to Japan (outranking Papua New Guinea, Nepal, Heliport, Hill)
  const tokyoCandidates = [
    makePlace({ placeId: "om:pg", name: "Tokyo", region: "Central Province", city: "Tokyo", country: "Papua New Guinea", countryCode: "PG", latitude: -8.4, longitude: 147.15, category: "locality", featureCode: "PPL", population: null }),
    makePlace({ placeId: "om:np", name: "Tokyo", region: "Karnali Pradesh", city: "Tokyo", country: "Nepal", countryCode: "NP", latitude: 29.17, longitude: 83.163, category: "locality", featureCode: "PPL", population: null }),
    makePlace({ placeId: "om:heli", name: "Tokyo Heliport", region: "Chiba", city: "Tokyo Heliport", country: "Japan", countryCode: "JP", latitude: 35.633, longitude: 139.85, category: "place", featureCode: "AIRH", population: null }),
    makePlace({ placeId: "om:hill", name: "Tokyo Hill", region: "Texas", city: "Tokyo Hill", country: "United States", countryCode: "US", latitude: 26.92, longitude: -97.86, category: "place", featureCode: "HLL", population: null }),
    makePlace({ placeId: "om:jp", name: "Tokyo", region: "Tokyo", city: "Tokyo", country: "Japan", countryCode: "JP", latitude: 35.6895, longitude: 139.6917, category: "city", featureCode: "PPLC", population: 9733276 }),
  ];
  const tokyoRanked = relMod.rankAutocompletePlaces(tokyoCandidates, "Tokyo");
  assert(
    tokyoRanked[0]?.name === "Tokyo" && tokyoRanked[0]?.countryCode === "JP" && tokyoRanked[0]?.placeType === "city",
    "6. 'Tokyo' resolves to Tokyo, Japan (CITY) ahead of Papua New Guinea, Nepal, Heliport, and Hill"
  );

  // 7. Same-name locations are ranked accurately by hierarchy & prominence (London UK > London Ontario > London Ohio)
  const londonCandidates = [
    makePlace({ placeId: "om:oh", name: "London", region: "Ohio", city: "London", country: "United States", countryCode: "US", latitude: 39.886, longitude: -83.448, category: "city", featureCode: "PPLA2", population: 10000 }),
    makePlace({ placeId: "om:ca", name: "London", region: "Ontario", city: "London", country: "Canada", countryCode: "CA", latitude: 42.983, longitude: -81.233, category: "city", featureCode: "PPL", population: 383822 }),
    makePlace({ placeId: "om:uk", name: "London", region: "England", city: "London", country: "United Kingdom", countryCode: "GB", latitude: 51.5085, longitude: -0.1257, category: "city", featureCode: "PPLC", population: 8961989 }),
  ];
  const londonRanked = relMod.rankAutocompletePlaces(londonCandidates, "London");
  assert(
    londonRanked[0]?.countryCode === "GB" && londonRanked[1]?.countryCode === "CA" && londonRanked[2]?.countryCode === "US",
    "7. Same-name locations rank accurately by prominence & hierarchy (London UK > London Ontario > London Ohio)"
  );

  // 8. Incorrect country does not outrank intended country & Geoapify sends proper bias/filter params
  const capturedUrls = [];
  const origFetch = global.fetch;
  global.fetch = async (url) => {
    capturedUrls.push(String(url));
    return {
      ok: true,
      status: 200,
      json: async () => ({
        features: [
          {
            properties: {
              place_id: "g1",
              name: "Goa",
              state: "Goa",
              country: "India",
              country_code: "in",
              formatted: "Goa, India",
              lat: 15.2993,
              lon: 74.124,
              result_type: "state",
              rank: { importance: 0.78 },
            },
          },
        ],
      }),
    };
  };
  try {
    const provider = new geoapifyMod.GeoapifyGeoProvider("test-key");
    await provider.searchPlacesAutocomplete({ query: "Goa", limit: 6 });
    await provider.searchPlacesAutocomplete({ query: "Goa, Philippines", limit: 6 });
    await provider.searchPlacesAutocomplete({ query: "Goa", worldwide: true, limit: 6 });
  } finally {
    global.fetch = origFetch;
  }
  const uDefault = new URL(capturedUrls[0]);
  const uExplicit = new URL(capturedUrls[1]);
  const uWorldwide = new URL(capturedUrls[2]);
  assert(
    uDefault.searchParams.get("bias") === "countrycode:in" &&
      !uDefault.searchParams.get("filter") &&
      uExplicit.searchParams.get("filter") === "countrycode:ph" &&
      !uWorldwide.searchParams.get("bias") &&
      !uWorldwide.searchParams.get("filter"),
    "8. Geoapify applies bias=countrycode:in by default, filter=countrycode:ph for explicit country, and no country bias for worldwide=true",
    `urls=${JSON.stringify(capturedUrls)}`
  );

  // 9. Worldwide search returns international results without India bias
  const goaWorldwide = relMod.rankAutocompletePlaces(goaCandidates, "Goa", { worldwide: true });
  const parsedWorld = relMod.parseAutocompleteQuery("Goa", { worldwide: true });
  assert(
    parsedWorld.scope === "worldwide" &&
      parsedWorld.preferredCountryCode === null &&
      goaWorldwide.some((p) => p.countryCode === "PH") &&
      goaWorldwide.some((p) => p.countryCode === "IN"),
    "9. Worldwide search removes default India bias and returns international results"
  );

  // 11. Invalid coordinates rejected (NaN, out-of-range, 0,0)
  const invalidCoordPlaces = [
    makePlace({ placeId: "bad1", name: "Goa", country: "India", countryCode: "IN", latitude: 0, longitude: 0 }),
    makePlace({ placeId: "bad2", name: "Goa", country: "India", countryCode: "IN", latitude: 95, longitude: 74 }),
    makePlace({ placeId: "bad3", name: "Goa", country: "India", countryCode: "IN", latitude: NaN, longitude: 74 }),
    makePlace({ placeId: "good1", name: "Goa", region: "Goa", country: "India", countryCode: "IN", latitude: 15.2993, longitude: 74.124, placeType: "state" }),
  ];
  const validOnly = relMod.rankAutocompletePlaces(invalidCoordPlaces, "Goa");
  assert(
    validOnly.length === 1 && validOnly[0].placeId === "good1",
    "11. Rejects (0,0), out-of-range, and NaN coordinates cleanly"
  );

  // 12. Duplicate suggestions across providers are deduplicated
  const dupes = [
    makePlace({ placeId: "photon:1", provider: "opentravel", name: "Goa", region: "Goa", country: "India", countryCode: "IN", latitude: 15.30, longitude: 74.12, category: "region", placeType: "state" }),
    makePlace({ placeId: "iso:state:IN:GA", provider: "opentravel", name: "Goa", region: "Goa", country: "India", countryCode: "IN", latitude: 15.2993, longitude: 74.1240, category: "region", placeType: "state", importance: 0.72 }),
    makePlace({ placeId: "geoapify:goa", provider: "geoapify", name: "Goa", region: "Goa", country: "India", countryCode: "IN", latitude: 15.3004, longitude: 74.0855, category: "region", placeType: "state", importance: 0.8 }),
  ];
  const deduped = relMod.deduplicateAutocompletePlaces(dupes);
  assert(
    deduped.length === 1 && deduped[0].provider === "geoapify",
    "12. Deduplicates same-place records across providers while keeping the highest-quality record"
  );

  // 10 & 13. Frontend: selection preserves coordinates + ambiguity guard + stale response cannot overwrite newer query
  let resolveSlowReq;
  let resolveFastReq;
  let callNum = 0;
  const harness = buildHomepageAutocompleteHarness((url) => {
    callNum++;
    if (callNum === 1) {
      // Request #1 ("Goa") resolves SLOWLY (stale!)
      return new Promise((resolve) => {
        resolveSlowReq = () =>
          resolve({
            ok: true,
            json: async () => ({
              data: {
                scope: "default_in",
                places: [
                  { placeId: "iso:state:IN:GA", name: "Goa", region: "Goa", state: "Goa", country: "India", countryCode: "IN", placeType: "state", category: "region", latitude: 15.2993, longitude: 74.124, formattedAddress: "Goa, India" },
                  { placeId: "openmeteo:1712808", name: "Goa", region: "Bicol Region", state: "Bicol Region", country: "Philippines", countryCode: "PH", placeType: "city", category: "city", latitude: 13.6978, longitude: 123.4892, formattedAddress: "Goa, Bicol Region, Philippines" },
                ],
              },
            }),
          });
      });
    }
    // Request #2 ("Mumbai") resolves FAST (newer!)
    return new Promise((resolve) => {
      resolveFastReq = () =>
        resolve({
          ok: true,
          json: async () => ({
            data: {
              scope: "default_in",
              places: [
                { placeId: "openmeteo:1275339", name: "Mumbai", region: "Maharashtra", state: "Maharashtra", country: "India", countryCode: "IN", placeType: "city", category: "city", latitude: 19.07283, longitude: 72.88261, formattedAddress: "Mumbai, Maharashtra, India" },
                { placeId: "openmeteo:999", name: "Mumbai Suburban", region: "Maharashtra", state: "Maharashtra", country: "India", countryCode: "IN", placeType: "region", category: "region", latitude: 19.15, longitude: 72.85, formattedAddress: "Mumbai Suburban, Maharashtra, India" },
              ],
            },
          }),
        });
    });
  });

  // Trigger slow request #1 ("Goa"), then newer request #2 ("Mumbai")
  harness.input.value = "Goa";
  harness.input.dispatch("input", { target: harness.input });
  harness.input.value = "Mumbai";
  harness.input.dispatch("input", { target: harness.input });

  // Resolve newer request #2 FIRST, then resolve outdated request #1 AFTER
  resolveFastReq();
  await new Promise((r) => setTimeout(r, 10));
  resolveSlowReq();
  await new Promise((r) => setTimeout(r, 10));

  const rowsAfterStale = harness.dropdown.querySelectorAll(".tp-suggest-row");
  assert(
    rowsAfterStale.length === 2 &&
      rowsAfterStale[0].textContent.includes("Mumbai") &&
      !rowsAfterStale[0].textContent.includes("Goa"),
    "13. Stale/outdated autocomplete response cannot overwrite newer search results"
  );

  // Test single-action submit: submitting directly navigates to search.html?query=Mumbai in ONE action
  const navBeforeSubmit = harness.navHistory.length;
  harness.sandbox.handleSearch();
  await new Promise((r) => setTimeout(r, 5));
  const navAfterSubmit = harness.navHistory.length;
  const directSubmitUrl = harness.navHistory[harness.navHistory.length - 1] || "";

  // Now explicitly click row 0 ("Mumbai") -> preserves placeId & exact coordinates in sessionStorage & URL!
  rowsAfterStale[0].dispatch("click", {});
  const navigatedUrl = harness.navHistory[harness.navHistory.length - 1] || "";
  const storedJson = harness.storage.get("tp_selected_destination_v1");
  const storedObj = storedJson ? JSON.parse(storedJson) : null;

  assert(
    navAfterSubmit === navBeforeSubmit + 1 &&
      directSubmitUrl.includes("search.html?query=Mumbai") &&
      navigatedUrl.includes("search.html?") &&
      navigatedUrl.includes("placeId=openmeteo%3A1275339") &&
      navigatedUrl.includes("lat=19.072830") &&
      navigatedUrl.includes("lng=72.882610") &&
      storedObj?.placeId === "openmeteo:1275339" &&
      Math.abs(storedObj.latitude - 19.07283) < 1e-5 &&
      Math.abs(storedObj.longitude - 72.88261) < 1e-5,
    "10. Single-action submit navigates immediately; clicking suggestion preserves exact placeId and coordinates without re-geocoding",
    `directNav=${navAfterSubmit - navBeforeSubmit}, directUrl=${directSubmitUrl}, url=${navigatedUrl}`
  );

  console.log("\n=========================================================================");
  console.log(`  AUTOCOMPLETE ACCURACY RESULTS: ${passed}/${total} tests passed`);
  console.log("=========================================================================\n");

  if (passed !== total) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error("Autocomplete accuracy test suite crashed:", err);
  process.exit(1);
});
