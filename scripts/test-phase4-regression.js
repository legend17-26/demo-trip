/**
 * TripPlanner 2.0 — Phase 4 Comprehensive Automated Regression Suite
 * Path: scripts/test-phase4-regression.js
 *
 * Covers Phase 4 verification targets #1–#19 (with #20 and #21 executed via
 * the existing auth, trip, budget, hotel, and Gemini regression suites):
 *  1. Hotel results within 2 km
 *  2. Hotel results within 5 km
 *  3. Hotel results within 10 km
 *  4. Hotel outside-radius rejection (including prior +0.1/+0.25 slack edge cases)
 *  5. Invalid hotel coordinates ((0,0), NaN, out-of-range)
 *  6. Duplicate hotel removal (OSM ID & normalized coordinates/proximity)
 *  7. Missing hotel image fallback (neutral placeholder, never stock image)
 *  8. Invalid image URL handling (Openverse 403 /thumb/, camelCase Montage, insecure HTTP, NSFW)
 *  9. Gemini successful response (.text & candidates.parts + travelContext)
 * 10. Gemini API error handling (missing key, 429, timeout, empty/malformed)
 * 11. Duplicate chatbot submission prevention + Enter vs Shift+Enter multiline
 * 12. Conversation history & session expiration handling
 * 13. Mysuru search accuracy (reproducing Tirumala & commercial POI noise bug)
 * 14. Bengaluru search accuracy
 * 15. Goa search accuracy
 * 16. Paris search accuracy
 * 17. Coordinate validation
 * 18. Destination autocomplete cancellation (outdated responses ignored)
 * 19. Navigation query-parameter preservation
 */

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const Module = require("module");
const ts = require("typescript");

const ROOT = path.resolve(__dirname, "..");
const SRC = path.join(ROOT, "src");
const PUBLIC_DIR = path.join(ROOT, "public");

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

const tsCache = new Map();
function loadTs(relPath, mocks = {}) {
  const fullPath = path.resolve(SRC, relPath);
  const key = fullPath + "::" + Object.keys(mocks).sort().join(",");
  if (tsCache.has(key)) return tsCache.get(key);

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
  tsCache.set(key, mod.exports);

  const localRequire = (spec) => {
    if (mocks[spec]) return mocks[spec];
    if (spec.startsWith("@/")) {
      const targetRel = spec.slice(2);
      for (const cand of [`${targetRel}.ts`, path.join(targetRel, "index.ts")]) {
        const abs = path.join(SRC, cand);
        if (fs.existsSync(abs)) return loadTs(cand, mocks);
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

  const fn = new Function("require", "module", "exports", "__filename", "__dirname", outputText);
  fn(localRequire, mod, mod.exports, fullPath, path.dirname(fullPath));
  tsCache.set(key, mod.exports);
  return mod.exports;
}

// Helper to offset latitude north by exact km (1 deg lat ≈ 111.1949 km)
function offsetLatNorth(baseLat, km) {
  return baseLat + km / 111.1949;
}

function makeTestHotel({ id, osmId, name, lat, lng, category = "hotel", website = null, imageUrl = null }) {
  return {
    id: id || `osm:node:${osmId}`,
    osmType: "node",
    osmId,
    osmUrl: `https://www.openstreetmap.org/node/${osmId}`,
    name,
    category,
    categoryLabel: category === "hotel" ? "Hotel" : "Hostel",
    latitude: lat,
    longitude: lng,
    distanceKm: null,
    address: {
      houseNumber: null,
      street: null,
      suburb: null,
      city: "Bengaluru",
      state: "Karnataka",
      postalCode: null,
      country: "India",
      formatted: "Bengaluru, Karnataka, India",
    },
    phone: null,
    email: null,
    website,
    directBookingUrl: null,
    operator: null,
    brand: null,
    stars: null,
    rooms: null,
    wheelchair: null,
    internetAccess: null,
    checkIn: null,
    checkOut: null,
    wikidata: null,
    wikipedia: null,
    imageUrl,
    imageAttribution: null,
    imageLicense: null,
    imageSource: null,
    imageSourceUrl: null,
    imageFromOsmTag: false,
    source: "openstreetmap-overpass",
    attribution: "Data © OpenStreetMap contributors",
  };
}

async function run() {
  console.log("\n========================================================================");
  console.log("   TRIPPLANNER 2.0 — PHASE 4 REGRESSION TEST SUITE                      ");
  console.log("========================================================================\n");

  const coordsMod = loadTs("lib/geo/coordinates.ts");
  const overpassMod = loadTs("lib/hotels/overpassProvider.ts");
  const imageRelMod = loadTs("lib/images/relevance.ts");
  const hotelImgValMod = loadTs("lib/hotels/imageValidation.ts");
  const autoRelMod = loadTs("lib/geo/autocompleteRelevance.ts");

  // -------------------------------------------------------------------------
  // 1–6. Hotel Radius Accuracy, Coordinate Validation & Deduplication
  // -------------------------------------------------------------------------
  console.log("── Phase 4.1: Strict Hotel Radius Filtering & Deduplication ──");

  const center = { latitude: 12.9716, longitude: 77.5946 }; // Bengaluru MG Road
  const hotelPool = [
    makeTestHotel({ osmId: 1, name: "Close Grand Hotel", lat: offsetLatNorth(center.latitude, 0.8), lng: center.longitude }),
    makeTestHotel({ osmId: 2, name: "Edge Two KM Hotel", lat: offsetLatNorth(center.latitude, 1.98), lng: center.longitude }),
    // Previously leaked through +0.1 km / +0.25 km tolerance slack!
    makeTestHotel({ osmId: 3, name: "Slack Leak 2.04km Hotel", lat: offsetLatNorth(center.latitude, 2.04), lng: center.longitude }),
    makeTestHotel({ osmId: 4, name: "Slack Leak 2.18km Hotel", lat: offsetLatNorth(center.latitude, 2.18), lng: center.longitude }),
    makeTestHotel({ osmId: 5, name: "Mid 4.7km Hotel", lat: offsetLatNorth(center.latitude, 4.7), lng: center.longitude }),
    makeTestHotel({ osmId: 6, name: "Outside 5km (5.12km)", lat: offsetLatNorth(center.latitude, 5.12), lng: center.longitude }),
    makeTestHotel({ osmId: 7, name: "Outer 9.8km Hotel", lat: offsetLatNorth(center.latitude, 9.8), lng: center.longitude }),
    makeTestHotel({ osmId: 8, name: "Far 12.5km Hotel", lat: offsetLatNorth(center.latitude, 12.5), lng: center.longitude }),
    // Invalid coordinates
    makeTestHotel({ osmId: 9, name: "Null Island Hotel", lat: 0, lng: 0 }),
    makeTestHotel({ osmId: 10, name: "NaN Hotel", lat: Number.NaN, lng: 77.59 }),
    makeTestHotel({ osmId: 11, name: "Out of Bounds Hotel", lat: 94.5, lng: 77.59 }),
    // Duplicate by OSM ID & by normalized proximity
    makeTestHotel({ osmId: 1, name: "Close Grand Hotel", lat: offsetLatNorth(center.latitude, 0.8), lng: center.longitude, website: "https://closegrand.example.in" }),
    makeTestHotel({ osmId: 99, name: "Close Grand Hotel", lat: offsetLatNorth(center.latitude, 0.82), lng: center.longitude }),
  ];

  // Test 1: Within 2 km
  const res2 = overpassMod.filterHotelsStrictlyWithinRadius(hotelPool, center, 2, "hotel");
  assert(
    res2.length === 2 &&
      res2.every((h) => {
        const exact = coordsMod.calculateExactDistanceKm(center.latitude, center.longitude, h.latitude, h.longitude);
        return exact !== null && exact <= 2 && h.distanceKm <= 2;
      }),
    "[1] Hotel results within 2 km strictly contain only <= 2 km properties",
    `got ${res2.map((h) => `${h.name}(${h.distanceKm}km)`).join(", ")}`
  );

  // Test 2: Within 5 km
  const res5 = overpassMod.filterHotelsStrictlyWithinRadius(hotelPool, center, 5, "hotel");
  assert(
    res5.length === 5 &&
      res5.every((h) => {
        const exact = coordsMod.calculateExactDistanceKm(center.latitude, center.longitude, h.latitude, h.longitude);
        return exact !== null && exact <= 5;
      }),
    "[2] Hotel results within 5 km strictly contain only <= 5 km properties",
    `got ${res5.length} hotels`
  );

  // Test 3: Within 10 km
  const res10 = overpassMod.filterHotelsStrictlyWithinRadius(hotelPool, center, 10, "hotel");
  assert(
    res10.length === 7 &&
      res10.every((h) => {
        const exact = coordsMod.calculateExactDistanceKm(center.latitude, center.longitude, h.latitude, h.longitude);
        return exact !== null && exact <= 10;
      }),
    "[3] Hotel results within 10 km strictly contain only <= 10 km properties",
    `got ${res10.length} hotels`
  );

  // Test 4: Outside-radius rejection (reproducing +0.1 / +0.25 km slack leak)
  assert(
    !res2.some((h) => h.osmId === 3 || h.osmId === 4) &&
      !res5.some((h) => h.osmId === 6) &&
      !res10.some((h) => h.osmId === 8),
    "[4] Hotels at 2.04 km, 2.18 km, 5.12 km, and 12.5 km are strictly rejected for their respective radii"
  );

  // Test 5: Invalid hotel coordinates
  assert(
    !res10.some((h) => h.osmId === 9 || h.osmId === 10 || h.osmId === 11),
    "[5] Invalid hotel coordinates ((0,0), NaN, >90 lat) are strictly rejected"
  );

  // Test 6: Duplicate hotel removal (retaining richer record with website)
  const closeMatches = res2.filter((h) => h.name === "Close Grand Hotel");
  assert(
    closeMatches.length === 1 && closeMatches[0].website === "https://closegrand.example.in",
    "[6] Duplicate hotels (same OSM ID & nearby same-name node) deduplicate cleanly while preserving richest metadata"
  );

  // -------------------------------------------------------------------------
  // 7–8. Hotel Missing Image Fallback & Invalid Image URL Handling
  // -------------------------------------------------------------------------
  console.log("\n── Phase 4.2: Image URL Validation, Montage/Proxy Blocking & Placeholders ──");

  const fakeCardEnv = (() => {
    const createEl = (tag) => {
      const node = {
        tagName: tag.toUpperCase(),
        className: "",
        style: {},
        dataset: {},
        children: [],
        attributes: {},
        textContent: "",
        innerHTML: "",
        classList: {
          _s: new Set(),
          add(c) { this._s.add(c); node.className = Array.from(this._s).join(" "); },
          remove(c) { this._s.delete(c); node.className = Array.from(this._s).join(" "); },
          contains(c) { return this._s.has(c) || node.className.includes(c); },
        },
        appendChild(c) { this.children.push(c); return c; },
        setAttribute(k, v) { this.attributes[k] = String(v); },
        addEventListener() {},
      };
      return node;
    };
    const sandbox = {
      window: {
        location: { href: "http://localhost:3000/recommendations.html", search: "" },
        addEventListener() {},
        TripUI: {
          isValidCoordinate: (lat, lng) => coordsMod.isValidNonZeroCoordinate(Number(lat), Number(lng)),
          toLeafletLatLng: (lat, lng) => [Number(lat), Number(lng)],
          syncNavbarSession: async () => null,
        },
      },
      document: {
        getElementById: () => null,
        createElement: createEl,
        querySelectorAll: () => [],
        addEventListener() {},
      },
      URL,
      URLSearchParams,
      console,
      setTimeout: (fn) => 1,
      clearTimeout: () => {},
    };
    vm.runInNewContext(fs.readFileSync(path.join(PUBLIC_DIR, "js/recommendations.js"), "utf8"), sandbox);
    const vp = createEl("section");
    const noImgHotel = makeTestHotel({ osmId: 200, name: "Honest Stay Hotel", lat: 12.972, lng: 77.595, imageUrl: null });
    noImgHotel.distanceKm = 0.2;
    sandbox.renderHotelCards(vp, [noImgHotel], "Bengaluru", center);
    return vp;
  })();

  const renderedCard = fakeCardEnv.children[0];
  const mediaWrap = renderedCard?.children?.[0];
  const hasPlaceholder = mediaWrap?.children?.some((c) => c.className === "hotel-img-placeholder");
  const hasImgTag = mediaWrap?.children?.some((c) => c.tagName === "IMG");
  assert(
    Boolean(hasPlaceholder && !hasImgTag),
    "[7] Hotel without verified image renders clean neutral placeholder (zero random stock images)"
  );

  // Test 8: Invalid image URL handling
  const openverseBrokenThumb = imageRelMod.normalizeHttpsImageUrl(
    "https://api.openverse.org/v1/images/d13353b5-9ea0-424d-8d6b-de1fb75b9b5e/thumb/"
  );
  const insecureUnknown = imageRelMod.normalizeHttpsImageUrl("http://random-insecure-host.example/hotel.jpg");
  const jsScheme = imageRelMod.normalizeHttpsImageUrl("javascript:alert(1)");
  const whitespaceBroken = imageRelMod.normalizeHttpsImageUrl("https://upload.wikimedia.org/broken url.jpg");
  const camelMontage = imageRelMod.isValidPhotographicAsset({
    title: "File:BangaloreMontage.png",
    url: "https://upload.wikimedia.org/wikipedia/commons/8/80/BangaloreMontage.png",
  });
  const mysuruMontage = imageRelMod.isValidPhotographicAsset({
    title: "Mysore",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/56/Mysuru_Montage.jpg/960px-Mysuru_Montage.jpg",
  });
  const nsfwTitle = imageRelMod.isValidPhotographicAsset({
    title: "Sexy Beach Bitch - Goa, India",
    url: "https://live.staticflickr.com/1234/sample.jpg",
  });
  const sportsMatchPhoto = imageRelMod.isValidPhotographicAsset({
    title: "Bengaluru FC vs NorthEast United",
    description: "Bengaluru FC players await a corner against NorthEast United",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/50/Bengaluru_FC_vs_NorthEast_United.jpg/960px-Bengaluru_FC_vs_NorthEast_United.jpg",
  });
  const famineEngraving = imageRelMod.isValidPhotographicAsset({
    title: "Famine in India Natives Waiting for Relief at Bangalore",
    description: "The Famine in India: Natives Waiting for Relief at Bangalore",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/ba/Famine_in_India_Natives_Waiting_for_Relief_at_Bangalore.jpg/960px-Famine_in_India.jpg",
  });
  const validPhoto = imageRelMod.isValidPhotographicAsset({
    title: "Mysore Palace illuminated at dusk",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a4/Mysore_Palace_Morning.jpg/960px-Mysore_Palace_Morning.jpg",
    width: 960,
    height: 640,
  });
  const hotelOpenverseReject = hotelImgValMod.verifyHotelImageAssociation(
    makeTestHotel({ osmId: 300, name: "Taj West End", lat: 12.98, lng: 77.58 }),
    {
      id: "ov:1",
      url: "https://api.openverse.org/v1/images/abc/thumb/",
      thumbnailUrl: "https://api.openverse.org/v1/images/abc/thumb/",
      title: "Taj West End",
      caption: "Taj West End Hotel Bengaluru India",
      source: "openverse",
      attribution: "test",
      license: "CC",
      licenseUrl: null,
      sourceUrl: "https://openverse.org/image/abc",
      matchQuality: "exact",
      matchedEntity: "Taj West End",
      relevanceScore: 90,
      isVerifiedPhoto: true,
    },
    { placeName: "Bengaluru", countryName: "India" }
  );

  assert(
    openverseBrokenThumb === null &&
      insecureUnknown === null &&
      jsScheme === null &&
      whitespaceBroken === null &&
      camelMontage === false &&
      mysuruMontage === false &&
      nsfwTitle === false &&
      sportsMatchPhoto === false &&
      famineEngraving === false &&
      validPhoto === true &&
      hotelOpenverseReject.accepted === false,
    "[8] Invalid, broken Openverse /thumb/, insecure HTTP, camelCase Montage, sports match, famine engraving, and NSFW image assets are cleanly rejected"
  );

  // -------------------------------------------------------------------------
  // 9–12. Gemini AI Chatbot Integration, Errors, Duplicate Guard & History
  // -------------------------------------------------------------------------
  console.log("\n── Phase 4.3: Gemini AI Chatbot, Error Handling, Duplicate Guard & History ──");

  const sdkState = {
    lastParams: null,
    nextResponse: { candidates: [{ content: { parts: [{ text: "Start Day 1 at Mysore Palace and Chamundi Hill (general estimate)." }] } }] },
    nextError: null,
    delayMs: 0,
  };
  const fakeGenAi = {
    GoogleGenAI: function () {
      return {
        models: {
          generateContent: async (params) => {
            sdkState.lastParams = params;
            if (sdkState.delayMs > 0) await new Promise((r) => setTimeout(r, sdkState.delayMs));
            if (sdkState.nextError) throw sdkState.nextError;
            return sdkState.nextResponse;
          },
        },
      };
    },
  };
  const geminiMod = loadTs("lib/ai/geminiChat.ts", { "@google/genai": fakeGenAi });
  const chatRouteMod = loadTs("app/api/chat/route.ts", { "@google/genai": fakeGenAi });

  // Test 9: Gemini successful response (including candidates.parts extraction & travelContext)
  process.env.GEMINI_API_KEY = "AIzaSyPhase4SyntheticTestKey99999";
  const geminiOk = await geminiMod.generateTravelChatReply({
    message: "Plan a 2-day Mysuru itinerary.",
    history: [],
    travelContext: "Currently viewing destination: Mysuru, Karnataka, India",
  });
  assert(
    geminiOk.reply.includes("Mysore Palace") &&
      sdkState.lastParams?.config?.systemInstruction?.includes("Mysuru, Karnataka, India"),
    "[9] Gemini returns valid travel reply from candidates/text and includes travel context"
  );

  // Test 10: Gemini API error handling (missing key, 429, timeout, empty)
  let missingKeyErr = null;
  try {
    await geminiMod.generateTravelChatReply({ message: "Hi" }, { env: {} });
  } catch (e) { missingKeyErr = e; }

  sdkState.nextError = Object.assign(new Error("RESOURCE_EXHAUSTED"), { status: 429 });
  let rateErr = null;
  try {
    await geminiMod.generateTravelChatReply({ message: "Hi" });
  } catch (e) { rateErr = e; }

  sdkState.nextError = null;
  sdkState.nextResponse = { text: "   ", candidates: [] };
  let emptyErr = null;
  try {
    await geminiMod.generateTravelChatReply({ message: "Hi" });
  } catch (e) { emptyErr = e; }

  sdkState.delayMs = 80;
  sdkState.nextResponse = { text: "late" };
  let timeoutErr = null;
  try {
    await geminiMod.generateTravelChatReply({ message: "Hi" }, { timeoutMs: 20 });
  } catch (e) { timeoutErr = e; }
  sdkState.delayMs = 0;

  assert(
    missingKeyErr?.code === "GEMINI_NOT_CONFIGURED" &&
      rateErr?.code === "GEMINI_RATE_LIMITED" &&
      emptyErr?.code === "GEMINI_EMPTY_RESPONSE" &&
      timeoutErr?.code === "GEMINI_TIMEOUT",
    "[10] Gemini error handling classifies missing key, 429 rate limit, empty response, and timeout safely"
  );

  // Test 11: Duplicate chatbot submission prevention & Enter vs Shift+Enter multiline
  let apiCallCount = 0;
  let resolveSlowReply;
  const chatbotElements = {};
  const makeChatEl = (tag, id = "") => ({
    tagName: tag.toUpperCase(),
    id,
    className: "",
    style: {},
    value: "",
    disabled: false,
    scrollHeight: 48,
    scrollTop: 0,
    children: [],
    listeners: {},
    classList: { add() {}, remove() {} },
    appendChild(c) { this.children.push(c); return c; },
    remove() {},
    focus() {},
    addEventListener(t, fn) { this.listeners[t] = this.listeners[t] || []; this.listeners[t].push(fn); },
    requestSubmit() { this._submitted = (this._submitted || 0) + 1; },
  });
  chatbotElements["chat-message-field"] = makeChatEl("textarea", "chat-message-field");
  chatbotElements["chat-stream-viewport"] = makeChatEl("div", "chat-stream-viewport");
  chatbotElements["chat-input-feedback"] = makeChatEl("div", "chat-input-feedback");
  chatbotElements["chat-input-form"] = makeChatEl("form", "chat-input-form");
  const sendBtnMock = makeChatEl("button");

  let domReadyCb = null;
  const chatSandbox = {
    window: {
      TripUI: {
        syncNavbarSession: async () => null,
        loadTravelAssistantHistory: async () => ({ messages: [], sessionExpired: false }),
        writeSessionChatHistory: () => {},
        resolveTravelAssistantReply: async (msg, hist) => {
          apiCallCount++;
          return await new Promise((resolve) => {
            resolveSlowReply = () => resolve({ ok: true, text: `Reply to: ${msg}`, links: [] });
          });
        },
      },
    },
    document: {
      getElementById: (id) => chatbotElements[id] || null,
      querySelector: () => sendBtnMock,
      createElement: (tag) => makeChatEl(tag),
      addEventListener: (ev, fn) => { if (ev === "DOMContentLoaded") domReadyCb = fn; },
    },
    console,
  };
  vm.runInNewContext(fs.readFileSync(path.join(PUBLIC_DIR, "js/chatbot.js"), "utf8"), chatSandbox);
  if (domReadyCb) await domReadyCb();

  // Verify Shift+Enter does NOT submit, while Enter DOES submit
  const keyListeners = chatbotElements["chat-message-field"].listeners.keydown || [];
  let shiftPrevented = false;
  keyListeners.forEach((fn) => fn({ key: "Enter", shiftKey: true, isComposing: false, preventDefault() { shiftPrevented = true; } }));
  let plainPrevented = false;
  keyListeners.forEach((fn) => fn({ key: "Enter", shiftKey: false, isComposing: false, preventDefault() { plainPrevented = true; } }));

  // Trigger two rapid submissions while first is in flight
  chatbotElements["chat-message-field"].value = "Plan Goa trip";
  const firstPromise = chatSandbox.handleUserMessageSubmit({ preventDefault() {} });
  chatbotElements["chat-message-field"].value = "Duplicate click";
  await chatSandbox.handleUserMessageSubmit({ preventDefault() {} });
  if (resolveSlowReply) resolveSlowReply();
  await firstPromise;

  assert(
    shiftPrevented === false &&
      plainPrevented === true &&
      chatbotElements["chat-input-form"]._submitted === 1 &&
      apiCallCount === 1 &&
      chatbotElements["chat-message-field"].disabled === false,
    "[11] Duplicate chatbot submission is prevented, loading state always resets, and Enter sends while Shift+Enter preserves multiline"
  );

  // Test 12: Conversation history & GET /api/chat guest/multi-turn behavior
  const multiTurnContents = geminiMod.buildGeminiContents("What about vegetarian food there?", [
    { role: "user", content: "Plan a 2-day trip to Mysuru." },
    { role: "assistant", content: "Day 1: Mysore Palace and Devaraja Market." },
  ]);
  const guestHistoryRes = await chatRouteMod.GET({
    headers: new Headers(),
    cookies: { get: () => undefined },
  });
  const guestHistoryJson = await guestHistoryRes.json();
  assert(
    multiTurnContents.length === 3 &&
      multiTurnContents[0].role === "user" &&
      multiTurnContents[1].role === "model" &&
      multiTurnContents[2].role === "user" &&
      guestHistoryRes.status === 200 &&
      guestHistoryJson.success === true &&
      Array.isArray(guestHistoryJson.data?.messages),
    "[12] Multi-turn conversation history preserves user/model turn order and GET /api/chat responds safely"
  );

  // -------------------------------------------------------------------------
  // 13–17. Destination Search Accuracy (Mysuru, Bengaluru, Goa, Paris) & Coords
  // -------------------------------------------------------------------------
  console.log("\n── Phase 4.4: Destination Search Accuracy & Coordinate Validation ──");

  // Test 13: Mysuru search accuracy (reproducing Tirumala & commercial POI noise!)
  const mysuruMockCandidates = [
    {
      placeId: "photon:N:1",
      provider: "opentravel",
      name: "Tirumala",
      displayName: "Tirumala, Mysuru Road, Karnataka, India",
      country: "India",
      countryCode: "IN",
      region: "Karnataka",
      city: "Bengaluru",
      formattedAddress: "Tirumala, Mysuru Road, Bengaluru, Karnataka, India",
      latitude: 12.95,
      longitude: 77.52,
      category: "locality",
      placeType: "locality",
      subcategory: "place:suburb",
      importance: 0.75,
      population: 50000,
    },
    {
      placeId: "photon:N:2",
      provider: "opentravel",
      name: "Tirumala",
      displayName: "Tirumala, Andhra Pradesh, India",
      country: "India",
      countryCode: "IN",
      region: "Andhra Pradesh",
      city: "Tirupati",
      formattedAddress: "Tirumala, Tirupati, Andhra Pradesh, India",
      latitude: 13.6833,
      longitude: 79.3472,
      category: "city",
      placeType: "city",
      importance: 0.85,
      population: 18000,
    },
    {
      placeId: "photon:N:3",
      provider: "opentravel",
      name: "Mysuru",
      displayName: "Mysuru, Sarjapura, Karnataka, India",
      country: "India",
      countryCode: "IN",
      region: "Karnataka",
      city: "Sarjapura",
      formattedAddress: "Mysuru, Sarjapura, Karnataka, India",
      latitude: 12.8463,
      longitude: 77.7762,
      category: "place",
      placeType: "place",
      subcategory: "amenity:events_venue",
    },
    {
      placeId: "photon:N:4",
      provider: "opentravel",
      name: "Mysuru Cafe",
      displayName: "Mysuru Cafe, Himachal Pradesh, India",
      country: "India",
      countryCode: "IN",
      region: "Himachal Pradesh",
      city: "Chaugan",
      formattedAddress: "Mysuru Cafe, Chaugan, Himachal Pradesh, India",
      latitude: 32.0354,
      longitude: 76.7233,
      category: "food",
      placeType: "place",
      subcategory: "amenity:cafe",
    },
    {
      placeId: "openmeteo:1262321",
      provider: "opentravel",
      name: "Mysuru",
      displayName: "Mysuru, Karnataka, India",
      country: "India",
      countryCode: "IN",
      region: "Karnataka",
      city: "Mysuru",
      formattedAddress: "Mysuru, Karnataka, India",
      latitude: 12.29791,
      longitude: 76.63925,
      category: "city",
      placeType: "city",
      featureCode: "PPLA2",
      population: 920550,
    },
    {
      placeId: "photon:R:5",
      provider: "opentravel",
      name: "Mysuru",
      displayName: "Mysuru, Karnataka, India",
      country: "India",
      countryCode: "IN",
      region: "Karnataka",
      city: "Mysuru",
      formattedAddress: "Mysuru, Karnataka, India",
      latitude: 12.30518,
      longitude: 76.65536,
      category: "place",
      placeType: "place",
      subcategory: "boundary:local_authority",
    },
    {
      placeId: "iso:city:IN:KA:mysuru",
      provider: "opentravel",
      name: "Mysuru",
      displayName: "Mysuru, Karnataka, India",
      country: "India",
      countryCode: "IN",
      region: "Karnataka",
      city: "Mysuru",
      formattedAddress: "Mysuru, Karnataka, India",
      latitude: 12.23,
      longitude: 76.42,
      category: "city",
      placeType: "city",
      featureCode: "PPL",
      importance: 0.45,
    },
  ];

  const rankedMysuru = autoRelMod.rankAutocompletePlaces(mysuruMockCandidates, "Mysuru");
  const topMysuru = rankedMysuru[0];
  assert(
    topMysuru &&
      topMysuru.name === "Mysuru" &&
      topMysuru.region === "Karnataka" &&
      topMysuru.country === "India" &&
      Math.abs(topMysuru.latitude - 12.3) < 0.05 &&
      Math.abs(topMysuru.longitude - 76.64) < 0.05 &&
      !rankedMysuru.some((p) => p.name.toLowerCase().includes("tirumala")) &&
      !rankedMysuru.some((p) => p.name.toLowerCase().includes("cafe")) &&
      !rankedMysuru.some((p) => p.city === "Sarjapura"),
    "[13] Mysuru ranks Mysuru, Karnataka, India #1 with accurate coordinates and excludes Tirumala & unrelated POIs",
    `got=${rankedMysuru.map((p) => `${p.name}(${p.region},${p.city},${p.latitude})`).join(" | ")}`
  );

  // Test 14: Bengaluru search accuracy
  const bengaluruCandidates = [
    {
      placeId: "photon:road",
      provider: "opentravel",
      name: "Bengaluru Highway Rest Stop",
      country: "India",
      countryCode: "IN",
      region: "Tamil Nadu",
      city: "Hosur",
      formattedAddress: "Bengaluru Highway, Hosur, Tamil Nadu, India",
      latitude: 12.74,
      longitude: 77.82,
      category: "place",
      subcategory: "highway:services",
    },
    {
      placeId: "openmeteo:1277333",
      provider: "opentravel",
      name: "Bengaluru",
      country: "India",
      countryCode: "IN",
      region: "Karnataka",
      city: "Bengaluru",
      formattedAddress: "Bengaluru, Karnataka, India",
      latitude: 12.97194,
      longitude: 77.59369,
      category: "city",
      placeType: "city",
      featureCode: "PPLA",
      population: 8495492,
    },
  ];
  const rankedBengaluru = autoRelMod.rankAutocompletePlaces(bengaluruCandidates, "Bengaluru");
  assert(
    rankedBengaluru[0]?.name === "Bengaluru" && rankedBengaluru[0]?.region === "Karnataka" && rankedBengaluru.length === 1,
    "[14] Bengaluru resolves cleanly to Bengaluru, Karnataka, India without highway noise"
  );

  // Test 15: Goa search accuracy
  const goaCandidates = [
    {
      placeId: "openmeteo:genoa",
      provider: "opentravel",
      name: "Genoa",
      country: "Italy",
      countryCode: "IT",
      region: "Liguria",
      city: "Genoa",
      formattedAddress: "Genoa, Liguria, Italy",
      latitude: 44.4056,
      longitude: 8.9463,
      category: "city",
      placeType: "city",
      featureCode: "PPLA",
      population: 580097,
    },
    {
      placeId: "openmeteo:goa-ph",
      provider: "opentravel",
      name: "Goa",
      country: "Philippines",
      countryCode: "PH",
      region: "Bicol Region",
      city: "Goa",
      formattedAddress: "Goa, Bicol Region, Philippines",
      latitude: 13.6978,
      longitude: 123.4892,
      category: "city",
      placeType: "city",
      featureCode: "PPL",
      population: 63000,
    },
    {
      placeId: "iso:state:IN:GA",
      provider: "opentravel",
      name: "Goa",
      country: "India",
      countryCode: "IN",
      region: "Goa",
      city: null,
      formattedAddress: "Goa, India",
      latitude: 15.2993,
      longitude: 74.124,
      category: "region",
      placeType: "state",
      featureCode: "ADM1",
      importance: 0.72,
    },
  ];
  const rankedGoa = autoRelMod.rankAutocompletePlaces(goaCandidates, "Goa");
  assert(
    rankedGoa[0]?.name === "Goa" &&
      rankedGoa[0]?.countryCode === "IN" &&
      !rankedGoa.some((p) => p.name === "Genoa"),
    "[15] Goa resolves to Goa, India #1 and filters unrelated Genoa"
  );

  // Test 16: Paris search accuracy
  const parisCandidates = [
    {
      placeId: "om:paris-tx",
      provider: "opentravel",
      name: "Paris",
      country: "United States",
      countryCode: "US",
      region: "Texas",
      city: "Paris",
      formattedAddress: "Paris, Texas, United States",
      latitude: 33.6609,
      longitude: -95.5555,
      category: "city",
      placeType: "city",
      featureCode: "PPLA2",
      population: 25000,
    },
    {
      placeId: "om:paris-fr",
      provider: "opentravel",
      name: "Paris",
      country: "France",
      countryCode: "FR",
      region: "Île-de-France",
      city: "Paris",
      formattedAddress: "Paris, Île-de-France, France",
      latitude: 48.8566,
      longitude: 2.3522,
      category: "city",
      placeType: "city",
      featureCode: "PPLC",
      population: 2138551,
    },
  ];
  const rankedParis = autoRelMod.rankAutocompletePlaces(parisCandidates, "Paris");
  assert(
    rankedParis[0]?.name === "Paris" &&
      rankedParis[0]?.countryCode === "FR" &&
      rankedParis.some((p) => p.countryCode === "US" && p.region === "Texas"),
    "[16] Paris ranks Paris, France #1 while clearly distinguishing Paris, Texas, US"
  );

  // Test 17: Coordinate validation
  assert(
    coordsMod.isValidNonZeroCoordinate(12.2979, 76.6393) === true &&
      coordsMod.isValidNonZeroCoordinate(0, 0) === false &&
      coordsMod.isValidNonZeroCoordinate(91, 76) === false &&
      coordsMod.isValidNonZeroCoordinate(12, 181) === false &&
      coordsMod.calculateExactDistanceKm(0, 0, 12.3, 76.6) === null,
    "[17] Coordinate validation strictly rejects (0,0) and out-of-range latitude/longitude"
  );

  // -------------------------------------------------------------------------
  // 18–19. Autocomplete Cancellation & Navigation Query-Parameter Preservation
  // -------------------------------------------------------------------------
  console.log("\n── Phase 4.5: Autocomplete Cancellation & Navigation Query Preservation ──");

  // Test 18: Autocomplete cancellation (AbortController aborts older request; stale response ignored)
  let abortCount = 0;
  let renderedTitles = [];
  const acInput = {
    value: "",
    listeners: {},
    addEventListener(t, fn) { this.listeners[t] = this.listeners[t] || []; this.listeners[t].push(fn); },
    contains: () => false,
  };
  const acDropdown = {
    style: { display: "none" },
    innerHTML: "",
    children: [],
    appendChild(c) { this.children.push(c); return c; },
    querySelectorAll: () => [],
    contains: () => false,
  };
  const pendingFetches = [];
  const appSandbox = {
    window: {
      location: { href: "http://localhost:3000/index.html" },
      innerWidth: 1280,
      addEventListener() {},
      TripUI: {
        isValidCoordinate: (lat, lng) => coordsMod.isValidNonZeroCoordinate(Number(lat), Number(lng)),
        syncNavbarSession: async () => null,
      },
    },
    document: {
      getElementById: (id) => (id === "destination-search" ? acInput : id === "hero-search-suggestions" ? acDropdown : null),
      querySelector: () => null,
      createElement: (tag) => ({
        tagName: tag.toUpperCase(),
        className: "",
        style: {},
        children: [],
        set textContent(v) { this._t = v; if (this.className === "tp-suggest-title") renderedTitles.push(v); },
        get textContent() { return this._t || ""; },
        appendChild(c) { this.children.push(c); if (this.className === "tp-suggest-title" && c._text) renderedTitles.push(c._text); return c; },
        setAttribute() {},
        addEventListener() {},
      }),
      createDocumentFragment: () => ({
        _text: "",
        appendChild(n) { this._text += n.textContent || n._text || ""; },
      }),
      createTextNode: (t) => ({ _text: t, textContent: t }),
      addEventListener() {},
    },
    AbortController: function MockAbortController() {
      this.signal = { aborted: false };
      this.abort = () => { this.signal.aborted = true; abortCount++; };
    },
    fetch: (url, opts) =>
      new Promise((resolve) => {
        pendingFetches.push({ url, signal: opts.signal, resolve });
      }),
    URL,
    URLSearchParams,
    setTimeout: (fn) => { fn(); return 1; },
    clearTimeout: () => {},
    console,
  };
  vm.runInNewContext(fs.readFileSync(path.join(PUBLIC_DIR, "js/app.js"), "utf8"), appSandbox);
  appSandbox.initHeroDestinationAutocomplete();

  acInput.value = "My";
  (acInput.listeners.input || []).forEach((fn) => fn({ target: acInput }));
  acInput.value = "Mysuru";
  (acInput.listeners.input || []).forEach((fn) => fn({ target: acInput }));

  // Resolve newer request first, then older stale request
  pendingFetches[1].resolve({
    ok: true,
    json: async () => ({
      data: {
        scope: "default_in",
        places: [{ placeId: "om:mysuru", name: "Mysuru", region: "Karnataka", country: "India", countryCode: "IN", latitude: 12.2979, longitude: 76.6392, placeType: "city" }],
      },
    }),
  });
  await new Promise((r) => setTimeout(r, 15));
  const afterNewer = [...renderedTitles];

  pendingFetches[0].resolve({
    ok: true,
    json: async () => ({
      data: {
        scope: "default_in",
        places: [{ placeId: "stale:1", name: "Stale Old Place", region: "Old", country: "Old", countryCode: "XX", latitude: 10, longitude: 10, placeType: "city" }],
      },
    }),
  });
  await new Promise((r) => setTimeout(r, 15));

  assert(
    abortCount >= 1 &&
      pendingFetches[0].signal.aborted === true &&
      afterNewer.some((t) => t.includes("Mysuru")) &&
      !renderedTitles.some((t) => t.includes("Stale Old Place")),
    "[18] Destination autocomplete aborts previous requests and never lets outdated responses overwrite newer results"
  );

  // Test 19: Navigation query-parameter preservation & safe redirect validation
  const uiSandbox = {
    window: { location: { pathname: "/index.html", href: "http://localhost:3000/index.html" }, addEventListener() {} },
    document: { addEventListener() {} },
    sessionStorage: {
      _m: new Map(),
      getItem(k) { return this._m.get(k) ?? null; },
      setItem(k, v) { this._m.set(k, String(v)); },
      removeItem(k) { this._m.delete(k); },
    },
    URL,
    URLSearchParams,
    Intl,
    console,
  };
  vm.runInNewContext(fs.readFileSync(path.join(PUBLIC_DIR, "js/ui-utils.js"), "utf8"), uiSandbox);
  const TripUI = uiSandbox.window.TripUI;
  const searchNavUrl = TripUI.buildSelectedDestinationUrl("search.html", {
    placeId: "openmeteo:1262321",
    name: "Mysuru",
    region: "Karnataka",
    country: "India",
    countryCode: "IN",
    latitude: 12.29791,
    longitude: 76.63925,
    placeType: "city",
    category: "city",
  });
  const hotelNavUrl = TripUI.buildSelectedDestinationUrl("recommendations.html", {
    placeId: "openmeteo:1262321",
    name: "Mysuru",
    region: "Karnataka",
    country: "India",
    countryCode: "IN",
    latitude: 12.29791,
    longitude: 76.63925,
    placeType: "city",
    category: "city",
  });
  const safeInternalRedirect = TripUI.getSafeRedirect("planner.html?dest=Mysuru%2C%20India&days=3");
  const blockedExternalRedirect = TripUI.getSafeRedirect("https://evil.example/phish", "profile.html");

  assert(
    searchNavUrl.includes("search.html?") &&
      searchNavUrl.includes("lat=12.297910") &&
      searchNavUrl.includes("lng=76.639250") &&
      searchNavUrl.includes("countryCode=IN") &&
      hotelNavUrl.includes("recommendations.html?") &&
      hotelNavUrl.includes("dest=Mysuru") &&
      safeInternalRedirect === "planner.html?dest=Mysuru%2C%20India&days=3" &&
      blockedExternalRedirect === "profile.html",
    "[19] Navigation URL builders preserve destination query parameters & coordinates while blocking open redirects"
  );

  // -------------------------------------------------------------------------
  // 20–22. Phase 4.8: Gemini Model Fallback, Disaster Photo Rejection & Hotel Rep Fallback
  // -------------------------------------------------------------------------
  console.log("\n── Phase 4.8: Gemini Model Fallback & Global Representative Image Reliability ──");

  // Test 20: Gemini automatically falls back from unavailable primary model to next supported Flash model,
  // but NEVER retries on invalid API key (400 API_KEY_INVALID / 401 / 403)
  const attemptedModels = [];
  const fallbackReply = await geminiMod.generateTravelChatReply(
    { message: "What are the top attractions to visit in Mysuru?" },
    {
      env: { GEMINI_API_KEY: "test-valid-key-placeholder-12345", GEMINI_MODEL: "gemini-legacy-404" },
      clientFactory: () => ({
        models: {
          generateContent: async ({ model }) => {
            attemptedModels.push(model);
            if (model === "gemini-legacy-404") {
              const e = new Error("models/gemini-legacy-404 is not found for API version v1beta");
              e.status = 404;
              throw e;
            }
            return { text: "Visit Mysore Palace, Chamundi Hill, and Brindavan Gardens." };
          },
        },
      }),
    }
  );
  let invalidKeyAttempts = 0;
  let invalidKeyStatus = null;
  try {
    await geminiMod.generateTravelChatReply(
      { message: "Hello" },
      {
        env: { GEMINI_API_KEY: "test-bad-key-12345" },
        clientFactory: () => ({
          models: {
            generateContent: async () => {
              invalidKeyAttempts++;
              const e = new Error('{"error":{"code":400,"message":"API key not valid. Please pass a valid API key.","status":"INVALID_ARGUMENT","details":[{"reason":"API_KEY_INVALID"}]}}');
              e.status = 400;
              throw e;
            },
          },
        }),
      }
    );
  } catch (err) {
    invalidKeyStatus = err.statusCode;
  }
  assert(
    attemptedModels.length === 2 &&
      attemptedModels[0] === "gemini-legacy-404" &&
      attemptedModels[1] === "gemini-2.5-flash" &&
      fallbackReply.model === "gemini-2.5-flash" &&
      fallbackReply.reply.includes("Mysore Palace") &&
      invalidKeyAttempts === 1 &&
      invalidKeyStatus === 503,
    "[20] Gemini falls back cleanly on 404 model unavailability and halts immediately (503) on invalid API key"
  );

  // Test 21: War/disaster/9-11 photos are rejected globally by DISALLOWED_TRAVEL_SUBJECT_REGEX
  const sep14Rejected = imageRelMod.DISALLOWED_TRAVEL_SUBJECT_REGEX.test("September 14, 2001");
  const wtcCollapseRejected = imageRelMod.DISALLOWED_TRAVEL_SUBJECT_REGEX.test("World Trade Center collapse");
  const cleanSkylineAllowed = !imageRelMod.DISALLOWED_TRAVEL_SUBJECT_REGEX.test("Manhattan skyline at sunset, New York");
  assert(
    sep14Rejected && wtcCollapseRejected && cleanSkylineAllowed,
    "[21] War, disaster, and 9/11 images are rejected while clean city landmark photos pass"
  );

  // Test 22: Representative destination photo renders honest label and 1-step onerror fallback never loops
  const repCheck = (() => {
    const createNode = (tag) => {
      const node = {
        tagName: tag.toUpperCase(),
        className: "",
        style: { cssText: "" },
        dataset: {},
        children: [],
        textContent: "",
        src: "",
        alt: "",
        onerror: null,
        onload: null,
        classList: { add() {}, remove() {}, toggle() {} },
        setAttribute() {},
        addEventListener() {},
        appendChild(c) { this.children.push(c); return c; },
      };
      Object.defineProperty(node, "innerHTML", {
        get() { return ""; },
        set(v) { if (v === "") this.children = []; },
      });
      return node;
    };
    const sandbox = {
      window: {
        location: { search: "", pathname: "/recommendations.html", href: "http://localhost:3000/recommendations.html" },
        TripUI: {
          isValidCoordinate: (lat, lng) => Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0),
          syncNavbarSession() {},
        },
      },
      document: {
        createElement: createNode,
        getElementById: () => null,
        querySelector: () => null,
        querySelectorAll: () => [],
        addEventListener() {},
      },
      URL,
      URLSearchParams,
      console,
      setTimeout: () => 1,
      clearTimeout: () => {},
    };
    vm.runInNewContext(fs.readFileSync(path.join(PUBLIC_DIR, "js/recommendations.js"), "utf8"), sandbox);
    const vp = createNode("div");
    const repHotel = makeTestHotel({
      osmId: 201,
      name: "Shinjuku Grand Stay",
      lat: 35.69,
      lng: 139.70,
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/22/Tokyo_Skyline.jpg/960px-Tokyo_Skyline.jpg",
    });
    repHotel.imageIsRepresentative = true;
    repHotel.imageRepresentativeLabel = "Representative view of Tokyo";
    repHotel.imageAttribution = "Wikimedia Commons";
    sandbox.renderHotelCards(vp, [repHotel], "Tokyo", { latitude: 35.6895, longitude: 139.69171, placeName: "Tokyo" });
    const repCard = vp.children[0];
    const repMedia = repCard?.children?.[0];
    const repImg = repMedia?.children?.find((c) => c.tagName === "IMG");
    const repCredit = repMedia?.children?.find((c) => c.className === "hotel-img-credit");
    const initialAlt = repImg?.alt || "";
    const initialCredit = repCredit?.textContent || "";
    repImg?.onerror?.();
    const afterFirstErrSrc = repImg?.src || "";
    repImg?.onerror?.();
    return {
      initialAlt,
      initialCredit,
      afterFirstErrSrc,
      clearedHandler: repImg?.onerror === null,
      fellBackToPlaceholder: Boolean(repMedia?.children?.some((c) => c.className === "hotel-img-placeholder")),
    };
  })();
  assert(
    repCheck.initialAlt.includes("Representative view of Tokyo") &&
      repCheck.initialCredit.includes("Representative view of Tokyo") &&
      repCheck.afterFirstErrSrc === "images/hero-slides/fallback.jpg" &&
      repCheck.clearedHandler &&
      repCheck.fellBackToPlaceholder,
    "[22] Representative destination hotel preview labels honestly and 1-step onerror fallback never loops"
  );

  console.log(`\n========================================================================`);
  console.log(`   PHASE 4 REGRESSION SUMMARY: ${passed} passed, ${failed} failed`);
  console.log(`========================================================================\n`);

  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error("Unhandled Phase 4 test error:", err);
  process.exit(1);
});
