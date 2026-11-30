import { NextResponse } from "next/server";
import { ZodError } from "zod";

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

export function handleApiError(err: unknown) {
  console.error("API Route Handler Caught Error:", err);

  if (err instanceof ZodError) {
    const formattedErrors = err.errors.map((e) => ({
      path: e.path.join("."),
      message: e.message,
    }));
    return jsonError("Validation failed", "VALIDATION_ERROR", 422, formattedErrors);
  }

  // Handle custom UserServiceError / AuthorizationError
  if (err && typeof err === "object" && "statusCode" in err && "code" in err) {
    const customErr = err as { message: string; code: string; statusCode: number };
    return jsonError(customErr.message, customErr.code, customErr.statusCode);
  }

  const isProduction = process.env.NODE_ENV === "production";
  const message = isProduction
    ? "An unexpected internal error occurred"
    : err instanceof Error
      ? err.message
      : "Internal Server Error";
  return jsonError(message, "INTERNAL_SERVER_ERROR", 500);
}
