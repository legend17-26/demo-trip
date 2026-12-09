import { NextResponse } from "next/server";
import { checkDatabaseConnection } from "@/lib/prisma";
import { isSessionConfigValid } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const dbHealth = await checkDatabaseConnection();
  const isProduction = process.env.NODE_ENV === "production";

  return NextResponse.json(
    {
      status: "TripPlanner 2.0 Backend Online",
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || "development",
      database: {
        provider: "PostgreSQL (Prisma ORM)",
        connected: dbHealth.connected,
        latencyMs: dbHealth.latencyMs ?? null,
        errorCode: dbHealth.connected ? null : dbHealth.errorCode ?? "DATABASE_UNAVAILABLE",
        error: dbHealth.error
          ? isProduction
            ? "Database connection unavailable"
            : dbHealth.error
          : null,
      },
      auth: {
        sessionConfigured: isSessionConfigValid(),
      },
      version: "2.0.0-phase3",
    },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    }
  );
}
