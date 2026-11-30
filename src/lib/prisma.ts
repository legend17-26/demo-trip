import { PrismaClient } from "@prisma/client";

declare global {
  // eslint-disable-next-line no-var
  var globalPrisma: PrismaClient | undefined;
}

/**
 * Singleton PrismaClient instance to prevent connection exhaustion in serverless/Next.js dev reloads.
 */
const dbUrl = process.env.DIRECT_URL || (process.env.DATABASE_URL || "")
  .replace("connection_limit=1&", "connection_limit=10&")
  .replace("connection_limit=1", "connection_limit=10");

export const prisma =
  global.globalPrisma ||
  new PrismaClient({
    datasources: dbUrl ? { db: { url: dbUrl } } : undefined,
    transactionOptions: {
      maxWait: 30000,
      timeout: 60000,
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
}> {
  const start = Date.now();
  try {
    // Standard quick query to verify connection
    await prisma.$queryRaw`SELECT 1`;
    return {
      connected: true,
      latencyMs: Date.now() - start,
    };
  } catch (err: unknown) {
    const errorMessage =
      err instanceof Error ? err.message : "Unknown database connection error";
    return {
      connected: false,
      error: errorMessage,
    };
  }
}
