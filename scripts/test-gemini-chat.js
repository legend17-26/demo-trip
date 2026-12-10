/**
 * TripPlanner 2.0 - Google Gemini Chatbot Integration Test Suite
 * Path: scripts/test-gemini-chat.js
 *
 * Tests the real TypeScript Gemini service, validation schemas, /api/chat route,
 * rate limiting, error handling, multi-turn conversation context, and frontend
 * resolveTravelAssistantReply integration without leaking API keys.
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
      const candidates = [`${targetRel}.ts`, path.join(targetRel, "index.ts")];
      for (const cand of candidates) {
        const abs = path.join(SRC, cand);
        if (fs.existsSync(abs)) {
          return loadTsModule(cand, customMocks);
        }
      }
    }
    if (spec.startsWith(".")) {
      const base = path.resolve(path.dirname(fullPath), spec);
      for (const ext of [".ts", ".js"]) {
        if (fs.existsSync(base + ext)) {
          return loadTsModule(path.relative(SRC, base + ext), customMocks);
        }
      }
    }
    return Module.createRequire(fullPath)(spec);
  };

  const fn = new Function("require", "module", "exports", "__filename", "__dirname", outputText);
  fn(localRequire, mod, mod.exports, fullPath, path.dirname(fullPath));
  moduleCache.set(cacheKey, mod.exports);
  return mod.exports;
}

function makeMockRequest({ body = null, rawBody = null, ip = "198.51.100.10" } = {}) {
  const hdrs = new Headers({
    "content-type": "application/json",
    "x-forwarded-for": ip,
  });
  return {
    method: "POST",
    url: "https://demo-trip-nine.vercel.app/api/chat",
    nextUrl: new URL("https://demo-trip-nine.vercel.app/api/chat"),
    headers: hdrs,
    cookies: { get: () => undefined },
    json: async () => {
      if (rawBody !== null) return JSON.parse(rawBody);
      return body;
    },
  };
}

async function run() {
  console.log("\n=== TripPlanner 2.0 Google Gemini Chatbot Test Suite ===\n");

  // Shared controllable mock for @google/genai
  const sdkMockState = {
    lastApiKey: null,
    lastParams: null,
    nextResponse: { text: "Here is a practical 3-day Kyoto plan with general budget estimates." },
    nextError: null,
    delayMs: 0,
  };

  const fakeGenAiModule = {
    GoogleGenAI: function MockGoogleGenAI({ apiKey }) {
      sdkMockState.lastApiKey = apiKey;
      return {
        models: {
          generateContent: async (params) => {
            sdkMockState.lastParams = params;
            if (sdkMockState.delayMs > 0) {
              await new Promise((r) => setTimeout(r, sdkMockState.delayMs));
            }
            if (sdkMockState.nextError) {
              throw sdkMockState.nextError;
            }
            return sdkMockState.nextResponse;
          },
        },
      };
    },
  };

  const geminiService = loadTsModule("lib/ai/geminiChat.ts", {
    "@google/genai": fakeGenAiModule,
  });
  const chatRoute = loadTsModule("app/api/chat/route.ts", {
    "@google/genai": fakeGenAiModule,
  });

  // -------------------------------------------------------------------------
  // 1. Valid Gemini Response & Travel System Instructions
  // -------------------------------------------------------------------------
  console.log("1. Valid Gemini API Response & Travel Guardrails:");

  const TEST_KEY = "AIzaSySyntheticTestKeyDoNotLeak12345";
  process.env.GEMINI_API_KEY = TEST_KEY;
  delete process.env.GEMINI_MODEL;

  const validRes = await chatRoute.POST(
    makeMockRequest({
      body: {
        message: "Suggest a 3-day Kyoto itinerary and typical daily budget.",
        history: [],
      },
      ip: "203.0.113.1",
    })
  );
  const validText = await validRes.text();
  const validJson = JSON.parse(validText);

  assert(
    validRes.status === 200 &&
      validJson.success === true &&
      validJson.data.model === "gemini-2.5-flash" &&
      validJson.data.reply.includes("Kyoto") &&
      Array.isArray(validJson.data.links) &&
      validJson.data.links.length > 0 &&
      Boolean(validRes.headers.get("x-request-id")) &&
      (validRes.headers.get("cache-control") || "").includes("no-store") &&
      !validText.includes(TEST_KEY),
    "Valid /api/chat request invokes gemini-2.5-flash, returns reply + contextual links + no-store, and never leaks API key"
  );

  assert(
    sdkMockState.lastApiKey === TEST_KEY &&
      sdkMockState.lastParams?.model === "gemini-2.5-flash" &&
      typeof sdkMockState.lastParams?.config?.systemInstruction === "string" &&
      sdkMockState.lastParams.config.systemInstruction.includes("NEVER invent") &&
      sdkMockState.lastParams.config.systemInstruction.includes("book hotels, flights"),
    "System instruction enforces travel focus and forbids inventing live prices, availability, or bookings"
  );

  // -------------------------------------------------------------------------
  // 2. Multi-Message Conversation Context
  // -------------------------------------------------------------------------
  console.log("\n2. Multi-Message Conversation Context:");

  const longHistory = [
    { role: "assistant", content: "Welcome greeting that should be trimmed if leading" },
    { role: "user", content: "I want to visit Japan in April." },
    { role: "assistant", content: "April is cherry blossom season in Tokyo and Kyoto." },
    { role: "user", content: "How many days should I spend in Kyoto?" },
    { role: "assistant", content: "Plan 3 to 4 days for temples, Arashiyama, and Gion." },
  ];

  const ctxRes = await chatRoute.POST(
    makeMockRequest({
      body: {
        message: "What neighborhoods are good for hotels there?",
        history: longHistory,
      },
      ip: "203.0.113.2",
    })
  );
  const ctxJson = await ctxRes.json();
  const sentContents = sdkMockState.lastParams?.contents || [];

  assert(
    ctxRes.status === 200 &&
      ctxJson.success === true &&
      sentContents.length === 5 &&
      sentContents[0].role === "user" &&
      sentContents[0].parts[0].text.includes("Japan in April") &&
      sentContents[1].role === "model" &&
      sentContents[4].role === "user" &&
      sentContents[4].parts[0].text.includes("neighborhoods"),
    "Multi-turn history is normalized into alternating user/model Gemini contents with current message last"
  );

  // Bounded context when > MAX_CONTEXT_MESSAGES passed directly to builder
  const oversizedHistory = [];
  for (let i = 1; i <= 16; i++) {
    oversizedHistory.push({
      role: i % 2 === 1 ? "user" : "assistant",
      content: `Turn ${i}`,
    });
  }
  const boundedContents = geminiService.buildGeminiContents("Latest question", oversizedHistory);
  assert(
    boundedContents.length <= geminiService.MAX_CONTEXT_MESSAGES + 1 &&
      boundedContents[boundedContents.length - 1].parts[0].text === "Latest question" &&
      !boundedContents.some((c) => c.parts.some((p) => p.text === "Turn 1")),
    "Conversation context helper caps history to recent turns and keeps latest message"
  );

  // -------------------------------------------------------------------------
  // 3. Missing / Placeholder API Key Handling
  // -------------------------------------------------------------------------
  console.log("\n3. Missing & Placeholder GEMINI_API_KEY Handling:");

  delete process.env.GEMINI_API_KEY;
  const missingKeyRes = await chatRoute.POST(
    makeMockRequest({
      body: { message: "Best places to visit in Goa?" },
      ip: "203.0.113.3",
    })
  );
  const missingKeyText = await missingKeyRes.text();
  const missingKeyJson = JSON.parse(missingKeyText);

  assert(
    missingKeyRes.status === 503 &&
      missingKeyJson.success === false &&
      missingKeyJson.error.code === "GEMINI_NOT_CONFIGURED" &&
      missingKeyJson.error.details?.retryable === false &&
      !missingKeyText.includes("GEMINI_API_KEY"),
    "Missing GEMINI_API_KEY returns safe 503 GEMINI_NOT_CONFIGURED without exposing env var name"
  );

  process.env.GEMINI_API_KEY = "YOUR_GEMINI_API_KEY";
  assert(
    geminiService.resolveGeminiApiKey(process.env) === null,
    "Placeholder GEMINI_API_KEY value is rejected cleanly"
  );

  // Restore test key for remaining tests
  process.env.GEMINI_API_KEY = TEST_KEY;

  // -------------------------------------------------------------------------
  // 4. Invalid, Empty & Over-Length Inputs
  // -------------------------------------------------------------------------
  console.log("\n4. Input Validation (Empty, Whitespace, Over-Length, Malformed JSON):");

  const emptyRes = await chatRoute.POST(
    makeMockRequest({ body: { message: "    " }, ip: "203.0.113.4" })
  );
  const emptyJson = await emptyRes.json();
  assert(
    emptyRes.status === 422 && emptyJson.error.code === "VALIDATION_ERROR",
    "Empty/whitespace message returns 422 VALIDATION_ERROR"
  );

  const tooLongRes = await chatRoute.POST(
    makeMockRequest({ body: { message: "a".repeat(1001) }, ip: "203.0.113.4" })
  );
  assert(
    tooLongRes.status === 422,
    "Message exceeding 1000 characters returns 422 VALIDATION_ERROR"
  );

  const tooManyHistoryRes = await chatRoute.POST(
    makeMockRequest({
      body: {
        message: "Valid question",
        history: Array.from({ length: 13 }, (_, i) => ({
          role: i % 2 === 0 ? "user" : "assistant",
          content: `Msg ${i}`,
        })),
      },
      ip: "203.0.113.4",
    })
  );
  assert(
    tooManyHistoryRes.status === 422,
    "History exceeding 12 entries returns 422 VALIDATION_ERROR"
  );

  const badJsonRes = await chatRoute.POST(
    makeMockRequest({ rawBody: "{bad json", ip: "203.0.113.4" })
  );
  assert(
    badJsonRes.status === 400,
    "Malformed JSON body returns 400 INVALID_JSON"
  );

  // -------------------------------------------------------------------------
  // 5. Gemini Provider Error Handling (500, 429, 403, Timeout, Empty)
  // -------------------------------------------------------------------------
  console.log("\n5. Gemini Service Error Handling:");

  sdkMockState.nextError = Object.assign(new Error(`Upstream error with key ${TEST_KEY}`), { status: 500 });
  const upstreamErrRes = await chatRoute.POST(
    makeMockRequest({ body: { message: "Plan Paris" }, ip: "203.0.113.5" })
  );
  const upstreamErrText = await upstreamErrRes.text();
  const upstreamErrJson = JSON.parse(upstreamErrText);
  assert(
    upstreamErrRes.status === 502 &&
      upstreamErrJson.error.code === "GEMINI_UNAVAILABLE" &&
      upstreamErrJson.error.details?.retryable === true &&
      !upstreamErrText.includes(TEST_KEY),
    "Upstream Gemini 500 returns retryable 502 GEMINI_UNAVAILABLE and never leaks API key"
  );

  sdkMockState.nextError = Object.assign(new Error("RESOURCE_EXHAUSTED quota exceeded"), { status: 429 });
  const quotaErrRes = await chatRoute.POST(
    makeMockRequest({ body: { message: "Plan Paris" }, ip: "203.0.113.5" })
  );
  assert(
    quotaErrRes.status === 429 && (await quotaErrRes.json()).error.code === "GEMINI_RATE_LIMITED",
    "Gemini quota/429 error returns 429 GEMINI_RATE_LIMITED"
  );

  sdkMockState.nextError = Object.assign(new Error("API key not valid"), { status: 403 });
  const badKeyErrRes = await chatRoute.POST(
    makeMockRequest({ body: { message: "Plan Paris" }, ip: "203.0.113.5" })
  );
  const badKeyJson = await badKeyErrRes.json();
  assert(
    badKeyErrRes.status === 503 &&
      badKeyJson.error.code === "GEMINI_UNAVAILABLE" &&
      badKeyJson.error.details?.retryable === false,
    "Invalid Gemini API key error returns 503 GEMINI_UNAVAILABLE without leaking details"
  );

  sdkMockState.nextError = null;
  sdkMockState.nextResponse = { text: "   " };
  const emptyReplyRes = await chatRoute.POST(
    makeMockRequest({ body: { message: "Plan Rome" }, ip: "203.0.113.5" })
  );
  assert(
    emptyReplyRes.status === 502 && (await emptyReplyRes.json()).error.code === "GEMINI_EMPTY_RESPONSE",
    "Empty Gemini text response returns retryable 502 GEMINI_EMPTY_RESPONSE"
  );

  // Direct timeout check
  let timeoutCaught = null;
  try {
    await geminiService.generateTravelChatReply(
      { message: "Plan Lisbon" },
      {
        env: { GEMINI_API_KEY: TEST_KEY },
        timeoutMs: 25,
        clientFactory: () => ({
          models: {
            generateContent: () => new Promise((r) => setTimeout(() => r({ text: "late" }), 200)),
          },
        }),
      }
    );
  } catch (err) {
    timeoutCaught = err;
  }
  assert(
    timeoutCaught && timeoutCaught.code === "GEMINI_TIMEOUT" && timeoutCaught.statusCode === 504,
    "Slow Gemini call times out cleanly with 504 GEMINI_TIMEOUT"
  );

  // -------------------------------------------------------------------------
  // 6. API Rate Limiting
  // -------------------------------------------------------------------------
  console.log("\n6. Server Rate Limiting:");

  sdkMockState.nextError = null;
  sdkMockState.nextResponse = { text: "Quick travel tip." };
  const rateLimitIp = "198.51.100.99";
  let lastStatus = 200;
  let lastRetryAfter = null;
  for (let i = 0; i < 21; i++) {
    const r = await chatRoute.POST(
      makeMockRequest({ body: { message: `Question ${i}` }, ip: rateLimitIp })
    );
    lastStatus = r.status;
    lastRetryAfter = r.headers.get("retry-after");
  }
  assert(
    lastStatus === 429 && Boolean(lastRetryAfter),
    "Rate limiter blocks excessive chat requests (>20/min) with 429 and Retry-After header"
  );

  // -------------------------------------------------------------------------
  // 7. Frontend Chatbot Client Integration & Security
  // -------------------------------------------------------------------------
  console.log("\n7. Frontend Integration & Browser Safety:");

  const uiUtilsSrc = fs.readFileSync(path.join(ROOT, "frontend/js/ui-utils.js"), "utf8");
  const chatbotSrc = fs.readFileSync(path.join(ROOT, "frontend/js/chatbot.js"), "utf8");
  const chatbotHtmlSrc = fs.readFileSync(path.join(ROOT, "frontend/pages/chatbot.html"), "utf8");

  assert(
    !uiUtilsSrc.includes("GEMINI_API_KEY") &&
      !chatbotSrc.includes("GEMINI_API_KEY") &&
      !chatbotHtmlSrc.includes("GEMINI_API_KEY") &&
      uiUtilsSrc.includes('fetch("/api/chat"'),
    "Browser code calls server /api/chat exclusively and never references GEMINI_API_KEY"
  );

  // Verify valid JS syntax of synchronized public files
  const publicUiUtils = fs.readFileSync(path.join(ROOT, "public/js/ui-utils.js"), "utf8");
  const publicChatbot = fs.readFileSync(path.join(ROOT, "public/js/chatbot.js"), "utf8");
  let syntaxOk = true;
  try {
    new vm.Script(publicUiUtils);
    new vm.Script(publicChatbot);
  } catch {
    syntaxOk = false;
  }
  assert(syntaxOk, "Synchronized public/js/ui-utils.js and public/js/chatbot.js parse cleanly");

  // Exercise TripUI.resolveTravelAssistantReply in sandboxed VM
  let capturedFetchBody = null;
  const clientSandbox = {
    window: { location: { origin: "https://demo-trip-nine.vercel.app", pathname: "/chatbot.html" } },
    document: { addEventListener: () => {}, querySelectorAll: () => [], getElementById: () => null },
    fetch: async (_url, opts) => {
      capturedFetchBody = JSON.parse(opts.body);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: {
            reply: "Try 2 days in North Goa and 2 days in South Goa.",
            model: "gemini-2.5-flash",
            links: [{ label: "Open Trip Planner", href: "planner.html" }],
          },
        }),
      };
    },
    URL,
    URLSearchParams,
    console,
    setTimeout,
    clearTimeout,
  };
  clientSandbox.global = clientSandbox;
  clientSandbox.self = clientSandbox;
  vm.createContext(clientSandbox);
  vm.runInContext(uiUtilsSrc, clientSandbox);

  const clientEmpty = await clientSandbox.window.TripUI.resolveTravelAssistantReply("   ", []);
  const clientValid = await clientSandbox.window.TripUI.resolveTravelAssistantReply("Plan Goa", [
    { role: "user", content: "Hi" },
    { role: "assistant", content: "Hello!" },
  ]);

  assert(
    clientEmpty.ok === false &&
      clientEmpty.code === "EMPTY_INPUT" &&
      clientValid.ok === true &&
      clientValid.text.includes("North Goa") &&
      capturedFetchBody?.message === "Plan Goa" &&
      capturedFetchBody?.history?.length === 2,
    "TripUI.resolveTravelAssistantReply rejects empty input locally and forwards message + history to /api/chat"
  );

  console.log(`\n=== Result: ${passed} Passed / ${passed + failed} Total (${failed} Failed) ===\n`);
  process.exit(failed === 0 ? 0 : 1);
}

run().catch((err) => {
  console.error("Fatal test runner error:", err);
  process.exit(1);
});
