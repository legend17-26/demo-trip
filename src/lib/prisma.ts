import { PrismaClient } from "@prisma/client";

declare global {
  // eslint-disable-next-line no-var
  var globalPrisma: PrismaClient | undefined;
}

export type DatabaseErrorCategory =
  | "MISSING_CONFIGURATION"
  | "DATABASE_UNAVAILABLE"
  | "DATABASE_SCHEMA_ERROR"
  | "UNIQUE_CONSTRAINT"
  | "UNKNOWN";

export interface ClassifiedDatabaseError {
  category: DatabaseErrorCategory;
  code: string;
  statusCode: number;
  userMessage: string;
  prismaCode?: string;
}

function isPlaceholderDatabaseUrl(url: string | undefined): boolean {
  if (!url) return true;
  const trimmed = url.trim();
  if (!trimmed) return true;
  return (
    trimmed.includes("[PROJECT-REF]") ||
    trimmed.includes("[YOUR-PASSWORD]") ||
    trimmed.includes("replace-with-")
  );
}

/**
 * Resolves the safest PostgreSQL runtime URL for Next.js / Vercel serverless execution.
 *
 * CRITICAL:
 * - Always prefers DATABASE_URL (Supabase Transaction Pooler, IPv4-compatible port 6543)
 *   over DIRECT_URL (direct port 5432, IPv6-only on Supabase and intended for Prisma CLI migrations).
 * - Preserves configured connection_limit values instead of inflating them in serverless.
 * - Ensures pgbouncer=true on transaction pooler URLs (port 6543) to avoid prepared-statement errors.
 * - Ensures sslmode=require for remote Supabase/cloud hosts when omitted.
 */
export function resolveRuntimeDatabaseUrl(
  env: Record<string, string | undefined> = process.env
): string | undefined {
  const primary = env.DATABASE_URL?.trim();
  const fallback = env.DIRECT_URL?.trim();

  const chosen = !isPlaceholderDatabaseUrl(primary)
    ? primary
    : !isPlaceholderDatabaseUrl(fallback)
      ? fallback
      : undefined;

  if (!chosen) return undefined;

  try {
    const parsed = new URL(chosen);
    const hostname = parsed.hostname.toLowerCase();
    const isLocalHost =
      hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
    const isSupabasePooler =
      hostname.includes("pooler.supabase.com") || parsed.port === "6543";

    if (parsed.port === "6543" && !parsed.searchParams.has("pgbouncer")) {
      parsed.searchParams.set("pgbouncer", "true");
    }

    if ((isSupabasePooler || hostname.endsWith(".supabase.co")) && !isLocalHost) {
      if (!parsed.searchParams.has("sslmode")) {
        parsed.searchParams.set("sslmode", "require");
      }
    }

    return parsed.toString();
  } catch {
    return chosen;
  }
}

/**
 * Classifies Prisma / PostgreSQL failures into safe, structured API error metadata
 * without ever exposing SQL queries, connection strings, or credentials.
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
      prismaCode,
    };
  }

  const unavailabilityCodes = new Set([
    "P1000", // Authentication failed against database server
    "P1001", // Can't reach database server
    "P1002", // Database server timed out
    "P1003", // Database does not exist
    "P1008", // Operations timed out
    "P1011", // TLS connection error
    "P1013", // Invalid database string
    "P1017", // Server closed connection
    "P2024", // Timed out fetching a new connection from pool
  ]);

  const looksLikeMissingConfig =
    msg.includes("Environment variable not found: DATABASE_URL") ||
    msg.includes("the URL must start with the protocol") ||
    msg.includes("Error validating datasource");

  if (looksLikeMissingConfig) {
    return {
      category: "MISSING_CONFIGURATION",
      code: "DATABASE_UNAVAILABLE",
      statusCode: 503,
      userMessage: "Database temporarily unavailable. Please try again shortly.",
      prismaCode,
    };
  }

  const looksLikeConnectionFailure =
    name === "PrismaClientInitializationError" ||
    name === "PrismaClientRustPanicError" ||
    (prismaCode !== undefined && unavailabilityCodes.has(prismaCode)) ||
    /can't reach database server|connection refused|econnrefused|enotfound|etimedout|server closed the connection|prepared statement .* already exists|maxclientinsessionmode|too many clients/i.test(
      msg
    );

  if (looksLikeConnectionFailure) {
    return {
      category: "DATABASE_UNAVAILABLE",
      code: "DATABASE_UNAVAILABLE",
      statusCode: 503,
      userMessage: "Database temporarily unavailable. Please try again shortly.",
      prismaCode,
    };
  }

  return null;
}

const dbUrl = resolveRuntimeDatabaseUrl();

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
 * Helper to test live database connection health
 */
export async function checkDatabaseConnection(): Promise<{
  connected: boolean;
  latencyMs?: number;
  error?: string;
  errorCode?: string;
}> {
  if (!dbUrl) {
    return {
      connected: false,
      error: "DATABASE_URL is not configured",
      errorCode: "MISSING_CONFIGURATION",
    };
  }

  const start = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return {
      connected: true,
      latencyMs: Date.now() - start,
    };
  } catch (err: unknown) {
    const classified = classifyDatabaseError(err);
    const errorMessage =
      err instanceof Error ? err.message : "Unknown database connection error";
    return {
      connected: false,
      error: errorMessage,
      errorCode: classified?.prismaCode || classified?.category || "DATABASE_UNAVAILABLE",
    };
  }
}
