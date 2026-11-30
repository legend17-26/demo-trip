import crypto from "crypto";
import { hash, verify } from "@node-rs/argon2";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, SESSION_MAX_AGE_SECONDS } from "@/lib/constants";

export { SESSION_COOKIE_NAME, SESSION_MAX_AGE_SECONDS };

/**
 * Hashes a plaintext password using the memory-hard Argon2id algorithm.
 */
export async function hashPassword(password: string): Promise<string> {
  return await hash(password, {
    memoryCost: 19456, // 19 MiB
    timeCost: 2,
    outputLen: 32,
    parallelism: 1,
  });
}

/**
 * Verifies a plaintext password against an Argon2id hash.
 */
export async function verifyPassword(
  password: string,
  passwordHash: string
): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch (err) {
    console.error("Argon2 verification error:", err);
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
 * Hashes an opaque session token with SHA-256 and the server SESSION_SECRET.
 * This hashed representation is what gets stored in the database.
 */
function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 32) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "SESSION_SECRET environment variable must be configured with at least 32 characters in production"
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
    const proto = req.headers.get("x-forwarded-proto") || req.nextUrl?.protocol?.replace(":", "");
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
    const isLocalhost = host.includes("localhost") || host.includes("127.0.0.1") || host.startsWith("[::1]");

    if (isLocalhost && proto !== "https") {
      return false;
    }
    if (proto === "https") {
      return true;
    }
  }

  // Fallback environment check
  return process.env.NODE_ENV === "production" && process.env.DISABLE_SECURE_COOKIES !== "true";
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
 * Generates the Set-Cookie string for issuing a secure session cookie.
 */
export function createSessionCookie(
  token: string,
  expiresAt: Date,
  isSecure: boolean = process.env.NODE_ENV === "production" && process.env.DISABLE_SECURE_COOKIES !== "true"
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
  isSecure: boolean = process.env.NODE_ENV === "production" && process.env.DISABLE_SECURE_COOKIES !== "true"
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
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE_NAME}=([^;]+)`));
  if (!match) return null;
  const val = decodeURIComponent(match[1].trim());
  return val.replace(/^"|"$/g, "");
}
