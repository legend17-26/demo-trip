import { NextRequest } from "next/server";
import { registerSchema } from "@/lib/validation/authSchemas";
import { createUserWithSession } from "@/lib/services/userService";
import {
  extractSessionToken,
  isSecureCookie,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { revokeSession } from "@/lib/services/sessionService";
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
    const validatedData = registerSchema.parse(body);

    const userAgent = req.headers.get("user-agent") || undefined;
    const ipAddress =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || undefined;

    // Atomically create user, default profile, and initial database-backed session
    const { user: newUser, session } = await createUserWithSession(validatedData, {
      userAgent,
      ipAddress,
    });

    // If this browser already carried an old session cookie, revoke the previous session cleanly
    const priorToken =
      req.cookies.get(SESSION_COOKIE_NAME)?.value ||
      extractSessionToken(req.headers.get("cookie"));
    if (priorToken && priorToken !== session.rawToken) {
      await revokeSession(priorToken);
    }

    const isSecure = isSecureCookie(req);

    const response = jsonSuccess(
      {
        user: newUser,
        message: "Registration successful. Welcome to TripPlanner!",
      },
      201,
      {
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "X-Request-Id": requestId,
      }
    );

    response.cookies.set({
      ...getSessionCookieOptions(session.expiresAt, isSecure),
      value: session.rawToken,
    });

    return response;
  } catch (err) {
    return handleApiError(err, { route: "/api/auth/register", requestId });
  }
}
