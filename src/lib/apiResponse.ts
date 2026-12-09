import crypto from "crypto";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { classifyDatabaseError } from "@/lib/prisma";

export interface ApiErrorLogContext {
  route?: string;
  requestId?: string;
}

export function getOrCreateRequestId(req?: { headers?: Headers }): string {
  const fromHeader =
    req?.headers?.get("x-vercel-id") ||
    req?.headers?.get("x-request-id") ||
    "";
  if (fromHeader.trim()) return fromHeader.trim().slice(0, 64);
  return crypto.randomUUID();
}

export function jsonSuccess<T>(data: T, status = 200, headers?: HeadersInit) {
  return NextResponse.json(
    {
      success: true,
      data,
    },
    { status, headers }
  );
}

export function jsonError(
  message: string,
  code = "BAD_REQUEST",
  status = 400,
  details?: unknown,
  headers?: HeadersInit
) {
  return NextResponse.json(
    {
      success: false,
      error: {
        code,
        message,
        details: details || null,
      },
    },
    { status, headers }
  );
}

function sanitizeErrorMessageForLog(raw: string): string {
  return raw
    .replace(/postgres(?:ql)?:\/\/[^\s"'`]+/gi, "postgresql://[REDACTED]")
    .replace(/password\s*[:=]\s*[^\s,;]+/gi, "password=[REDACTED]")
    .replace(/tp_session=[^;\s]+/gi, "tp_session=[REDACTED]")
    .slice(0, 300);
}

function logStructuredApiError(
  err: unknown,
  failureCategory: string,
  context?: ApiErrorLogContext
): void {
  const requestId = context?.requestId || crypto.randomUUID();
  const route = context?.route || "unknown";

  if (err && typeof err === "object") {
    const e = err as {
      name?: string;
      code?: string;
      errorCode?: string;
      statusCode?: number;
      message?: string;
    };
    const safeMessage =
      typeof e.message === "string"
        ? sanitizeErrorMessageForLog(e.message)
        : "Unknown error";

    console.error(
      JSON.stringify({
        event: "api_error",
        timestamp: new Date().toISOString(),
        requestId,
        route,
        failureCategory,
        errorClassification: {
          name: e.name || "Error",
          code: e.code || e.errorCode || null,
          statusCode: e.statusCode || null,
        },
        message: safeMessage,
      })
    );
    return;
  }

  console.error(
    JSON.stringify({
      event: "api_error",
      timestamp: new Date().toISOString(),
      requestId,
      route,
      failureCategory,
      errorClassification: { name: "NonObjectError", code: null, statusCode: null },
      message: sanitizeErrorMessageForLog(String(err)),
    })
  );
}

export function handleApiError(err: unknown, context?: ApiErrorLogContext) {
  const requestId = context?.requestId || crypto.randomUUID();
  const baseHeaders: Record<string, string> = {
    "X-Request-Id": requestId,
    "Cache-Control": "no-store, no-cache, must-revalidate",
  };

  if (err instanceof ZodError) {
    logStructuredApiError(err, "VALIDATION_ERROR", { ...context, requestId });
    const formattedErrors = err.errors.map((e) => ({
      path: e.path.join("."),
      message: e.message,
    }));
    return jsonError(
      "Validation failed",
      "VALIDATION_ERROR",
      422,
      formattedErrors,
      baseHeaders
    );
  }

  // Handle custom service errors (UserServiceError, AuthenticationError, AuthConfigurationError, etc.)
  if (err && typeof err === "object" && "statusCode" in err && "code" in err) {
    const customErr = err as { message: string; code: string; statusCode: number };
    logStructuredApiError(err, customErr.code, { ...context, requestId });
    return jsonError(
      customErr.message,
      customErr.code,
      customErr.statusCode,
      null,
      baseHeaders
    );
  }

  // Classify Prisma / database connectivity & schema errors cleanly
  const dbError = classifyDatabaseError(err);
  if (dbError) {
    logStructuredApiError(err, dbError.category, { ...context, requestId });
    return jsonError(
      dbError.userMessage,
      dbError.code,
      dbError.statusCode,
      null,
      baseHeaders
    );
  }

  logStructuredApiError(err, "INTERNAL_SERVER_ERROR", { ...context, requestId });
  const isProduction = process.env.NODE_ENV === "production";
  const message = isProduction
    ? "Authentication or server request could not be completed right now. Please try again."
    : err instanceof Error
      ? err.message
      : "Internal Server Error";
  return jsonError(message, "INTERNAL_SERVER_ERROR", 500, null, baseHeaders);
}
