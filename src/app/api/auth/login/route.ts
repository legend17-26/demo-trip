import { NextRequest } from "next/server";
import { loginSchema } from "@/lib/validation/authSchemas";
import { authenticateUser } from "@/lib/services/userService";
import { createSession, revokeSession } from "@/lib/services/sessionService";
import {
  assertSessionConfig,
  extractSessionToken,
  isSecureCookie,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { parseJsonBody } from "@/lib/authGuard";
import {
  getOrCreateRequestId,
  jsonSuccess,
  handleApiError,
} from "@/lib/apiResponse";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const requestId = getOrCreateRequestId(req);
  try {
    const body = await parseJsonBody(req);
    const validatedData = loginSchema.parse(body);

    assertSessionConfig();

    // 1. Authenticate credentials with Argon2id
    const user = await authenticateUser(
      validatedData.emailOrUsername,
      validatedData.password
    );

    // 2. Rotate any existing browser session token to prevent duplicate/stale sessions
    const priorToken =
      req.cookies.get(SESSION_COOKIE_NAME)?.value ||
      extractSessionToken(req.headers.get("cookie"));
    if (priorToken) {
      await revokeSession(priorToken);
    }

    // 3. Issue secure database session
    const userAgent = req.headers.get("user-agent") || undefined;
    const ipAddress =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || undefined;

    const { rawToken, expiresAt } = await createSession(
      user.id,
      userAgent,
      ipAddress
    );

    // 4. Set HttpOnly session cookie (single canonical Set-Cookie header)
    const isSecure = isSecureCookie(req);

    const response = jsonSuccess(
      {
        user: {
          id: user.id,
          fullName: user.fullName,
          username: user.username,
          email: user.email,
          profile: user.profile,
        },
        message: "Login successful. Welcome back!",
      },
      200,
      {
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "X-Request-Id": requestId,
      }
    );

    response.cookies.set({
      ...getSessionCookieOptions(expiresAt, isSecure),
      value: rawToken,
    });

    return response;
  } catch (err) {
    return handleApiError(err, { route: "/api/auth/login", requestId });
  }
}
