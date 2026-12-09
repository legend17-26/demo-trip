import { NextRequest, NextResponse } from "next/server";
import {
  checkDatabaseConnection,
  getDatabaseConfigSummary,
} from "@/lib/prisma";
import { isSessionConfigValid } from "@/lib/auth";
import { getOrCreateRequestId } from "@/lib/apiResponse";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const requestId = getOrCreateRequestId(req);
  const dbHealth = await checkDatabaseConnection();
  const configSummary = getDatabaseConfigSummary();
  const sessionConfigured = isSessionConfigValid();
  const isProduction = process.env.NODE_ENV === "production";
  const isHealthy = dbHealth.connected && dbHealth.tablesVerified !== false;

  if (!isHealthy) {
    console.error(
      JSON.stringify({
        event: "health_check_degraded",
        timestamp: new Date().toISOString(),
        requestId,
        route: "/api/health",
        failureCategory: dbHealth.diagnosticCategory || "DATABASE_UNAVAILABLE",
        errorCode: dbHealth.errorCode || "DATABASE_UNAVAILABLE",
        configSummary,
        sessionConfigured,
      })
    );
  }

  return NextResponse.json(
    {
      status: isHealthy
        ? "TripPlanner 2.0 Backend Online"
        : "TripPlanner 2.0 Backend Degraded",
      requestId,
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || "development",
      database: {
        provider: "PostgreSQL (Prisma ORM)",
        connected: dbHealth.connected,
        prismaInitialized: dbHealth.prismaInitialized,
        tablesVerified: dbHealth.tablesVerified,
        missingTablesCount: dbHealth.missingTablesCount,
        latencyMs: dbHealth.latencyMs ?? null,
        errorCode: isHealthy ? null : dbHealth.errorCode ?? "DATABASE_UNAVAILABLE",
        diagnosticCategory: isHealthy
          ? null
          : dbHealth.diagnosticCategory ?? "DATABASE_UNAVAILABLE",
        remediationHint: isHealthy ? null : dbHealth.remediationHint ?? null,
        configSummary,
        error: dbHealth.error
          ? isProduction
            ? "Database connection unavailable"
            : dbHealth.error
          : null,
      },
      auth: {
        sessionConfigured,
      },
      version: "2.0.0-phase3",
    },
    {
      status: isHealthy ? 200 : 503,
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "X-Request-Id": requestId,
      },
    }
  );
}
