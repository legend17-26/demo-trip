import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { classifyDatabaseError } from "@/lib/prisma";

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

function logSanitizedApiError(err: unknown): void {
  if (err && typeof err === "object") {
    const e = err as {
      name?: string;
      code?: string;
      statusCode?: number;
      message?: string;
    };
    const safeMessage =
      typeof e.message === "string"
        ? e.message
            .replace(/postgres(?:ql)?:\/\/[^\s"'`]+/gi, "postgresql://[REDACTED]")
            .slice(0, 300)
        : "Unknown error";
    console.error("API Route Handler Caught Error:", {
      name: e.name || "Error",
      code: e.code || null,
      statusCode: e.statusCode || null,
      message: safeMessage,
    });
    return;
  }
  console.error("API Route Handler Caught Error:", String(err));
}

export function handleApiError(err: unknown) {
  logSanitizedApiError(err);

  if (err instanceof ZodError) {
    const formattedErrors = err.errors.map((e) => ({
      path: e.path.join("."),
      message: e.message,
    }));
    return jsonError("Validation failed", "VALIDATION_ERROR", 422, formattedErrors);
  }

  // Handle custom service errors (UserServiceError, AuthenticationError, AuthConfigurationError, etc.)
  if (err && typeof err === "object" && "statusCode" in err && "code" in err) {
    const customErr = err as { message: string; code: string; statusCode: number };
    return jsonError(customErr.message, customErr.code, customErr.statusCode);
  }

  // Classify Prisma / database connectivity & schema errors cleanly
  const dbError = classifyDatabaseError(err);
  if (dbError) {
    return jsonError(dbError.userMessage, dbError.code, dbError.statusCode);
  }

  const isProduction = process.env.NODE_ENV === "production";
  const message = isProduction
    ? "Authentication or server request could not be completed right now. Please try again."
    : err instanceof Error
      ? err.message
      : "Internal Server Error";
  return jsonError(message, "INTERNAL_SERVER_ERROR", 500);
}
