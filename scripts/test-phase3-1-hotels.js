/**
 * TripPlanner 2.0 - Phase 3.1 Automated Test Suite
 * Path: scripts/test-phase3-1-hotels.js
 *
 * Covers all Phase 3.1 verification targets:
 *  1. Hotel category filtering & genuine accommodation verification
 *  2. Destination search vs hotel-name search & accurate Haversine distance
 *  3. Wrong image rejection (reproducing exact "La Classic" Karnataka vs Málaga, Spain bug)
 *  4. Missing image placeholder rendering
 *  5. Official website extraction (website, contact:website, url, contact:url, directBookingUrl)
 *  6. Missing website behavior (no fake button, honest OSM note)
 *  7. Safe external links (target="_blank", rel="noopener noreferrer", unsafe/search/wiki blocked)
 *  8. Planner URL generation (hotelName, lat, lng, address, category, website, osmId, dest)
 *  9. Planner handling of selected hotel (unauthenticated, no-trip, active-trip explicit add, zero silent writes)
 * 10. Correct hotel marker coordinates (exact hotel lat/lng, never destination center)
 * 11. Map center & street-level zoom (17), selected marker highlight & separate Fit All Pins
 * 12. Grid / Split Map switching without fitBounds race condition or hardcoded Paris center
 * 13. Invalid coordinates rejection across backend & frontend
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

// -----------------------------------------------------------------------------
// Lightweight DOM + Leaflet Test Harness
// -----------------------------------------------------------------------------

function createMockElement(tagName = "div", id = "") {
  const el = {
    tagName: tagName.toUpperCase(),
    id,
    className: "",
    style: { cssText: "", display: "" },
    dataset: {},
    attributes: {},
    children: [],
    listeners: {},
    _textContent: "",
    _innerHTML: "",
    value: "",
    disabled: false,
    href: "",
    src: "",
    alt: "",
    target: "",
    rel: "",
    loading: "",
    referrerPolicy: "",
    focused: false,
    scrolled: false,
    classList: {
      _set: new Set(),
      add(c) {
        this._set.add(c);
        el.className = Array.from(this._set).join(" ");
      },
      remove(c) {
        this._set.delete(c);
        el.className = Array.from(this._set).join(" ");
      },
      toggle(c, force) {
        const shouldHave = force === undefined ? !this._set.has(c) : Boolean(force);
        if (shouldHave) this._set.add(c);
        else this._set.delete(c);
        el.className = Array.from(this._set).join(" ");
      },
      contains(c) {
        return this._set.has(c) || el.className.split(/\s+/).includes(c);
      },
    },
    set textContent(v) {
      this._textContent = String(v ?? "");
    },
    get textContent() {
      if (this.children.length === 0) return this._textContent;
      return [this._textContent, ...this.children.map((c) => c.textContent)].filter(Boolean).join(" ");
    },
    set innerHTML(v) {
      this._innerHTML = String(v ?? "");
      if (v === "") {
        this.children = [];
        this._textContent = "";
      }
    },
    get innerHTML() {
      return this._innerHTML;
    },
    appendChild(child) {
      this.children.push(child);
      return child;
    },
    setAttribute(k, v) {
      this.attributes[k] = String(v);
    },
    getAttribute(k) {
      return this.attributes[k] ?? null;
    },
    addEventListener(type, fn) {
      this.listeners[type] = this.listeners[type] || [];
      this.listeners[type].push(fn);
    },
    click() {
      (this.listeners.click || []).forEach((fn) => fn({ preventDefault() {} }));
    },
    focus() {
      this.focused = true;
    },
    scrollIntoView() {
      this.scrolled = true;
    },
    querySelectorAll(selector) {
      const results = [];
      const visit = (node) => {
        for (const ch of node.children || []) {
          if (matchesSimpleSelector(ch, selector)) results.push(ch);
          visit(ch);
        }
      };
      visit(this);
      return results;
    },
    querySelector(selector) {
      return this.querySelectorAll(selector)[0] || null;
    },
    contains(target) {
      if (target === this) return true;
      return this.children.some((c) => c.contains && c.contains(target));
    },
  };
  return el;
}

function matchesSimpleSelector(el, selector) {
  if (selector.startsWith("#")) return el.id === selector.slice(1);
  if (selector.startsWith(".")) {
    const cls = selector.slice(1);
    return el.className.split(/\s+/).includes(cls) || el.classList.contains(cls);
  }
  return el.tagName === selector.toUpperCase();
}

function createMockLeaflet() {
  const state = {
    initCenter: null,
    initZoom: null,
    setViewCalls: [],
    fitBoundsCalls: [],
    invalidateSizeCalls: 0,
    markers: [],
    popupsOpened: [],
  };

  const mockMap = {
    setView(latLng, zoom, opts) {
      if (!state.initCenter) {
        state.initCenter = latLng;
        state.initZoom = zoom;
      }
      state.setViewCalls.push({ latLng, zoom, opts });
      return mockMap;
    },
    fitBounds(bounds, opts) {
      state.fitBoundsCalls.push({ bounds, opts });
      return mockMap;
    },
    invalidateSize() {
      state.invalidateSizeCalls++;
    },
    removeLayer(layer) {
      const idx = state.markers.indexOf(layer);
      if (idx !== -1) state.markers.splice(idx, 1);
    },
  };

  const L = {
    _state: state,
    map() {
      return mockMap;
    },
    tileLayer() {
      return { addTo() { return this; } };
    },
    divIcon(opts) {
      return { type: "divIcon", ...opts };
    },
    latLngBounds(points) {
      return {
        _points: points,
        isValid() {
          return Array.isArray(points) && points.length > 0;
        },
      };
    },
    marker(latLng, opts = {}) {
      const m = {
        latLng,
        icon: opts.icon,
        zIndexOffset: opts.zIndexOffset || 0,
        popupNode: null,
        popupOpen: false,
        addTo() {
          state.markers.push(m);
          return m;
        },
        bindPopup(node) {
          m.popupNode = node;
          return m;
        },
        openPopup() {
          m.popupOpen = true;
          state.popupsOpened.push({ latLng: m.latLng, popupNode: m.popupNode });
          return m;
        },
        setIcon(newIcon) {
          m.icon = newIcon;
        },
        setZIndexOffset(offset) {
          m.zIndexOffset = offset;
        },
        on() {
          return m;
        },
        getLatLng() {
          return { lat: m.latLng[0], lng: m.latLng[1] };
        },
      };
      return m;
    },
  };

  return L;
}

function buildRecommendationsSandbox(initialCenter) {
  const elements = {};
  [
    "hotel-discovery-layout",
    "btn-hotel-view-grid",
    "btn-hotel-view-split",
    "hotel-leaflet-map",
    "hotel-results-viewport",
    "hotel-results-summary",
    "hotel-search-input",
    "hotel-category-filter",
    "hotel-radius-filter",
    "hotel-location-banner",
    "hotel-autocomplete-dropdown",
  ].forEach((id) => {
    elements[id] = createMockElement("div", id);
  });

  const mockL = createMockLeaflet();
  const documentMock = {
    getElementById: (id) => elements[id] || null,
    createElement: (tag) => createMockElement(tag),
    querySelectorAll: () => [],
    querySelector: () => null,
    addEventListener: () => {},
  };

  const windowMock = {
    location: { search: "", href: "" },
    addEventListener: () => {},
    TripUI: {
      isValidCoordinate(lat, lng) {
        const a = Number(lat);
        const b = Number(lng);
        return Number.isFinite(a) && Number.isFinite(b) && a >= -90 && a <= 90 && b >= -180 && b <= 180 && !(a === 0 && b === 0);
      },
      toLeafletLatLng(lat, lng) {
        return this.isValidCoordinate(lat, lng) ? [Number(lat), Number(lng)] : null;
      },
      debounce: (fn) => fn,
      showToast: () => {},
      showBanner: () => {},
      clearBanner: () => {},
      syncNavbarSession: async () => null,
    },
  };

  const sandbox = {
    window: windowMock,
    document: documentMock,
    L: mockL,
    URL,
    URLSearchParams,
    console,
    setTimeout: (fn) => {
      fn();
      return 1;
    },
    clearTimeout: () => {},
    requestAnimationFrame: (fn) => fn(),
  };

  const code = fs.readFileSync(path.join(PUBLIC_DIR, "js/recommendations.js"), "utf8");
  const context = vm.createContext(sandbox);
  vm.runInContext(code, context, { filename: "public/js/recommendations.js" });

  const setHotelsState = (hotels, center) => {
    sandbox.__testHotels = hotels;
    sandbox.__testCenter = center;
    vm.runInContext(
      "currentDiscoveredHotels = __testHotels; currentSearchCenter = __testCenter;",
      context
    );
  };

  if (initialCenter) {
    setHotelsState([], initialCenter);
  }

  return { sandbox, elements, mockL, setHotelsState };
}

function buildPlannerSandbox(searchString, options = {}) {
  const elements = {};
  [
    "planner-feedback-banner",
    "planner-auth-banner",
    "planner-auth-login-link",
    "selected-hotel-panel",
    "active-trip-workspace",
    "canvas-placeholder",
    "itinerary-days-container",
    "saved-trips-select",
    "trip-name-input",
    "dest-input",
    "country-input",
    "days-input",
    "travellers-input",
    "start-date-input",
    "end-date-input",
    "budget-input",
    "type-input",
    "estimated-budget-input",
    "currency-input",
    "status-input",
    "trip-form-heading",
    "btn-save-trip",
    "btn-delete-trip",
    "activity-editor-panel",
    "activity-editor-heading",
    "act-parent-day-id",
    "edit-activity-id",
    "act-name-input",
    "act-category-input",
    "act-start-input",
    "act-end-input",
    "act-location-input",
    "act-cost-input",
    "act-desc-input",
    "act-lat-input",
    "act-lng-input",
    "act-geo-lookup",
    "day-editor-panel",
    "multi-dest-stops-list",
    "trip-route-stops-card",
    "active-trip-header",
  ].forEach((id) => {
    elements[id] = createMockElement("div", id);
  });

  const apiCalls = [];
  const banners = [];
  const mockApiFetch = async (url, opts = {}) => {
    apiCalls.push({ url, method: opts.method || "GET", body: opts.body ? JSON.parse(opts.body) : null });
    if (options.apiHandler) {
      return options.apiHandler(url, opts);
    }
    return { data: {} };
  };

  const documentMock = {
    getElementById: (id) => elements[id] || null,
    createElement: (tag) => createMockElement(tag),
    querySelectorAll: () => [],
    addEventListener: () => {},
  };

  const windowMock = {
    location: { search: searchString, href: `http://localhost:3000/planner.html${searchString}` },
    addEventListener: () => {},
    TripUI: {
      syncNavbarSession: async () => options.user || null,
      getTripBasket: () => [],
      isValidCoordinate(lat, lng) {
        const a = Number(lat);
        const b = Number(lng);
        return Number.isFinite(a) && Number.isFinite(b) && a >= -90 && a <= 90 && b >= -180 && b <= 180 && !(a === 0 && b === 0);
      },
      encodeGeoNotes(text, lat, lng) {
        const base = text || "";
        return lat !== null && lat !== undefined && lng !== null && lng !== undefined
          ? `${base} [geo:${Number(lat).toFixed(6)},${Number(lng).toFixed(6)}]`.trim()
          : base || null;
      },
      parseGeoNotes(desc) {
        return { cleanText: desc || "", latitude: null, longitude: null };
      },
      toDateInputValue: () => "",
      formatDate: (d) => String(d || ""),
      formatCurrency: (v, c) => `${c || "USD"} ${v}`,
      apiFetch: mockApiFetch,
      showBanner(id, msg, type) {
        banners.push({ id, msg, type });
      },
      clearBanner: () => {},
      showToast: () => {},
    },
  };

  const sandbox = {
    window: windowMock,
    document: documentMock,
    URL,
    URLSearchParams,
    console,
    setTimeout: (fn) => {
      fn();
      return 1;
    },
    clearTimeout: () => {},
  };

  const code = fs.readFileSync(path.join(PUBLIC_DIR, "js/planner.js"), "utf8");
  vm.runInNewContext(code, sandbox, { filename: "public/js/planner.js" });

  return { sandbox, elements, apiCalls, banners };
}

// -----------------------------------------------------------------------------
// Main Test Runner
// -----------------------------------------------------------------------------

async function runTests() {
  console.log("\n=========================================================================");
  console.log("   TRIPPLANNER 2.0 - PHASE 3.1 HOTEL DISCOVERY, IMAGES & PLANNER SUITE  ");
  console.log("=========================================================================\n");

  const cache = new Map();
  const websiteMod = loadTsModule("src/lib/hotels/websiteValidation.ts", cache);
  const overpassMod = loadTsModule("src/lib/hotels/overpassProvider.ts", cache);
  const imageValMod = loadTsModule("src/lib/hotels/imageValidation.ts", cache);
  const hotelsIndexMod = loadTsModule("src/lib/hotels/index.ts", cache);

  // ---------------------------------------------------------------------------
  // 1. Hotel Category Filtering & Genuine Accommodation Verification
  // ---------------------------------------------------------------------------
  console.log("── 1 & 2. Discovery Accuracy, Category Filtering & Search Mode Tests ──");

  const attibeleCenter = { latitude: 12.7804, longitude: 77.7706 };
  const rawElements = [
    {
      type: "way",
      id: 101,
      center: { lat: 12.7921, lon: 77.7642 },
      tags: {
        name: "La Classic",
        tourism: "hotel",
        "addr:street": "Hosur Road",
        "addr:city": "Attibele",
        "addr:state": "Karnataka",
        "addr:country": "India",
        website: "https://laclassic.in",
      },
    },
    {
      type: "node",
      id: 102,
      lat: 12.785,
      lon: 77.772,
      tags: {
        name: "Happys Hotel",
        tourism: "hotel",
        "contact:website": "https://happyshotel.example.in",
      },
    },
    {
      type: "way",
      id: 103,
      center: { lat: 12.775, lon: 77.768 },
      tags: {
        name: "Ramee Guestline Hotel",
        tourism: "hotel",
        url: "https://www.rameehotels.com/ramee-guestline-attibele",
        "website:booking": "https://reservations.rameehotels.com/attibele",
      },
    },
    {
      type: "node",
      id: 104,
      lat: 12.781,
      lon: 77.771,
      tags: {
        name: "Attibele Backpackers Hostel",
        tourism: "hostel",
      },
    },
    {
      // Non-accommodation restaurant — MUST be excluded!
      type: "node",
      id: 105,
      lat: 12.7805,
      lon: 77.7707,
      tags: {
        name: "Nandana Palace",
        amenity: "restaurant",
      },
    },
    {
      // Unrelated shop — MUST be excluded!
      type: "node",
      id: 106,
      lat: 12.7808,
      lon: 77.7709,
      tags: {
        name: "Grand Hotel Furniture Mart",
        shop: "furniture",
      },
    },
    {
      // Invalid coordinates — MUST be excluded!
      type: "node",
      id: 107,
      lat: 0,
      lon: 0,
      tags: {
        name: "Null Island Hotel",
        tourism: "hotel",
      },
    },
    {
      // Out of range coordinates — MUST be excluded!
      type: "node",
      id: 108,
      lat: 95.12,
      lon: 77.77,
      tags: {
        name: "Out Of Bounds Inn",
        tourism: "hotel",
      },
    },
  ];

  const allAcc = overpassMod.parseOverpassElements(rawElements, attibeleCenter, "all");
  const hotelsOnly = overpassMod.parseOverpassElements(rawElements, attibeleCenter, "hotel");
  const hostelsOnly = overpassMod.parseOverpassElements(rawElements, attibeleCenter, "hostel");

  assert(
    allAcc.length === 4 &&
      hotelsOnly.length === 3 &&
      hostelsOnly.length === 1 &&
      !allAcc.some((h) => h.name === "Nandana Palace" || h.name === "Grand Hotel Furniture Mart") &&
      !allAcc.some((h) => h.name === "Null Island Hotel" || h.name === "Out Of Bounds Inn") &&
      allAcc.every((h) => typeof h.distanceKm === "number" && h.distanceKm > 0 && h.distanceKm < 5),
    "Filters strictly to valid OSM accommodation categories, rejects restaurants/shops/invalid coords, and computes real Haversine distances",
    `allAcc=${allAcc.length}, hotelsOnly=${hotelsOnly.length}, hostelsOnly=${hostelsOnly.length}`
  );

  // 2. Destination search vs hotel-name search
  const modeHotelName1 = hotelsIndexMod.detectHotelSearchMode("Nandana Palace, Hosur Road, Attibele, Karnataka, India");
  const modeHotelName2 = hotelsIndexMod.detectHotelSearchMode("Ramee Guestline Hotel");
  const modeDest1 = hotelsIndexMod.detectHotelSearchMode("Paris");
  const modeDest2 = hotelsIndexMod.detectHotelSearchMode("Attibele, Karnataka, India");

  const laClassicScore = hotelsIndexMod.scoreHotelNameMatch("La Classic", "La Classic");
  const rameeScore = hotelsIndexMod.scoreHotelNameMatch("Ramee Guestline Hotel", "Ramee Guestline");
  const nonMatchScore = hotelsIndexMod.scoreHotelNameMatch("Happys Hotel", "Nandana Palace, Hosur Road, Attibele");

  assert(
    modeHotelName1 === "hotel_name" &&
      modeHotelName2 === "hotel_name" &&
      modeDest1 === "destination" &&
      modeDest2 === "destination" &&
      laClassicScore >= 0.9 &&
      rameeScore >= 0.7 &&
      nonMatchScore === 0,
    "Distinguishes specific hotel-name queries from destination queries and accurately scores hotel name matches",
    `modes=[${modeHotelName1}, ${modeHotelName2}, ${modeDest1}, ${modeDest2}], scores=[${laClassicScore}, ${rameeScore}, ${nonMatchScore}]`
  );

  // ---------------------------------------------------------------------------
  // 3. Wrong Image Rejection — Reproducing Exact "La Classic" Málaga, Spain Bug
  // ---------------------------------------------------------------------------
  console.log("\n── 3. Strict Hotel Image Association & La Classic Regression Tests ──");

  const laClassicHotel = allAcc.find((h) => h.name === "La Classic");
  const attibeleContext = {
    placeName: "Attibele, Karnataka",
    countryName: "India",
  };

  // Exact reproduction: Wikimedia / Openverse returns matchQuality: "exact" for an event in Málaga, Spain!
  const malagaWrongPhoto = {
    id: "wiki-malaga-1",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/a/a1/La_Classic_Malaga_2019.jpg",
    thumbnailUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a1/La_Classic_Malaga_2019.jpg/400px-La_Classic_Malaga_2019.jpg",
    title: "La Classic", // Note: providers overwrite title with query.placeName!
    caption: "La Classic classic car festival event in Málaga, Spain",
    author: "Carlos Photo",
    license: "CC BY-SA 4.0",
    source: "Wikimedia Commons",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:La_Classic_Malaga_2019.jpg",
    matchQuality: "exact",
    relevanceScore: 95,
  };

  const malagaVerdict = imageValMod.verifyHotelImageAssociation(
    laClassicHotel,
    malagaWrongPhoto,
    attibeleContext
  );

  assert(
    malagaVerdict.accepted === false,
    "REGRESSION: Rejects unrelated Málaga, Spain event photo for 'La Classic' (Karnataka, India) even when provider marks matchQuality === 'exact'",
    `verdict=${JSON.stringify(malagaVerdict)}`
  );

  // Also test generic Spain photo without event words (conflicting foreign country alone must reject!)
  const foreignCountryPhoto = {
    id: "wiki-malaga-2",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/b/b2/La_Classic_Building_Malaga_Spain.jpg",
    thumbnailUrl: "https://upload.wikimedia.org/wikipedia/commons/b/b2/La_Classic_Building_Malaga_Spain.jpg",
    title: "La Classic",
    caption: "Hotel facade in Málaga, Spain",
    author: "Test",
    license: "CC BY 4.0",
    source: "Wikimedia Commons",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:La_Classic_Building_Malaga_Spain.jpg",
    matchQuality: "exact",
    relevanceScore: 90,
  };
  const foreignVerdict = imageValMod.verifyHotelImageAssociation(
    laClassicHotel,
    foreignCountryPhoto,
    attibeleContext
  );

  // Also test unrelated portrait/person photo in Karnataka
  const portraitPhoto = {
    id: "wiki-portrait-1",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/c/c3/La_Classic_Portrait_Karnataka.jpg",
    thumbnailUrl: "https://upload.wikimedia.org/wikipedia/commons/c/c3/La_Classic_Portrait_Karnataka.jpg",
    title: "La Classic",
    caption: "Portrait of founder at wedding ceremony in Karnataka, India",
    author: "Test",
    license: "CC BY 4.0",
    source: "Wikimedia Commons",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:La_Classic_Portrait_Karnataka.jpg",
    matchQuality: "exact",
    relevanceScore: 88,
  };
  const portraitVerdict = imageValMod.verifyHotelImageAssociation(
    laClassicHotel,
    portraitPhoto,
    attibeleContext
  );

  // Test genuine verified hotel image (matching distinctive name + geographic location + lodging context)
  const genuineHotelPhoto = {
    id: "wiki-genuine-1",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/d/d4/La_Classic_Hotel_Attibele_Karnataka.jpg",
    thumbnailUrl: "https://upload.wikimedia.org/wikipedia/commons/d/d4/La_Classic_Hotel_Attibele_Karnataka.jpg",
    title: "La Classic",
    caption: "Exterior facade of La Classic Hotel on Hosur Road, Attibele, Karnataka, India",
    author: "Local Photographer",
    license: "CC BY-SA 4.0",
    source: "Wikimedia Commons",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:La_Classic_Hotel_Attibele_Karnataka.jpg",
    matchQuality: "exact",
    relevanceScore: 92,
  };
  const genuineVerdict = imageValMod.verifyHotelImageAssociation(
    laClassicHotel,
    genuineHotelPhoto,
    attibeleContext
  );

  // Test non-hotel city skyline with no hotel name in metadata -> MUST reject!
  const skylinePhoto = {
    id: "wiki-skyline-1",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/e/e5/Bangalore_Skyline_Karnataka.jpg",
    thumbnailUrl: "https://upload.wikimedia.org/wikipedia/commons/e/e5/Bangalore_Skyline_Karnataka.jpg",
    title: "La Classic",
    caption: "Panoramic skyline of Bengaluru, Karnataka, India",
    author: "Skyline",
    license: "CC BY 4.0",
    source: "Wikimedia Commons",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Bangalore_Skyline_Karnataka.jpg",
    matchQuality: "related",
    relevanceScore: 80,
  };
  const skylineVerdict = imageValMod.verifyHotelImageAssociation(
    laClassicHotel,
    skylinePhoto,
    attibeleContext
  );

  assert(
    foreignVerdict.accepted === false &&
      portraitVerdict.accepted === false &&
      skylineVerdict.accepted === false &&
      genuineVerdict.accepted === true,
    "Rejects foreign-location, portrait/event, and generic skyline photos while accepting genuinely verified hotel photography",
    `foreign=${foreignVerdict.accepted} (${foreignVerdict.reason}), portrait=${portraitVerdict.accepted}, skyline=${skylineVerdict.accepted}, genuine=${genuineVerdict.accepted} (${genuineVerdict.reason})`
  );

  // ---------------------------------------------------------------------------
  // 5, 6, 7. Official Website Extraction, Direct Booking & Safety Validation
  // ---------------------------------------------------------------------------
  console.log("\n── 5, 6 & 7. Official Website Extraction & Safe Link Tests ──");

  const rameeHotel = allAcc.find((h) => h.osmId === 103);
  const happysHotel = allAcc.find((h) => h.osmId === 102);
  const hostelNoSite = allAcc.find((h) => h.osmId === 104);

  const blockedUrls = [
    "javascript:alert(1)",
    "data:text/html,<h1>x</h1>",
    "https://www.google.com/search?q=La+Classic",
    "https://en.wikipedia.org/wiki/Hotel",
    "https://www.wikidata.org/wiki/Q12345",
    "https://www.openstreetmap.org/way/101",
    "http://localhost:3000/hotel",
  ];
  const allBlocked = blockedUrls.every((u) => websiteMod.validateOfficialWebsiteUrl(u) === null);

  assert(
    laClassicHotel.website === "https://laclassic.in/" &&
      happysHotel.website === "https://happyshotel.example.in/" &&
      rameeHotel.website === "https://www.rameehotels.com/ramee-guestline-attibele" &&
      rameeHotel.directBookingUrl === "https://reservations.rameehotels.com/attibele" &&
      hostelNoSite.website === null &&
      hostelNoSite.directBookingUrl === null &&
      allBlocked,
    "Extracts website, contact:website, url, and distinct directBookingUrl while blocking unsafe, search-engine, Wikipedia, and OSM URLs"
  );

  // ---------------------------------------------------------------------------
  // 4, 6, 7, 8, 10, 11, 12. Frontend Hotel Cards, Links, Planner URL & Map Tests
  // ---------------------------------------------------------------------------
  console.log("\n── 4, 8, 10, 11 & 12. Frontend Rendering, Planner URL & Leaflet Map Tests ──");

  const testSearchCenter = {
    placeName: "Attibele, Karnataka",
    country: "India",
    latitude: 12.7804,
    longitude: 77.7706,
  };
  const { sandbox: recSandbox, elements: recEls, mockL, setHotelsState } =
    buildRecommendationsSandbox(testSearchCenter);

  const uiHotels = [
    {
      ...laClassicHotel,
      imageUrl: genuineHotelPhoto.thumbnailUrl,
      imageAttribution: "Local Photographer · CC BY-SA 4.0 · Wikimedia Commons",
      imageSourceUrl: genuineHotelPhoto.sourceUrl,
    },
    {
      ...rameeHotel,
      imageUrl: null, // Missing verified image -> MUST show placeholder
      imageAttribution: null,
      imageSourceUrl: null,
    },
    {
      ...hostelNoSite,
      imageUrl: null,
      imageAttribution: null,
      imageSourceUrl: null,
    },
  ];

  setHotelsState(uiHotels, testSearchCenter);
  recSandbox.renderHotelCards(
    recEls["hotel-results-viewport"],
    uiHotels,
    "Attibele, Karnataka",
    testSearchCenter
  );

  const cards = recEls["hotel-results-viewport"].children;
  const laClassicCard = cards[0];
  const rameeCard = cards[1];
  const hostelCard = cards[2];

  // Check placeholder rendering on missing image & real image on verified hotel
  const laClassicImg = laClassicCard.querySelector("img");
  const rameeImg = rameeCard.querySelector("img");
  const rameePlaceholder = rameeCard.querySelector(".hotel-img-placeholder");

  assert(
    Boolean(laClassicImg) &&
      laClassicImg.src === genuineHotelPhoto.thumbnailUrl &&
      !rameeImg &&
      Boolean(rameePlaceholder) &&
      rameePlaceholder.textContent.toLowerCase().includes("no verified"),
    "Renders verified hotel photo when present and clean accommodation placeholder when no trustworthy image exists"
  );

  // Check primary location badge does NOT display raw lat/lng like an IP address
  const laClassicLocBadge = laClassicCard.querySelector(".tp-badge-active");
  const laClassicSecondary = laClassicCard.querySelector(".hotel-secondary-meta");
  assert(
    Boolean(laClassicLocBadge) &&
      laClassicLocBadge.textContent.includes("Attibele") &&
      !/\d+\.\d{3,}\s*,\s*\d+\.\d{3,}/.test(laClassicLocBadge.textContent) &&
      Boolean(laClassicSecondary) &&
      laClassicSecondary.textContent.includes("Lat 12.7921"),
    "Keeps primary location badge human-readable and moves coordinates to subtle secondary metadata"
  );

  // Check official website links, direct booking distinction, safe rel/target, and missing-website behavior
  const rameeSiteLink = rameeCard.querySelector(".btn-official-site");
  const rameeDirectLink = rameeCard.querySelector(".btn-direct-booking");
  const hostelSiteLink = hostelCard.querySelector(".btn-official-site");
  const hostelSecondary = hostelCard.querySelector(".hotel-secondary-meta");

  assert(
    Boolean(rameeSiteLink) &&
      rameeSiteLink.textContent.includes("Visit Official Website") &&
      !rameeSiteLink.textContent.toLowerCase().includes("book now") &&
      rameeSiteLink.target === "_blank" &&
      rameeSiteLink.rel === "noopener noreferrer" &&
      Boolean(rameeDirectLink) &&
      rameeDirectLink.href === "https://reservations.rameehotels.com/attibele" &&
      rameeDirectLink.target === "_blank" &&
      rameeDirectLink.rel === "noopener noreferrer" &&
      !hostelSiteLink &&
      hostelSecondary.textContent.includes("Official website not listed on OpenStreetMap"),
    "Renders safe 'Visit Official Website' & separate 'Direct Booking' links, hides button when missing, and never labels homepage 'Book Now'"
  );

  // 8. Planner URL generation
  const planUrl = recSandbox.buildPlannerHotelUrl(laClassicHotel, testSearchCenter);
  const parsedPlanUrl = new URL(`https://example.local/${planUrl}`);
  assert(
    parsedPlanUrl.pathname === "/planner.html" &&
      parsedPlanUrl.searchParams.get("hotelName") === "La Classic" &&
      Number(parsedPlanUrl.searchParams.get("hotelLat")).toFixed(4) === "12.7921" &&
      Number(parsedPlanUrl.searchParams.get("hotelLng")).toFixed(4) === "77.7642" &&
      parsedPlanUrl.searchParams.get("hotelAddress").includes("Hosur Road") &&
      parsedPlanUrl.searchParams.get("hotelCategory") === "Hotel" &&
      parsedPlanUrl.searchParams.get("hotelWebsite") === "https://laclassic.in/" &&
      parsedPlanUrl.searchParams.get("hotelOsmId") === "osm:way:101" &&
      parsedPlanUrl.searchParams.get("dest").includes("Attibele"),
    "buildPlannerHotelUrl passes hotelName, lat, lng, address, category, verified website, osmId, and clean dest to planner.html",
    `url=${planUrl}`
  );

  // 10, 11, 12. Map coordinates, Grid -> Split switch, street-level zoom (17), selected highlight & Fit All Pins
  recSandbox.focusHotelOnMap(laClassicHotel);

  const lastViewCall = mockL._state.setViewCalls[mockL._state.setViewCalls.length - 1];
  const markerCoordsMatch = mockL._state.markers.every((m) =>
    uiHotels.some((h) => Math.abs(m.latLng[0] - h.latitude) < 1e-6 && Math.abs(m.latLng[1] - h.longitude) < 1e-6)
  );
  const selectedMarker = mockL._state.markers.find(
    (m) => Math.abs(m.latLng[0] - laClassicHotel.latitude) < 1e-6 && Math.abs(m.latLng[1] - laClassicHotel.longitude) < 1e-6
  );

  // Ensure initial map was NOT centered on Paris (48.8566, 2.3522) and fitBounds did NOT override focusHotelOnMap!
  const notParisInit =
    mockL._state.initCenter &&
    Math.abs(mockL._state.initCenter[0] - 48.8566) > 1 &&
    Math.abs(mockL._state.initCenter[1] - 2.3522) > 1;

  assert(
    recEls["hotel-discovery-layout"].classList.contains("split-map-mode") &&
      mockL._state.invalidateSizeCalls >= 1 &&
      notParisInit &&
      mockL._state.markers.length === 3 &&
      markerCoordsMatch &&
      mockL._state.fitBoundsCalls.length === 0 &&
      lastViewCall &&
      Math.abs(lastViewCall.latLng[0] - 12.7921) < 1e-6 &&
      Math.abs(lastViewCall.latLng[1] - 77.7642) < 1e-6 &&
      lastViewCall.zoom === 17 &&
      selectedMarker?.popupOpen === true &&
      selectedMarker?.zIndexOffset === 1000 &&
      selectedMarker?.icon?.html?.includes("tp-hotel-pin-selected"),
    "View on Map switches Grid -> Split without fitBounds race, uses exact hotel [lat, lng], zooms to street level 17, highlights marker, and opens popup"
  );

  // Now verify Fit All Pins works separately
  recSandbox.fitHotelMapBounds();
  assert(
    mockL._state.fitBoundsCalls.length === 1,
    "Fit All Pins operates independently of View on Map selection"
  );

  // ---------------------------------------------------------------------------
  // 9 & 13. Planner Selected Hotel Integration (Unauth, No-Trip, Active-Trip)
  // ---------------------------------------------------------------------------
  console.log("\n── 9 & 13. Planner Selected Hotel Handoff & Invalid Coord Safety Tests ──");

  const validQuery = `?${parsedPlanUrl.searchParams.toString()}`;

  // 9A. Signed-out user: shows selected hotel + Sign In prompt, makes ZERO write API calls
  const unauthPlanner = buildPlannerSandbox(validQuery, { user: null });
  await unauthPlanner.sandbox.initializePlannerWorkspace();
  const unauthPanel = unauthPlanner.elements["selected-hotel-panel"];
  const unauthLinks = unauthPanel.querySelectorAll("a");
  const unauthSiteLink = unauthLinks.find((a) => a.textContent.includes("Visit Official Website"));
  const unauthSignInBtn = unauthLinks.find((a) => a.textContent.includes("Sign In"));

  assert(
    unauthPanel.style.display === "block" &&
      unauthPanel.textContent.includes("La Classic") &&
      unauthPanel.textContent.includes("Hotel") &&
      unauthPanel.textContent.includes("Hosur Road") &&
      Boolean(unauthSiteLink) &&
      unauthSiteLink.target === "_blank" &&
      unauthSiteLink.rel === "noopener noreferrer" &&
      Boolean(unauthSignInBtn) &&
      unauthSignInBtn.href.includes("hotelName%3DLa") &&
      unauthPlanner.apiCalls.length === 0,
    "Planner displays selected hotel & sign-in guidance when unauthenticated and makes ZERO silent DB writes"
  );

  // 9B. Signed-in user with NO saved trips: shows helpful create-trip guidance, makes ZERO POST writes
  const noTripsPlanner = buildPlannerSandbox(validQuery, {
    user: { id: "u1", email: "user@example.com" },
    apiHandler: async (url) => {
      if (url.startsWith("/api/trips")) return { data: { trips: [] } };
      return { data: {} };
    },
  });
  await noTripsPlanner.sandbox.initializePlannerWorkspace();
  const noTripsPanel = noTripsPlanner.elements["selected-hotel-panel"];
  const writeCallsNoTrips = noTripsPlanner.apiCalls.filter((c) => c.method !== "GET");

  assert(
    noTripsPanel.style.display === "block" &&
      noTripsPanel.textContent.includes("La Classic") &&
      noTripsPanel.textContent.toLowerCase().includes("create your trip") &&
      writeCallsNoTrips.length === 0,
    "Planner shows clear 'create trip first' guidance when signed-in user has no trips and creates nothing silently"
  );

  // 9C. Signed-in user WITH saved trip & days: allows explicit user click to add hotel as lodging activity
  const withTripPlanner = buildPlannerSandbox(validQuery, {
    user: { id: "u1", email: "user@example.com" },
    apiHandler: async (url, opts) => {
      if (url === "/api/trips?sortBy=createdAt&order=desc") {
        return { data: { trips: [{ id: "trip-1", tripName: "Karnataka Getaway", destination: "Attibele", country: "India" }] } };
      }
      if (url === "/api/trips/trip-1") {
        return { data: { trip: { id: "trip-1", tripName: "Karnataka Getaway", destination: "Attibele", country: "India", currency: "INR", numberOfDays: 2 } } };
      }
      if (url === "/api/trips/trip-1/days") {
        return {
          data: {
            days: [
              { id: "day-1", dayNumber: 1, title: "Arrival", activities: [] },
              { id: "day-2", dayNumber: 2, title: "Sightseeing", activities: [] },
            ],
          },
        };
      }
      if (url === "/api/days/day-1/activities" && opts.method === "POST") {
        return { data: { activity: { id: "act-1" } } };
      }
      if (url === "/api/days/day-1/activities") {
        return { data: { activities: [{ id: "act-1", activityName: "La Classic", category: "lodging" }] } };
      }
      return { data: {} };
    },
  });
  await withTripPlanner.sandbox.initializePlannerWorkspace();
  const writeCallsBeforeClick = withTripPlanner.apiCalls.filter((c) => c.method !== "GET");
  const withTripPanel = withTripPlanner.elements["selected-hotel-panel"];
  const daySelect = withTripPanel.querySelector("#selected-hotel-day-select");
  const addHotelBtn = withTripPanel.querySelector("#btn-add-selected-hotel");

  // Explicitly click "Add Hotel to Selected Day"
  if (daySelect) daySelect.value = "day-1";
  if (addHotelBtn) addHotelBtn.click();
  await new Promise((r) => setTimeout(r, 10));

  const postCall = withTripPlanner.apiCalls.find((c) => c.method === "POST" && c.url === "/api/days/day-1/activities");
  assert(
    writeCallsBeforeClick.length === 0 &&
      Boolean(daySelect) &&
      daySelect.children.length === 2 &&
      Boolean(postCall) &&
      postCall.body.activityName === "La Classic" &&
      postCall.body.category === "lodging" &&
      postCall.body.location.includes("Hosur Road") &&
      postCall.body.description.includes("[geo:12.792100,77.764200]"),
    "Planner does NOT write on page load, lets user pick a day, and persists hotel as a 'lodging' activity with geo coordinates on click"
  );

  // 13. Planner rejects unsafe website URL and invalid coordinates from query params
  const maliciousQuery =
    "?hotelName=Bad+Coord+Stay&hotelLat=999&hotelLng=NaN&hotelWebsite=javascript%3Aalert(1)&hotelCategory=Hotel";
  const safeCheckPlanner = buildPlannerSandbox(maliciousQuery, { user: null });
  const parsedMalicious = safeCheckPlanner.sandbox.parseSelectedHotelFromUrl(new URLSearchParams(maliciousQuery));
  assert(
    parsedMalicious &&
      parsedMalicious.name === "Bad Coord Stay" &&
      parsedMalicious.latitude === null &&
      parsedMalicious.longitude === null &&
      parsedMalicious.website === null,
    "Planner sanitizes query parameters: rejects javascript: website URLs and out-of-range/NaN coordinates"
  );

  // Summary
  console.log("\n=========================================================================");
  console.log(`  PHASE 3.1 RESULTS: ${passed}/${total} tests passed`);
  console.log("=========================================================================\n");

  if (passed !== total) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error("Phase 3.1 test suite crashed:", err);
  process.exit(1);
});
