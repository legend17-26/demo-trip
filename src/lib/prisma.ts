import { PrismaClient } from "@prisma/client";

declare global {
  // eslint-disable-next-line no-var
  var globalPrisma: PrismaClient | undefined;
}

export type DatabaseErrorCategory =
  | "MISSING_CONFIGURATION"
  | "DB_AUTH_FAILED"
  | "DB_TENANT_NOT_FOUND"
  | "DB_UNREACHABLE"
  | "DB_TIMEOUT"
  | "DB_TLS_ERROR"
  | "DB_INVALID_URL"
  | "DB_POOL_EXHAUSTED"
  | "DB_PREPARED_STATEMENT_ERROR"
  | "DB_CONNECTION_CLOSED"
  | "DB_ENGINE_ERROR"
  | "DATABASE_SCHEMA_ERROR"
  | "UNIQUE_CONSTRAINT"
  | "DATABASE_UNAVAILABLE"
  | "UNKNOWN";

export interface ClassifiedDatabaseError {
  category: DatabaseErrorCategory;
  code: string;
  statusCode: number;
  userMessage: string;
  remediationHint?: string;
  prismaCode?: string;
}

export interface DatabaseConfigSummary {
  envSource:
    | "DATABASE_URL"
    | "POSTGRES_PRISMA_URL"
    | "POSTGRES_URL"
    | "DIRECT_URL"
    | "POSTGRES_URL_NON_POOLING"
    | "NONE";
  configured: boolean;
  isSupabasePooler: boolean;
  isSupabaseDirectHost: boolean;
  port: "6543" | "5432" | "other" | null;
  hasPgBouncerParam: boolean;
  hasSslMode: boolean;
  hasConnectionLimit: boolean;
  hadWrappingQuotes: boolean;
  urlParseable: boolean;
  hasPoolerTenantUsername: boolean;
  hasPassword: boolean;
  passwordHasWrappingBrackets: boolean;
}

interface CandidateUrl {
  source: Exclude<DatabaseConfigSummary["envSource"], "NONE">;
  raw: string;
  stripped: string;
  hadWrappingQuotes: boolean;
  isPooler: boolean;
  isSupabaseDirect: boolean;
  urlParseable: boolean;
}

function stripWrappingQuotes(raw: string): { value: string; hadQuotes: boolean } {
  const trimmed = raw.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return { value: trimmed.slice(1, -1).trim(), hadQuotes: true };
  }
  return { value: trimmed, hadQuotes: false };
}

function isPlaceholderDatabaseUrl(url: string | undefined): boolean {
  if (!url) return true;
  const { value } = stripWrappingQuotes(url);
  if (!value) return true;
  return (
    value.includes("[PROJECT-REF]") ||
    value.includes("[YOUR-PASSWORD]") ||
    value.includes("replace-with-")
  );
}

function inspectCandidate(
  source: Exclude<DatabaseConfigSummary["envSource"], "NONE">,
  raw: string | undefined
): CandidateUrl | null {
  if (!raw || isPlaceholderDatabaseUrl(raw)) return null;
  const { value: stripped, hadQuotes } = stripWrappingQuotes(raw);
  try {
    const parsed = new URL(stripped);
    const hostname = parsed.hostname.toLowerCase();
    const isPooler =
      hostname.includes("pooler.supabase.com") ||
      parsed.port === "6543" ||
      parsed.searchParams.get("pgbouncer") === "true";
    const isSupabaseDirect =
      hostname.startsWith("db.") && hostname.endsWith(".supabase.co");
    return {
      source,
      raw,
      stripped,
      hadWrappingQuotes: hadQuotes,
      isPooler,
      isSupabaseDirect,
      urlParseable: true,
    };
  } catch {
    return {
      source,
      raw,
      stripped,
      hadWrappingQuotes: hadQuotes,
      isPooler: false,
      isSupabaseDirect: false,
      urlParseable: false,
    };
  }
}

/**
 * Resolves the safest PostgreSQL runtime URL and non-sensitive structural diagnostics
 * for Next.js / Vercel serverless execution.
 *
 * CRITICAL:
 * - Strips accidental wrapping quotes pasted into Vercel Environment Variables.
 * - Supports standard DATABASE_URL plus Vercel-Supabase Integration variables
 *   (POSTGRES_PRISMA_URL, POSTGRES_URL) before falling back to DIRECT_URL.
 * - On Vercel/production serverless, if DATABASE_URL points to an IPv6-only Supabase
 *   direct host (db.<ref>.supabase.co) and a pooler URL is configured in another env var,
 *   automatically prefers the IPv4-compatible pooler URL.
 * - Ensures pgbouncer=true, sslmode=require, connection_limit=1 (when unset on serverless
 *   pooler URLs), and connect_timeout=15.
 */
export function resolveRuntimeDatabaseConfig(
  env: Record<string, string | undefined> = process.env
): { url: string | undefined; summary: DatabaseConfigSummary } {
  const orderedSources: Array<Exclude<DatabaseConfigSummary["envSource"], "NONE">> = [
    "DATABASE_URL",
    "POSTGRES_PRISMA_URL",
    "POSTGRES_URL",
    "DIRECT_URL",
    "POSTGRES_URL_NON_POOLING",
  ];

  const candidates = orderedSources
    .map((src) => inspectCandidate(src, env[src]))
    .filter((c): c is CandidateUrl => c !== null);

  if (candidates.length === 0) {
    return {
      url: undefined,
      summary: {
        envSource: "NONE",
        configured: false,
        isSupabasePooler: false,
        isSupabaseDirectHost: false,
        port: null,
        hasPgBouncerParam: false,
        hasSslMode: false,
        hasConnectionLimit: false,
        hadWrappingQuotes: false,
        urlParseable: false,
        hasPoolerTenantUsername: false,
        hasPassword: false,
        passwordHasWrappingBrackets: false,
      },
    };
  }

  const isServerlessProd = env.VERCEL === "1" || env.NODE_ENV === "production";
  let chosen = candidates[0];

  // On Vercel/production, avoid IPv6-only Supabase direct host if an IPv4 pooler URL is also present
  if (isServerlessProd && chosen.isSupabaseDirect) {
    const poolerCandidate = candidates.find((c) => c.isPooler && c.urlParseable);
    if (poolerCandidate) {
      chosen = poolerCandidate;
    }
  }

  if (!chosen.urlParseable) {
    return {
      url: chosen.stripped,
      summary: {
        envSource: chosen.source,
        configured: true,
        isSupabasePooler: false,
        isSupabaseDirectHost: false,
        port: null,
        hasPgBouncerParam: false,
        hasSslMode: false,
        hasConnectionLimit: false,
        hadWrappingQuotes: chosen.hadWrappingQuotes,
        urlParseable: false,
        hasPoolerTenantUsername: false,
        hasPassword: false,
        passwordHasWrappingBrackets: false,
      },
    };
  }

  const parsed = new URL(chosen.stripped);
  const hostname = parsed.hostname.toLowerCase();
  const isLocalHost =
    hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
  const isSupabasePooler =
    hostname.includes("pooler.supabase.com") || parsed.port === "6543";
  const isSupabaseDirectHost =
    hostname.startsWith("db.") && hostname.endsWith(".supabase.co");

  if (parsed.port === "6543" && !parsed.searchParams.has("pgbouncer")) {
    parsed.searchParams.set("pgbouncer", "true");
  }

  if ((isSupabasePooler || hostname.endsWith(".supabase.co")) && !isLocalHost) {
    if (!parsed.searchParams.has("sslmode")) {
      parsed.searchParams.set("sslmode", "require");
    }
    if (isServerlessProd && isSupabasePooler && !parsed.searchParams.has("connection_limit")) {
      parsed.searchParams.set("connection_limit", "1");
    }
    if (!parsed.searchParams.has("connect_timeout")) {
      parsed.searchParams.set("connect_timeout", "15");
    }
  }

  const normalizedPort: DatabaseConfigSummary["port"] =
    parsed.port === "6543"
      ? "6543"
      : parsed.port === "5432" || parsed.port === ""
        ? "5432"
        : "other";

  const usernameParts = parsed.username.split(".");
  const hasPoolerTenantUsername =
    usernameParts.length >= 2 &&
    usernameParts[0].length > 0 &&
    usernameParts.slice(1).join(".").length > 0;
  const hasPassword = parsed.password.length > 0;
  const lowerPassword = parsed.password.toLowerCase();
  const passwordHasWrappingBrackets =
    (lowerPassword.startsWith("%5b") && lowerPassword.endsWith("%5d")) ||
    (parsed.password.startsWith("[") && parsed.password.endsWith("]"));

  return {
    url: parsed.toString(),
    summary: {
      envSource: chosen.source,
      configured: true,
      isSupabasePooler,
      isSupabaseDirectHost,
      port: normalizedPort,
      hasPgBouncerParam: parsed.searchParams.get("pgbouncer") === "true",
      hasSslMode: parsed.searchParams.has("sslmode"),
      hasConnectionLimit: parsed.searchParams.has("connection_limit"),
      hadWrappingQuotes: chosen.hadWrappingQuotes,
      urlParseable: true,
      hasPoolerTenantUsername,
      hasPassword,
      passwordHasWrappingBrackets,
    },
  };
}

export function resolveRuntimeDatabaseUrl(
  env: Record<string, string | undefined> = process.env
): string | undefined {
  return resolveRuntimeDatabaseConfig(env).url;
}

/**
 * Classifies Prisma / PostgreSQL failures into granular, safe diagnostic categories
 * without ever exposing SQL queries, connection strings, hostnames, or credentials.
 */
export function classifyDatabaseError(err: unknown): ClassifiedDatabaseError | null {
  if (!err || typeof err !== "object") return null;

  const errorObj = err as {
    name?: string;
    code?: string;
    message?: string;
    errorCode?: string;
  };
  const name = errorObj.name || "";
  const prismaCode =
    typeof errorObj.code === "string"
      ? errorObj.code
      : typeof errorObj.errorCode === "string"
        ? errorObj.errorCode
        : undefined;
  const msg = typeof errorObj.message === "string" ? errorObj.message : "";
  const lower = msg.toLowerCase();

  if (prismaCode === "P2002") {
    return {
      category: "UNIQUE_CONSTRAINT",
      code: "CONFLICT",
      statusCode: 409,
      userMessage: "A record with these details already exists.",
      prismaCode,
    };
  }

  if (prismaCode === "P2021" || prismaCode === "P2022") {
    return {
      category: "DATABASE_SCHEMA_ERROR",
      code: "DATABASE_SCHEMA_ERROR",
      statusCode: 503,
      userMessage: "Database service is not ready. Please try again later.",
      remediationHint:
        "Required database tables are missing. Run `npx prisma migrate deploy` against the production Supabase database.",
      prismaCode,
    };
  }

  if (
    lower.includes("environment variable not found: database_url") ||
    lower.includes("environment variable not found")
  ) {
    return {
      category: "MISSING_CONFIGURATION",
      code: "DATABASE_UNAVAILABLE",
      statusCode: 503,
      userMessage: "Database temporarily unavailable. Please try again shortly.",
      remediationHint:
        "Configure DATABASE_URL in Vercel Environment Variables using the Supabase Transaction Pooler URI (port 6543).",
      prismaCode,
    };
  }

  if (
    prismaCode === "P1013" ||
    lower.includes("the url must start with the protocol") ||
    lower.includes("error validating datasource") ||
    lower.includes("invalid database string")
  ) {
    return {
      category: "DB_INVALID_URL",
      code: "DATABASE_UNAVAILABLE",
      statusCode: 503,
      userMessage: "Database temporarily unavailable. Please try again shortly.",
      remediationHint:
        "DATABASE_URL is malformed. Remove surrounding quotes and URL-encode special password characters.",
      prismaCode,
    };
  }

  if (lower.includes("tenant or user not found")) {
    return {
      category: "DB_TENANT_NOT_FOUND",
      code: "DATABASE_UNAVAILABLE",
      statusCode: 503,
      userMessage: "Database temporarily unavailable. Please try again shortly.",
      remediationHint:
        "Supabase Pooler requires username format `postgres.<PROJECT-REF>` (not plain `postgres`) and the exact project pooler region host.",
      prismaCode,
    };
  }

  if (
    prismaCode === "P1000" ||
    lower.includes("authentication failed") ||
    lower.includes("password authentication failed")
  ) {
    return {
      category: "DB_AUTH_FAILED",
      code: "DATABASE_UNAVAILABLE",
      statusCode: 503,
      userMessage: "Database temporarily unavailable. Please try again shortly.",
      remediationHint:
        "Database credentials were rejected. Re-copy the Transaction Pooler URI from Supabase and URL-encode special characters in the password.",
      prismaCode,
    };
  }

  if (
    lower.includes("prepared statement") &&
    (lower.includes("already exists") || lower.includes("does not exist"))
  ) {
    return {
      category: "DB_PREPARED_STATEMENT_ERROR",
      code: "DATABASE_UNAVAILABLE",
      statusCode: 503,
      userMessage: "Database temporarily unavailable. Please try again shortly.",
      remediationHint:
        "Ensure `pgbouncer=true` is included on the Supabase Transaction Pooler DATABASE_URL.",
      prismaCode,
    };
  }

  if (
    prismaCode === "P2024" ||
    lower.includes("maxclientinsessionmode") ||
    lower.includes("too many clients") ||
    lower.includes("timed out fetching a new connection from the connection pool")
  ) {
    return {
      category: "DB_POOL_EXHAUSTED",
      code: "DATABASE_UNAVAILABLE",
      statusCode: 503,
      userMessage: "Database temporarily unavailable. Please try again shortly.",
      remediationHint:
        "Use the Supabase Transaction Pooler (port 6543) with `pgbouncer=true&connection_limit=1` in Vercel.",
      prismaCode,
    };
  }

  if (
    prismaCode === "P1011" ||
    lower.includes("tls") ||
    lower.includes("ssl") ||
    lower.includes("certificate")
  ) {
    return {
      category: "DB_TLS_ERROR",
      code: "DATABASE_UNAVAILABLE",
      statusCode: 503,
      userMessage: "Database temporarily unavailable. Please try again shortly.",
      remediationHint: "Ensure `sslmode=require` is set on DATABASE_URL.",
      prismaCode,
    };
  }

  if (
    lower.includes("libquery_engine") ||
    lower.includes("prisma client did not initialize") ||
    lower.includes("could not find query engine")
  ) {
    return {
      category: "DB_ENGINE_ERROR",
      code: "DATABASE_UNAVAILABLE",
      statusCode: 503,
      userMessage: "Database temporarily unavailable. Please try again shortly.",
      remediationHint:
        "Prisma Client engine was not generated for the target runtime. Ensure `prisma generate` runs in the Vercel build script.",
      prismaCode,
    };
  }

  if (
    prismaCode === "P1002" ||
    prismaCode === "P1008" ||
    lower.includes("etimedout") ||
    lower.includes("timed out")
  ) {
    return {
      category: "DB_TIMEOUT",
      code: "DATABASE_UNAVAILABLE",
      statusCode: 503,
      userMessage: "Database temporarily unavailable. Please try again shortly.",
      remediationHint:
        "Connection to Supabase timed out. Check if the Supabase project is paused or unreachable from Vercel.",
      prismaCode,
    };
  }

  if (prismaCode === "P1017" || lower.includes("server closed the connection")) {
    return {
      category: "DB_CONNECTION_CLOSED",
      code: "DATABASE_UNAVAILABLE",
      statusCode: 503,
      userMessage: "Database temporarily unavailable. Please try again shortly.",
      remediationHint:
        "Supabase closed an idle connection. Verify Transaction Pooler (`port 6543`, `pgbouncer=true`) is configured.",
      prismaCode,
    };
  }

  if (
    prismaCode === "P1001" ||
    prismaCode === "P1003" ||
    lower.includes("can't reach database server") ||
    lower.includes("econnrefused") ||
    lower.includes("enotfound") ||
    lower.includes("circuit breaker")
  ) {
    return {
      category: "DB_UNREACHABLE",
      code: "DATABASE_UNAVAILABLE",
      statusCode: 503,
      userMessage: "Database temporarily unavailable. Please try again shortly.",
      remediationHint:
        "Database server is unreachable. Confirm the Supabase project is active (not paused) and DATABASE_URL uses the IPv4 Supabase Pooler (`pooler.supabase.com:6543`), not IPv6-only `db.<ref>.supabase.co:5432`.",
      prismaCode,
    };
  }

  if (
    name === "PrismaClientInitializationError" ||
    name === "PrismaClientRustPanicError" ||
    name === "PrismaClientUnknownRequestError"
  ) {
    return {
      category: "DATABASE_UNAVAILABLE",
      code: "DATABASE_UNAVAILABLE",
      statusCode: 503,
      userMessage: "Database temporarily unavailable. Please try again shortly.",
      remediationHint:
        "Check Vercel Runtime Logs for the sanitized Prisma initialization error and verify Supabase DATABASE_URL.",
      prismaCode,
    };
  }

  return null;
}

const resolvedDbConfig = resolveRuntimeDatabaseConfig();
const dbUrl = resolvedDbConfig.url;

export function getDatabaseConfigSummary(): DatabaseConfigSummary {
  return resolvedDbConfig.summary;
}

export const prisma =
  global.globalPrisma ||
  new PrismaClient({
    datasources: dbUrl ? { db: { url: dbUrl } } : undefined,
    transactionOptions: {
      maxWait: 15000,
      timeout: 30000,
    },
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"],
  });

global.globalPrisma = prisma;

/**
 * Executes a Prisma operation with one automatic reconnect retry on transient
 * P1017 ("Server closed the connection") errors common with idle serverless pools.
 */
export async function withTransientDbRetry<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (err: unknown) {
    const classified = classifyDatabaseError(err);
    if (classified?.category === "DB_CONNECTION_CLOSED") {
      try {
        await prisma.$disconnect();
      } catch {
        // Ignore disconnect cleanup error
      }
      return await operation();
    }
    throw err;
  }
}

const REQUIRED_AUTH_TABLES = ["Users", "UserProfile", "Sessions"];

/**
 * Helper to test live database connection health and core auth schema readiness.
 */
export async function checkDatabaseConnection(): Promise<{
  connected: boolean;
  prismaInitialized: boolean;
  tablesVerified: boolean | null;
  missingTablesCount: number | null;
  latencyMs?: number;
  error?: string;
  errorCode?: string;
  diagnosticCategory?: DatabaseErrorCategory;
  remediationHint?: string;
}> {
  if (!dbUrl) {
    return {
      connected: false,
      prismaInitialized: false,
      tablesVerified: null,
      missingTablesCount: null,
      error: "DATABASE_URL is not configured",
      errorCode: "MISSING_CONFIGURATION",
      diagnosticCategory: "MISSING_CONFIGURATION",
      remediationHint:
        "Configure DATABASE_URL in Vercel Environment Variables using the Supabase Transaction Pooler URI (port 6543).",
    };
  }

  const start = Date.now();
  try {
    await withTransientDbRetry(() => prisma.$queryRaw`SELECT 1`);
    const latencyMs = Date.now() - start;

    let tablesVerified: boolean | null = null;
    let missingTablesCount: number | null = null;
    try {
      const rows = (await prisma.$queryRaw`
        SELECT table_name
        FROM information_schema.tables
        WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
      `) as Array<{ table_name: string }>;
      const existing = new Set(rows.map((r) => r.table_name));
      const missing = REQUIRED_AUTH_TABLES.filter((t) => !existing.has(t));
      missingTablesCount = missing.length;
      tablesVerified = missing.length === 0;
    } catch {
      tablesVerified = null;
    }

    return {
      connected: true,
      prismaInitialized: true,
      tablesVerified,
      missingTablesCount,
      latencyMs,
      ...(tablesVerified === false
        ? {
            errorCode: "DATABASE_SCHEMA_ERROR",
            diagnosticCategory: "DATABASE_SCHEMA_ERROR" as DatabaseErrorCategory,
            remediationHint:
              "Database is connected but required auth tables are missing. Run `npx prisma migrate deploy`.",
          }
        : {}),
    };
  } catch (err: unknown) {
    const classified = classifyDatabaseError(err);
    const errorMessage =
      err instanceof Error ? err.message : "Unknown database connection error";
    const category = classified?.category || "DATABASE_UNAVAILABLE";
    let remediationHint = classified?.remediationHint;
    if (category === "DB_AUTH_FAILED") {
      if (resolvedDbConfig.summary.passwordHasWrappingBrackets) {
        remediationHint =
          "DATABASE_URL password appears to be wrapped in square brackets `[...]`. Remove the `[` and `]` characters copied from Supabase's `[YOUR-PASSWORD]` template.";
      } else if (
        resolvedDbConfig.summary.isSupabasePooler &&
        !resolvedDbConfig.summary.hasPoolerTenantUsername
      ) {
        remediationHint =
          "Supabase Transaction Pooler requires the tenant username format `postgres.<PROJECT-REF>` rather than plain `postgres`.";
      } else if (!resolvedDbConfig.summary.hasPassword) {
        remediationHint =
          "DATABASE_URL is missing a database password. Copy the full Transaction Pooler URI from Supabase and include your URL-encoded database password.";
      }
    }
    return {
      connected: false,
      prismaInitialized: category !== "DB_ENGINE_ERROR" && category !== "DB_INVALID_URL",
      tablesVerified: false,
      missingTablesCount: null,
      error: errorMessage,
      errorCode: classified?.prismaCode || category,
      diagnosticCategory: category,
      remediationHint,
    };
  }
}
