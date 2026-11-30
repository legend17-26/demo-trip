import { NextRequest } from "next/server";
import { extractSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";
import {
  validateSession,
  SessionValidationResult,
} from "@/lib/services/sessionService";

export class AuthenticationError extends Error {
  statusCode = 401;
  code = "UNAUTHORIZED";

  constructor(message = "Authentication required") {
    super(message);
    this.name = "AuthenticationError";
  }
}

/**
 * Validates the incoming request's HttpOnly session cookie against PostgreSQL.
 * Never trusts client-supplied user IDs. Throws AuthenticationError (401) if invalid.
 */
export async function requireAuth(
  req: NextRequest
): Promise<SessionValidationResult> {
  const cookieHeader = req.headers.get("cookie");
  const token =
    req.cookies.get(SESSION_COOKIE_NAME)?.value ||
    extractSessionToken(cookieHeader);

  if (!token) {
    throw new AuthenticationError("Authentication required");
  }

  const sessionData = await validateSession(token);
  if (!sessionData) {
    throw new AuthenticationError("Session invalid or expired");
  }

  return sessionData;
}

/**
 * Safely parses a JSON request body, throwing a 400 error on malformed JSON.
 */
export async function parseJsonBody(req: NextRequest): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    const err = new Error("Invalid JSON request body") as Error & {
      statusCode: number;
      code: string;
    };
    err.statusCode = 400;
    err.code = "INVALID_JSON";
    throw err;
  }
}
