import crypto from "crypto";
import { hash, verify } from "@node-rs/argon2";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, SESSION_MAX_AGE_SECONDS } from "@/lib/constants";

export { SESSION_COOKIE_NAME, SESSION_MAX_AGE_SECONDS };

const PLACEHOLDER_SESSION_SECRETS = new Set([
  "replace-with-a-secure-random-64-character-hex-string",
  "dev_only_non_production_session_secret_placeholder",
]);

export class AuthConfigurationError extends Error {
  statusCode = 503;
  code = "AUTH_SERVICE_UNAVAILABLE";

  constructor(
    message = "Authentication service temporarily unavailable. Please try again later."
  ) {
    super(message);
    this.name = "AuthConfigurationError";
  }
}

/**
 * Hashes a plaintext password using the memory-hard Argon2id algorithm.
 */
export async function hashPassword(password: string): Promise<string> {
  try {
    return await hash(password, {
      memoryCost: 19456, // 19 MiB
      timeCost: 2,
      outputLen: 32,
      parallelism: 1,
    });
  } catch (err) {
    console.error("Argon2id password hashing error:", err instanceof Error ? err.message : "Unknown error");
    throw new AuthConfigurationError(
      "Authentication service temporarily unavailable. Please try again later."
    );
  }
}

/**
 * Verifies a plaintext password against an Argon2id hash.
 */
export async function verifyPassword(
  password: string,
  passwordHash: string
): Promise<boolean> {
  if (!password || !passwordHash || !passwordHash.startsWith("$argon2")) {
    return false;
  }
  try {
    return await verify(passwordHash, password);
  } catch (err) {
    console.error("Argon2 verification error:", err instanceof Error ? err.message : "Unknown error");
    return false;
  }
}

/**
 * Generates a cryptographically strong, opaque 32-byte (64-character hex) session token.
 */
export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

/**
 * Returns true if SESSION_SECRET is properly configured for the active environment.
 */
export function isSessionConfigValid(
  env: Record<string, string | undefined> = process.env
): boolean {
  const secret = env.SESSION_SECRET?.trim() || "";
  if (secret.length >= 32 && !PLACEHOLDER_SESSION_SECRETS.has(secret)) {
    return true;
  }
  return env.NODE_ENV !== "production";
}

/**
 * Verifies session secret configuration before performing auth mutations.
 * Throws a safe 503 AuthConfigurationError in production if SESSION_SECRET is missing or weak.
 */
export function assertSessionConfig(
  env: Record<string, string | undefined> = process.env
): void {
  if (!isSessionConfigValid(env)) {
    console.error(
      "Authentication configuration error: SESSION_SECRET must be at least 32 characters and non-placeholder in production."
    );
    throw new AuthConfigurationError(
      "Authentication service temporarily unavailable. Please try again later."
    );
  }
}

/**
 * Hashes an opaque session token with SHA-256 and the server SESSION_SECRET.
 * This hashed representation is what gets stored in the database.
 */
function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET?.trim() || "";
  if (secret.length >= 32 && !PLACEHOLDER_SESSION_SECRETS.has(secret)) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    console.error(
      "Authentication configuration error: SESSION_SECRET must be at least 32 characters and non-placeholder in production."
    );
    throw new AuthConfigurationError(
      "Authentication service temporarily unavailable. Please try again later."
    );
  }
  console.warn(
    "⚠️ SESSION_SECRET is missing or weak; configure a 64-char hex secret in .env."
  );
  return secret || "dev_only_non_production_session_secret_placeholder";
}

export function hashSessionToken(token: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(token)
    .digest("hex");
}

/**
 * Determines whether a cookie should be marked as 'Secure'.
 * On localhost or 127.0.0.1 over plain HTTP, 'Secure' must be false so browsers accept it.
 * Over HTTPS or on remote production domains, 'Secure' is true.
 */
export function isSecureCookie(req?: NextRequest): boolean {
  if (req) {
    const proto = (
      req.headers.get("x-forwarded-proto") ||
      req.nextUrl?.protocol?.replace(":", "") ||
      ""
    )
      .split(",")[0]
      .trim()
      .toLowerCase();
    const host = (
      req.headers.get("x-forwarded-host") ||
      req.headers.get("host") ||
      ""
    ).toLowerCase();
    const isLocalhost =
      host.includes("localhost") ||
      host.includes("127.0.0.1") ||
      host.startsWith("[::1]");

    if (isLocalhost && proto !== "https") {
      return false;
    }
    if (proto === "https") {
      return true;
    }
  }

  return (
    process.env.NODE_ENV === "production" &&
    process.env.DISABLE_SECURE_COOKIES !== "true"
  );
}

/**
 * Returns cookie options suitable for NextResponse.cookies.set().
 */
export function getSessionCookieOptions(expiresAt: Date, isSecure = false) {
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    expires: expiresAt,
    maxAge: SESSION_MAX_AGE_SECONDS,
    secure: isSecure,
  };
}

/**
 * Returns cookie options for clearing an active or expired session cookie.
 */
export function getClearSessionCookieOptions(isSecure = false) {
  return {
    name: SESSION_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    expires: new Date(0),
    maxAge: 0,
    secure: isSecure,
  };
}

/**
 * Generates the Set-Cookie string for issuing a secure session cookie.
 */
export function createSessionCookie(
  token: string,
  expiresAt: Date,
  isSecure: boolean =
    process.env.NODE_ENV === "production" &&
    process.env.DISABLE_SECURE_COOKIES !== "true"
): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=${token}`,
    `Path=/`,
    `HttpOnly`,
    `SameSite=Lax`,
    `Expires=${expiresAt.toUTCString()}`,
    `Max-Age=${SESSION_MAX_AGE_SECONDS}`,
  ];

  if (isSecure) {
    parts.push("Secure");
  }

  return parts.join("; ");
}

/**
 * Generates the Set-Cookie string for expiring and revoking a session cookie.
 */
export function createClearSessionCookie(
  isSecure: boolean =
    process.env.NODE_ENV === "production" &&
    process.env.DISABLE_SECURE_COOKIES !== "true"
): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    `Path=/`,
    `HttpOnly`,
    `SameSite=Lax`,
    `Expires=Thu, 01 Jan 1970 00:00:00 GMT`,
    `Max-Age=0`,
  ];

  if (isSecure) {
    parts.push("Secure");
  }

  return parts.join("; ");
}

/**
 * Extracts the raw session token from a cookie header string.
 */
export function extractSessionToken(cookieHeader: string | null): string | null {
  if (!cookieHeader) return null;
  const match = cookieHeader.match(
    new RegExp(`(?:^|;\\s*)${SESSION_COOKIE_NAME}=([^;]+)`)
  );
  if (!match) return null;
  try {
    const val = decodeURIComponent(match[1].trim());
    return val.replace(/^"|"$/g, "");
  } catch {
    return match[1].trim().replace(/^"|"$/g, "");
  }
}
