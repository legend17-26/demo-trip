/**
 * TripPlanner 2.0 - Comprehensive Authentication Regression Test Suite
 * Path: scripts/test-auth-regression.js
 *
 * Tests real TypeScript auth modules, route handlers, Prisma runtime URL resolution,
 * Argon2id hashing/verification, session persistence/rotation/expiry/logout,
 * safe redirect validation, and frontend error handling.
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

function assert(cond, name, detail = "") {
  if (cond) {
    passed++;
    console.log(`  \x1b[32m✔ PASS\x1b[0m ${name}`);
  } else {
    failed++;
    console.error(`  \x1b[31m✖ FAIL\x1b[0m ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

// ---------------------------------------------------------------------------
// In-Memory Prisma Mock + TypeScript Module Loader (mirrors production imports)
// ---------------------------------------------------------------------------
const dbState = {
  users: new Map(),
  sessions: new Map(),
  failMode: null, // null | 'db_down' | 'schema_missing' | 'session_create_fail' | 'transient_p1017_once'
  disconnectCount: 0,
};

function resetDb() {
  dbState.users.clear();
  dbState.sessions.clear();
  dbState.failMode = null;
  dbState.disconnectCount = 0;
}

function maybeThrowDbFailure(op) {
  if (dbState.failMode === "transient_p1017_once") {
    dbState.failMode = null;
    const err = new Error("Server has closed the connection.");
    err.code = "P1017";
    throw err;
  }
  if (dbState.failMode === "db_down") {
    const err = new Error("Can't reach database server at `db.example.supabase.co:5432`");
    err.name = "PrismaClientInitializationError";
    err.errorCode = "P1001";
    throw err;
  }
  if (dbState.failMode === "schema_missing") {
    const err = new Error("The table `public.Users` does not exist in the current database.");
    err.code = "P2021";
    throw err;
  }
  if (dbState.failMode === "session_create_fail" && op === "session_create") {
    const err = new Error("Timed out fetching a new connection from the connection pool");
    err.code = "P2024";
    throw err;
  }
}

const mockPrisma = {
  $disconnect: async () => {
    dbState.disconnectCount++;
  },
  $queryRaw: async (strings) => {
    maybeThrowDbFailure("query");
    const sql = Array.isArray(strings) ? strings.join(" ") : String(strings || "");
    if (sql.includes("information_schema.tables")) {
      return [
        { table_name: "Users" },
        { table_name: "UserProfile" },
        { table_name: "Sessions" },
      ];
    }
    return [{ "?column?": 1 }];
  },
  users: {
    findUnique: async ({ where }) => {
      maybeThrowDbFailure("user_find");
      for (const u of dbState.users.values()) {
        if ((where.email && u.email === where.email) || (where.id && u.id === where.id)) {
          return { ...u };
        }
      }
      return null;
    },
    findFirst: async ({ where }) => {
      maybeThrowDbFailure("user_find");
      for (const u of dbState.users.values()) {
        if (where.username?.equals) {
          if (u.username.toLowerCase() === where.username.equals.toLowerCase()) {
            return { ...u };
          }
        }
        if (Array.isArray(where.OR)) {
          for (const cond of where.OR) {
            if (cond.email && u.email === cond.email) return { ...u };
            if (cond.username?.equals && u.username.toLowerCase() === cond.username.equals.toLowerCase()) {
              return { ...u };
            }
          }
        }
      }
      return null;
    },
    create: async ({ data }) => {
      maybeThrowDbFailure("user_create");
      if (data.sessions?.create) {
        maybeThrowDbFailure("session_create");
      }
      for (const u of dbState.users.values()) {
        if (u.email === data.email) {
          const e = new Error("Unique constraint failed on email");
          e.code = "P2002";
          e.meta = { target: ["email"] };
          throw e;
        }
        if (u.username.toLowerCase() === data.username.toLowerCase()) {
          const e = new Error("Unique constraint failed on username");
          e.code = "P2002";
          e.meta = { target: ["username"] };
          throw e;
        }
      }
      const id = crypto.randomUUID();
      const user = {
        id,
        fullName: data.fullName,
        username: data.username,
        email: data.email,
        passwordHash: data.passwordHash,
        createdAt: new Date(),
        updatedAt: new Date(),
        profile: data.profile?.create
          ? { id: crypto.randomUUID(), userId: id, ...data.profile.create }
          : null,
      };
      dbState.users.set(id, user);

      if (data.sessions?.create) {
        const s = data.sessions.create;
        const sess = {
          id: crypto.randomUUID(),
          userId: id,
          sessionTokenHash: s.sessionTokenHash,
          expiresAt: s.expiresAt,
          createdAt: new Date(),
          lastActiveAt: new Date(),
          userAgent: s.userAgent ?? null,
          ipAddress: s.ipAddress ?? null,
        };
        dbState.sessions.set(s.sessionTokenHash, sess);
      }

      return {
        id: user.id,
        fullName: user.fullName,
        username: user.username,
        email: user.email,
        createdAt: user.createdAt,
        profile: user.profile
          ? {
              profileImage: user.profile.profileImage,
              preferredCurrency: user.profile.preferredCurrency,
              travelPreference: user.profile.travelPreference,
              preferredTravelStyle: user.profile.preferredTravelStyle,
            }
          : null,
      };
    },
  },
  sessions: {
    create: async ({ data }) => {
      maybeThrowDbFailure("session_create");
      const sess = {
        id: crypto.randomUUID(),
        userId: data.userId,
        sessionTokenHash: data.sessionTokenHash,
        expiresAt: data.expiresAt,
        createdAt: new Date(),
        lastActiveAt: new Date(),
        userAgent: data.userAgent ?? null,
        ipAddress: data.ipAddress ?? null,
      };
      dbState.sessions.set(data.sessionTokenHash, sess);
      return sess;
    },
    findUnique: async ({ where }) => {
      maybeThrowDbFailure("session_find");
      const sess = dbState.sessions.get(where.sessionTokenHash);
      if (!sess) return null;
      const user = dbState.users.get(sess.userId);
      if (!user) return null;
      return { ...sess, user: { ...user } };
    },
    delete: async ({ where }) => {
      for (const [k, s] of dbState.sessions.entries()) {
        if (s.id === where.id) {
          dbState.sessions.delete(k);
          return s;
        }
      }
      return null;
    },
    deleteMany: async ({ where }) => {
      let count = 0;
      for (const [k, s] of dbState.sessions.entries()) {
        if (
          (where.sessionTokenHash && s.sessionTokenHash === where.sessionTokenHash) ||
          (where.userId && s.userId === where.userId)
        ) {
          dbState.sessions.delete(k);
          count++;
        }
      }
      return { count };
    },
    update: async ({ where, data }) => {
      for (const s of dbState.sessions.values()) {
        if (s.id === where.id) {
          Object.assign(s, data);
          return s;
        }
      }
      return null;
    },
  },
};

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

function makeMockRequest({ url = "https://demo-trip-nine.vercel.app/api/auth/register", method = "POST", body = null, rawBody = null, headers = {}, cookies = {} } = {}) {
  const hdrs = new Headers({
    "content-type": "application/json",
    "x-forwarded-proto": url.startsWith("https://") ? "https" : "http",
    host: new URL(url).host,
    ...headers,
  });
  if (Object.keys(cookies).length > 0 && !hdrs.has("cookie")) {
    hdrs.set("cookie", Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join("; "));
  }
  return {
    method,
    url,
    nextUrl: new URL(url),
    headers: hdrs,
    cookies: {
      get: (name) => (cookies[name] !== undefined ? { name, value: cookies[name] } : undefined),
    },
    json: async () => {
      if (rawBody !== null) return JSON.parse(rawBody);
      return body;
    },
  };
}

function extractSetCookies(res) {
  if (typeof res.headers.getSetCookie === "function") {
    return res.headers.getSetCookie();
  }
  const single = res.headers.get("set-cookie");
  return single ? [single] : [];
}

function extractTokenFromSetCookie(setCookies) {
  for (const sc of setCookies) {
    const m = sc.match(/tp_session=([^;]*)/);
    if (m) return m[1];
  }
  return null;
}

async function run() {
  console.log("\n=== TripPlanner 2.0 Authentication Regression Suite ===\n");

  // Configure valid test SESSION_SECRET and synthetic DATABASE_URL so checkDatabaseConnection exercises live query checks
  process.env.SESSION_SECRET = crypto.randomBytes(32).toString("hex");
  process.env.DATABASE_URL =
    "postgresql://postgres.testref:supersecretdbpw123@aws-0-us-east-1.pooler.supabase.com:6543/postgres?pgbouncer=true&sslmode=require";
  process.env.NODE_ENV = "test";

  // Load real prisma.ts (with @prisma/client mocked only for PrismaClient constructor)
  const prismaModuleReal = loadTsModule("lib/prisma.ts", {
    "@prisma/client": {
      PrismaClient: function MockPrismaCtor() {
        return mockPrisma;
      },
    },
  });

  // Override "@/lib/prisma" with real helpers + mockPrisma singleton for route tests
  const prismaOverride = {
    "@/lib/prisma": {
      ...prismaModuleReal,
      prisma: mockPrisma,
    },
  };

  const authLib = loadTsModule("lib/auth.ts", prismaOverride);
  const authGuard = loadTsModule("lib/authGuard.ts", prismaOverride);
  const profileSvc = loadTsModule("services/profileService.ts", prismaOverride);
  const healthRoute = loadTsModule("app/api/health/route.ts", prismaOverride);
  const registerRoute = loadTsModule("app/api/auth/register/route.ts", prismaOverride);
  const loginRoute = loadTsModule("app/api/auth/login/route.ts", prismaOverride);
  const meRoute = loadTsModule("app/api/auth/me/route.ts", prismaOverride);
  const logoutRoute = loadTsModule("app/api/auth/logout/route.ts", prismaOverride);

  // -------------------------------------------------------------------------
  // 1. Prisma Runtime URL Resolution & Error Classification
  // -------------------------------------------------------------------------
  console.log("1. Prisma Serverless URL Resolution & Error Classification:");

  const resolvedPreferDbUrl = prismaModuleReal.resolveRuntimeDatabaseUrl({
    DATABASE_URL: "postgresql://postgres.ref:pw@aws-0-ap-south-1.pooler.supabase.com:6543/postgres?connection_limit=1",
    DIRECT_URL: "postgresql://postgres:pw@db.ref.supabase.co:5432/postgres",
  });
  assert(
    resolvedPreferDbUrl &&
      resolvedPreferDbUrl.includes("pooler.supabase.com:6543") &&
      resolvedPreferDbUrl.includes("pgbouncer=true") &&
      resolvedPreferDbUrl.includes("sslmode=require") &&
      resolvedPreferDbUrl.includes("connection_limit=1"),
    "Prefers DATABASE_URL over DIRECT_URL, adds pgbouncer=true & sslmode=require, preserves connection_limit=1",
    resolvedPreferDbUrl
  );

  // Wrapping quotes stripped + serverless auto-sets connection_limit=1 on pooler
  const resolvedQuoted = prismaModuleReal.resolveRuntimeDatabaseConfig({
    VERCEL: "1",
    NODE_ENV: "production",
    DATABASE_URL: '"postgresql://postgres.ref:pw@aws-0-us-east-1.pooler.supabase.com:6543/postgres"',
  });
  assert(
    resolvedQuoted.url &&
      resolvedQuoted.summary.hadWrappingQuotes === true &&
      resolvedQuoted.summary.isSupabasePooler === true &&
      resolvedQuoted.url.includes("pgbouncer=true") &&
      resolvedQuoted.url.includes("connection_limit=1") &&
      resolvedQuoted.url.includes("sslmode=require"),
    "Strips accidental wrapping quotes and applies serverless pooler defaults (pgbouncer=true, connection_limit=1, sslmode=require)"
  );

  // Vercel IPv6 direct host automatically switches to IPv4 pooler if POSTGRES_PRISMA_URL is present
  const resolvedVercelFallback = prismaModuleReal.resolveRuntimeDatabaseConfig({
    VERCEL: "1",
    NODE_ENV: "production",
    DATABASE_URL: "postgresql://postgres:pw@db.myproj.supabase.co:5432/postgres",
    POSTGRES_PRISMA_URL: "postgresql://postgres.myproj:pw@aws-0-us-east-1.pooler.supabase.com:6543/postgres",
  });
  assert(
    resolvedVercelFallback.summary.envSource === "POSTGRES_PRISMA_URL" &&
      resolvedVercelFallback.summary.isSupabasePooler === true &&
      resolvedVercelFallback.summary.hasPoolerTenantUsername === true &&
      resolvedVercelFallback.summary.hasPassword === true &&
      resolvedVercelFallback.summary.passwordHasWrappingBrackets === false,
    "On Vercel, avoids IPv6-only Supabase direct host when an IPv4 pooler URL (POSTGRES_PRISMA_URL) is available"
  );

  // Detects accidental [password] brackets & missing pooler tenant prefix without exposing credentials
  const resolvedBracketed = prismaModuleReal.resolveRuntimeDatabaseConfig({
    DATABASE_URL: "postgresql://postgres:[MyActualPass]@aws-0-ap-south-1.pooler.supabase.com:6543/postgres",
  });
  assert(
    resolvedBracketed.summary.passwordHasWrappingBrackets === true &&
      resolvedBracketed.summary.hasPoolerTenantUsername === false &&
      resolvedBracketed.summary.hasPassword === true,
    "Detects accidental [password] brackets and plain postgres pooler username in configSummary"
  );

  const resolvedFallback = prismaModuleReal.resolveRuntimeDatabaseUrl({
    DATABASE_URL: "postgresql://postgres.[PROJECT-REF]:[YOUR-PASSWORD]@aws-0-us.pooler.supabase.com:6543/postgres",
    DIRECT_URL: "postgresql://postgres:pw@aws-0-us.pooler.supabase.com:5432/postgres",
  });
  assert(
    resolvedFallback && resolvedFallback.includes("pooler.supabase.com:5432") && resolvedFallback.includes("sslmode=require"),
    "Ignores placeholder DATABASE_URL and falls back cleanly",
    resolvedFallback
  );

  const resolvedNone = prismaModuleReal.resolveRuntimeDatabaseUrl({
    DATABASE_URL: "postgresql://postgres.[PROJECT-REF]:[YOUR-PASSWORD]@host:6543/postgres",
    DIRECT_URL: "",
  });
  assert(resolvedNone === undefined, "Returns undefined when only placeholder/empty URLs exist");

  const classifiedConn = prismaModuleReal.classifyDatabaseError({
    name: "PrismaClientInitializationError",
    errorCode: "P1001",
    message: "Can't reach database server at db.xyz.supabase.co:5432",
  });
  assert(
    classifiedConn && classifiedConn.statusCode === 503 && classifiedConn.category === "DB_UNREACHABLE",
    "Classifies Prisma P1001/InitializationError as 503 DB_UNREACHABLE"
  );

  const classifiedTenant = prismaModuleReal.classifyDatabaseError({
    name: "PrismaClientInitializationError",
    message: "FATAL: Tenant or user not found",
  });
  assert(
    classifiedTenant && classifiedTenant.statusCode === 503 && classifiedTenant.category === "DB_TENANT_NOT_FOUND",
    "Classifies Supabase 'Tenant or user not found' as 503 DB_TENANT_NOT_FOUND with remediation hint"
  );

  const classifiedSchema = prismaModuleReal.classifyDatabaseError({
    code: "P2021",
    message: "The table `public.Users` does not exist",
  });
  assert(
    classifiedSchema && classifiedSchema.statusCode === 503 && classifiedSchema.code === "DATABASE_SCHEMA_ERROR",
    "Classifies Prisma P2021 missing table as 503 DATABASE_SCHEMA_ERROR"
  );

  // -------------------------------------------------------------------------
  // 2. Signup Route Tests
  // -------------------------------------------------------------------------
  console.log("\n2. Signup Route & Atomic Session Creation:");
  resetDb();

  // 2a. Valid registration
  const regRes = await registerRoute.POST(
    makeMockRequest({
      url: "https://demo-trip-nine.vercel.app/api/auth/register",
      body: {
        name: "Priya Sharma",
        username: "priya_travel",
        email: "Priya@Example.com",
        password: "StrongPassword1",
        confirmPassword: "StrongPassword1",
      },
    })
  );
  const regJson = await regRes.json();
  const regCookies = extractSetCookies(regRes);
  const regToken = extractTokenFromSetCookie(regCookies);
  assert(
    regRes.status === 201 &&
      regJson.success === true &&
      regJson.data.user.email === "priya@example.com" &&
      !("passwordHash" in regJson.data.user) &&
      regCookies.length === 1 &&
      /HttpOnly/i.test(regCookies[0]) &&
      /Secure/i.test(regCookies[0]) &&
      /SameSite=Lax/i.test(regCookies[0]) &&
      /Path=\//i.test(regCookies[0]) &&
      Boolean(regToken && regToken.length === 64),
    "Valid signup creates user+session atomically, returns 201, omits passwordHash, sets single Secure HttpOnly cookie",
    `status=${regRes.status}, cookies=${regCookies.length}, raw=${regCookies[0]}`
  );

  // Verify stored password hash is real Argon2id (never plaintext)
  const storedUser = Array.from(dbState.users.values())[0];
  assert(
    storedUser.passwordHash.startsWith("$argon2id$") &&
      storedUser.passwordHash !== "StrongPassword1" &&
      (await authLib.verifyPassword("StrongPassword1", storedUser.passwordHash)) === true,
    "Stored password is a verified Argon2id hash (never plaintext)"
  );

  // 2b. Duplicate email
  const dupEmailRes = await registerRoute.POST(
    makeMockRequest({
      body: {
        name: "Another User",
        username: "another_user",
        email: "priya@example.com",
        password: "StrongPassword1",
        confirmPassword: "StrongPassword1",
      },
    })
  );
  const dupEmailJson = await dupEmailRes.json();
  assert(
    dupEmailRes.status === 409 && dupEmailJson.error?.code === "EMAIL_ALREADY_EXISTS",
    "Duplicate email returns 409 EMAIL_ALREADY_EXISTS"
  );

  // 2c. Duplicate username (case-insensitive)
  const dupUserRes = await registerRoute.POST(
    makeMockRequest({
      body: {
        name: "Another User",
        username: "PRIYA_TRAVEL",
        email: "other@example.com",
        password: "StrongPassword1",
        confirmPassword: "StrongPassword1",
      },
    })
  );
  const dupUserJson = await dupUserRes.json();
  assert(
    dupUserRes.status === 409 && dupUserJson.error?.code === "USERNAME_ALREADY_EXISTS",
    "Duplicate username (case-insensitive) returns 409 USERNAME_ALREADY_EXISTS"
  );

  // 2d. Invalid email
  const badEmailRes = await registerRoute.POST(
    makeMockRequest({
      body: {
        name: "Test User",
        username: "valid_user1",
        email: "not-an-email",
        password: "StrongPassword1",
        confirmPassword: "StrongPassword1",
      },
    })
  );
  const badEmailJson = await badEmailRes.json();
  assert(
    badEmailRes.status === 422 &&
      badEmailJson.error?.code === "VALIDATION_ERROR" &&
      badEmailJson.error?.details?.some((d) => d.path === "email"),
    "Invalid email returns 422 VALIDATION_ERROR with path=email"
  );

  // 2e. Weak password
  const weakPwRes = await registerRoute.POST(
    makeMockRequest({
      body: {
        name: "Test User",
        username: "valid_user2",
        email: "weak@example.com",
        password: "weak",
        confirmPassword: "weak",
      },
    })
  );
  assert(weakPwRes.status === 422, "Weak password returns 422 VALIDATION_ERROR");

  // 2f. Password mismatch
  const mismatchRes = await registerRoute.POST(
    makeMockRequest({
      body: {
        name: "Test User",
        username: "valid_user3",
        email: "mismatch@example.com",
        password: "StrongPassword1",
        confirmPassword: "DifferentPassword1",
      },
    })
  );
  const mismatchJson = await mismatchRes.json();
  assert(
    mismatchRes.status === 422 &&
      mismatchJson.error?.details?.some((d) => d.path === "confirmPassword"),
    "Password mismatch returns 422 VALIDATION_ERROR with path=confirmPassword"
  );

  // 2g. Database failure during signup
  dbState.failMode = "db_down";
  const dbFailRegRes = await registerRoute.POST(
    makeMockRequest({
      body: {
        name: "DB Fail User",
        username: "dbfail_user",
        email: "dbfail@example.com",
        password: "StrongPassword1",
        confirmPassword: "StrongPassword1",
      },
    })
  );
  const dbFailRegJson = await dbFailRegRes.json();
  assert(
    dbFailRegRes.status === 503 &&
      dbFailRegJson.error?.code === "DATABASE_UNAVAILABLE" &&
      !String(dbFailRegJson.error?.message).includes("supabase"),
    "Database failure returns 503 DATABASE_UNAVAILABLE with safe message (no host/SQL leak)"
  );
  dbState.failMode = null;

  // 2h. Session creation failure leaves zero orphaned user
  const usersBeforeSessFail = dbState.users.size;
  dbState.failMode = "session_create_fail";
  const sessFailRes = await registerRoute.POST(
    makeMockRequest({
      body: {
        name: "Session Fail",
        username: "sessfail_user",
        email: "sessfail@example.com",
        password: "StrongPassword1",
        confirmPassword: "StrongPassword1",
      },
    })
  );
  assert(
    sessFailRes.status === 503 && dbState.users.size === usersBeforeSessFail,
    "Session creation failure returns 503 and creates zero orphaned user record"
  );
  dbState.failMode = null;

  // 2i. Missing production SESSION_SECRET fails cleanly before creating user
  const prevNodeEnv = process.env.NODE_ENV;
  const prevSecret = process.env.SESSION_SECRET;
  process.env.NODE_ENV = "production";
  process.env.SESSION_SECRET = "replace-with-a-secure-random-64-character-hex-string";
  const prodSecretFailRes = await registerRoute.POST(
    makeMockRequest({
      body: {
        name: "Prod Config Test",
        username: "prod_config_u",
        email: "prodconfig@example.com",
        password: "StrongPassword1",
        confirmPassword: "StrongPassword1",
      },
    })
  );
  const prodSecretFailJson = await prodSecretFailRes.json();
  process.env.NODE_ENV = prevNodeEnv;
  process.env.SESSION_SECRET = prevSecret;
  assert(
    prodSecretFailRes.status === 503 &&
      prodSecretFailJson.error?.code === "AUTH_SERVICE_UNAVAILABLE" &&
      !String(prodSecretFailJson.error?.message).includes("SESSION_SECRET") &&
      dbState.users.size === usersBeforeSessFail,
    "Placeholder/missing SESSION_SECRET in production returns 503 AUTH_SERVICE_UNAVAILABLE without leaking env name or creating user"
  );

  // -------------------------------------------------------------------------
  // 3. Login Route Tests
  // -------------------------------------------------------------------------
  console.log("\n3. Login Route, Argon2id Verification & Cookie Security:");

  // 3a. Valid login by username (case-insensitive) + rotates prior session cookie
  const loginRes = await loginRoute.POST(
    makeMockRequest({
      url: "https://demo-trip-nine.vercel.app/api/auth/login",
      body: { emailOrUsername: "PRIYA_TRAVEL", password: "StrongPassword1" },
      cookies: { tp_session: regToken },
    })
  );
  const loginJson = await loginRes.json();
  const loginCookies = extractSetCookies(loginRes);
  const loginToken = extractTokenFromSetCookie(loginCookies);
  assert(
    loginRes.status === 200 &&
      loginJson.success === true &&
      loginCookies.length === 1 &&
      /HttpOnly/i.test(loginCookies[0]) &&
      /Secure/i.test(loginCookies[0]) &&
      /SameSite=Lax/i.test(loginCookies[0]) &&
      Boolean(loginToken && loginToken !== regToken) &&
      dbState.sessions.size === 1,
    "Valid login succeeds, sets single Secure HttpOnly cookie, and rotates prior session (no duplicate session)",
    `status=${loginRes.status}, cookies=${loginCookies.length}, sessions=${dbState.sessions.size}, raw=${loginCookies[0]}`
  );

  // 3b. Localhost HTTP cookie omits Secure flag so local browser accepts cookie
  const localLoginRes = await loginRoute.POST(
    makeMockRequest({
      url: "http://localhost:3000/api/auth/login",
      body: { emailOrUsername: "priya@example.com", password: "StrongPassword1" },
      cookies: { tp_session: loginToken },
    })
  );
  const localCookies = extractSetCookies(localLoginRes);
  const activeToken = extractTokenFromSetCookie(localCookies);
  assert(
    localLoginRes.status === 200 &&
      localCookies.length === 1 &&
      localCookies[0].includes("HttpOnly") &&
      !localCookies[0].includes("Secure"),
    "Localhost HTTP login omits Secure flag while preserving HttpOnly & SameSite=Lax"
  );

  // 3c. Incorrect password
  const badPwLogin = await loginRoute.POST(
    makeMockRequest({
      body: { emailOrUsername: "priya@example.com", password: "WrongPassword1" },
    })
  );
  const badPwJson = await badPwLogin.json();
  assert(
    badPwLogin.status === 401 && badPwJson.error?.code === "INVALID_CREDENTIALS",
    "Incorrect password returns 401 INVALID_CREDENTIALS"
  );

  // 3d. Unknown account
  const unknownLogin = await loginRoute.POST(
    makeMockRequest({
      body: { emailOrUsername: "nobody@example.com", password: "StrongPassword1" },
    })
  );
  assert(unknownLogin.status === 401, "Unknown account returns 401 INVALID_CREDENTIALS");

  // 3e. Malformed JSON / empty request
  const badJsonLogin = await loginRoute.POST(
    makeMockRequest({ rawBody: "{not-json" })
  );
  const emptyLogin = await loginRoute.POST(
    makeMockRequest({ body: { emailOrUsername: "", password: "" } })
  );
  assert(
    badJsonLogin.status === 400 && emptyLogin.status === 422,
    "Invalid JSON returns 400 and missing login fields return 422"
  );

  // -------------------------------------------------------------------------
  // 4. Session Persistence, Expiration & Logout
  // -------------------------------------------------------------------------
  console.log("\n4. Session Persistence, Expiration & Logout:");

  // 4a. Authenticated request & persistence across repeated calls
  const me1 = await meRoute.GET(
    makeMockRequest({ method: "GET", url: "https://demo-trip-nine.vercel.app/api/auth/me", cookies: { tp_session: activeToken } })
  );
  const me2 = await meRoute.GET(
    makeMockRequest({ method: "GET", url: "https://demo-trip-nine.vercel.app/api/auth/me", cookies: { tp_session: activeToken } })
  );
  const me1Json = await me1.json();
  assert(
    me1.status === 200 && me2.status === 200 && me1Json.data?.user?.username === "priya_travel",
    "Authenticated /api/auth/me persists cleanly across repeated requests"
  );

  // 4b. Unauthenticated request
  const meUnauth = await meRoute.GET(makeMockRequest({ method: "GET", url: "https://demo-trip-nine.vercel.app/api/auth/me" }));
  assert(meUnauth.status === 401, "Unauthenticated /api/auth/me returns 401");

  // 4c. Expired session rejected AND clears stale cookie
  const expiredToken = authLib.generateSessionToken();
  const expiredHash = authLib.hashSessionToken(expiredToken);
  dbState.sessions.set(expiredHash, {
    id: crypto.randomUUID(),
    userId: storedUser.id,
    sessionTokenHash: expiredHash,
    expiresAt: new Date(Date.now() - 60_000),
    lastActiveAt: new Date(Date.now() - 120_000),
  });
  const meExpired = await meRoute.GET(
    makeMockRequest({ method: "GET", url: "https://demo-trip-nine.vercel.app/api/auth/me", cookies: { tp_session: expiredToken } })
  );
  const expiredCookies = extractSetCookies(meExpired);
  assert(
    meExpired.status === 401 &&
      expiredCookies.length === 1 &&
      expiredCookies[0].includes("Max-Age=0"),
    "Expired session returns 401 and emits clearing cookie (Max-Age=0)"
  );

  // 4d. Protected API access (requireAuth) + User ownership verification
  const authedCtx = await authGuard.requireAuth(
    makeMockRequest({ method: "GET", url: "https://demo-trip-nine.vercel.app/api/trips", cookies: { tp_session: activeToken } })
  );
  let unauthBlocked = false;
  try {
    await authGuard.requireAuth(makeMockRequest({ method: "GET", url: "https://demo-trip-nine.vercel.app/api/trips" }));
  } catch (e) {
    unauthBlocked = e.statusCode === 401;
  }
  let ownershipBlocked = false;
  try {
    profileSvc.verifyOwnership("other-user-id", authedCtx.user.id);
  } catch (e) {
    ownershipBlocked = e.statusCode === 403;
  }
  assert(
    authedCtx.user.id === storedUser.id && unauthBlocked && ownershipBlocked,
    "Protected API guard allows authenticated owner, blocks unauthenticated (401), and blocks cross-user access (403)"
  );

  // 4e. Database transient P1017 recovery + /api/health safe diagnostics
  dbState.failMode = "transient_p1017_once";
  const meRecovered = await meRoute.GET(
    makeMockRequest({ method: "GET", url: "https://demo-trip-nine.vercel.app/api/auth/me", cookies: { tp_session: activeToken } })
  );
  assert(
    meRecovered.status === 200 && dbState.disconnectCount >= 1,
    "Automatically reconnects and recovers from transient P1017 closed-connection errors"
  );

  // /api/health returns 503 when DB is down (without exposing secrets) and 200 after DB recovery
  dbState.failMode = "db_down";
  const healthDown = await healthRoute.GET(makeMockRequest({ method: "GET", url: "https://demo-trip-nine.vercel.app/api/health" }));
  const healthDownText = await healthDown.text();
  const healthDownJson = JSON.parse(healthDownText);
  dbState.failMode = null;
  assert(
    healthDown.status === 503 &&
      healthDownJson.database.connected === false &&
      healthDownJson.database.diagnosticCategory === "DB_UNREACHABLE" &&
      Boolean(healthDownJson.requestId) &&
      !healthDownText.includes(process.env.SESSION_SECRET) &&
      !healthDownText.includes("supersecretdbpw123") &&
      !healthDownText.includes("testref"),
    "/api/health returns 503 with requestId and safe diagnostics when DB is unavailable (zero secrets/URLs leaked)"
  );

  const healthUp = await healthRoute.GET(makeMockRequest({ method: "GET", url: "https://demo-trip-nine.vercel.app/api/health" }));
  const healthUpText = await healthUp.text();
  const healthUpJson = JSON.parse(healthUpText);
  assert(
    healthUp.status === 200 &&
      healthUpJson.status === "TripPlanner 2.0 Backend Online" &&
      healthUpJson.database.connected === true &&
      healthUpJson.database.prismaInitialized === true &&
      healthUpJson.database.tablesVerified === true &&
      healthUpJson.auth.sessionConfigured === true &&
      !healthUpText.includes(process.env.SESSION_SECRET) &&
      !healthUpText.includes("supersecretdbpw123"),
    "/api/health recovers to 200 with connected=true, prismaInitialized=true, tablesVerified=true (zero secrets leaked)"
  );

  // 4f. Logout revokes active session and subsequent /api/auth/me returns 401
  const logoutRes = await logoutRoute.POST(
    makeMockRequest({ url: "https://demo-trip-nine.vercel.app/api/auth/logout", cookies: { tp_session: activeToken } })
  );
  const logoutCookies = extractSetCookies(logoutRes);
  const meAfterLogout = await meRoute.GET(
    makeMockRequest({ method: "GET", url: "https://demo-trip-nine.vercel.app/api/auth/me", cookies: { tp_session: activeToken } })
  );
  assert(
    logoutRes.status === 200 &&
      logoutCookies.length === 1 &&
      logoutCookies[0].includes("Max-Age=0") &&
      meAfterLogout.status === 401,
    "Logout revokes session, emits single clearing cookie, and invalidates subsequent /api/auth/me"
  );

  // -------------------------------------------------------------------------
  // 5. Redirect Validation & Frontend Error Mapping (Real frontend/js modules)
  // -------------------------------------------------------------------------
  console.log("\n5. Frontend Redirect Security & Error Handling:");

  const uiUtilsCode = fs.readFileSync(path.join(ROOT, "frontend/js/ui-utils.js"), "utf8");
  const authJsCode = fs.readFileSync(path.join(ROOT, "frontend/js/auth.js"), "utf8");

  const sandbox = {
    window: { location: { origin: "https://demo-trip-nine.vercel.app", search: "", href: "https://demo-trip-nine.vercel.app/login.html", pathname: "/login.html" }, history: { replaceState: () => {} } },
    document: { addEventListener: () => {}, querySelectorAll: () => [], getElementById: () => null },
    URL,
    URLSearchParams,
    console,
    setTimeout,
    clearTimeout,
  };
  sandbox.global = sandbox;
  sandbox.self = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(uiUtilsCode, sandbox);
  vm.runInContext(authJsCode, sandbox);

  const getSafeRedirect = sandbox.window.TripUI.getSafeRedirect;
  assert(getSafeRedirect("planner.html") === "planner.html", "Allows planner.html redirect");
  assert(getSafeRedirect("/planner.html") === "planner.html", "Normalizes /planner.html redirect");
  assert(getSafeRedirect(null) === "profile.html", "Defaults to profile.html when redirect is missing");

  const complexPlannerUrl = "planner.html?dest=La%20Classic&hotelName=La%20Classic&hotelLat=12.8012&hotelLon=77.7012&hotelWebsite=https%3A%2F%2Flaclassic.in";
  assert(
    getSafeRedirect(complexPlannerUrl) === complexPlannerUrl,
    "Preserves valid planner query parameters including URL-encoded spaces and hotel metadata",
    getSafeRedirect(complexPlannerUrl)
  );

  const unsafeRedirects = [
    "https://evil.com/phish",
    "HTTP://evil.com/phish",
    "HTTPS://evil.com",
    "//evil.com",
    "///evil.com",
    "/\\evil.com",
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "../secret.html",
    "planner.html/../../etc/passwd",
    "login.html?redirect=planner.html",
    "https://demo-trip-nine.vercel.app.evil.com/planner.html",
  ];
  for (const bad of unsafeRedirects) {
    assert(
      getSafeRedirect(bad) === "profile.html",
      `Rejects unsafe redirect: ${bad}`,
      `got ${getSafeRedirect(bad)}`
    );
  }

  // Test frontend error mapper never leaks internal/SQL terms
  const resolveErr = sandbox.resolveUserFriendlyAuthError;
  assert(
    resolveErr(503, { error: { code: "DATABASE_UNAVAILABLE", message: "Database temporarily unavailable." } }, "signup")
      .toLowerCase()
      .includes("database temporarily unavailable"),
    "Frontend maps DATABASE_UNAVAILABLE cleanly"
  );
  assert(
    resolveErr(503, { error: { code: "AUTH_SERVICE_UNAVAILABLE", message: "Authentication service temporarily unavailable." } }, "signup")
      .toLowerCase()
      .includes("authentication service temporarily unavailable"),
    "Frontend maps AUTH_SERVICE_UNAVAILABLE cleanly"
  );
  assert(
    resolveErr(502, null, "signup")
      .toLowerCase()
      .includes("authentication service temporarily unavailable"),
    "Frontend handles non-JSON 502/500 gateway responses safely"
  );
  assert(
    resolveErr(409, { error: { code: "EMAIL_ALREADY_EXISTS" } }, "signup")
      .toLowerCase()
      .includes("email is already registered"),
    "Frontend maps EMAIL_ALREADY_EXISTS cleanly"
  );
  assert(
    resolveErr(409, { error: { code: "USERNAME_ALREADY_EXISTS" } }, "signup")
      .toLowerCase()
      .includes("username is already taken"),
    "Frontend maps USERNAME_ALREADY_EXISTS cleanly"
  );

  // Summary
  console.log(`\n=== Result: ${passed} Passed / ${passed + failed} Total (${failed} Failed) ===\n`);
  process.exit(failed === 0 ? 0 : 1);
}

run().catch((err) => {
  console.error("Fatal test runner error:", err);
  process.exit(1);
});
