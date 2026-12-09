import { NextRequest } from "next/server";
import {
  extractSessionToken,
  getClearSessionCookieOptions,
  isSecureCookie,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { validateSession } from "@/lib/services/sessionService";
import {
  getOrCreateRequestId,
  jsonSuccess,
  jsonError,
  handleApiError,
} from "@/lib/apiResponse";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const requestId = getOrCreateRequestId(req);
  try {
    const cookieHeader = req.headers.get("cookie");
    const token =
      req.cookies.get(SESSION_COOKIE_NAME)?.value ||
      extractSessionToken(cookieHeader);

    if (!token) {
      return jsonError("Authentication required", "UNAUTHORIZED", 401, null, {
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "X-Request-Id": requestId,
      });
    }

    const sessionData = await validateSession(token);

    if (!sessionData) {
      const response = jsonError(
        "Session invalid or expired. Please sign in again",
        "UNAUTHORIZED",
        401,
        null,
        {
          "Cache-Control": "no-store, no-cache, must-revalidate",
          "X-Request-Id": requestId,
        }
      );
      response.cookies.set(getClearSessionCookieOptions(isSecureCookie(req)));
      return response;
    }

    return jsonSuccess(
      {
        user: sessionData.user,
        session: {
          id: sessionData.session.id,
          expiresAt: sessionData.session.expiresAt,
        },
      },
      200,
      {
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "X-Request-Id": requestId,
      }
    );
  } catch (err) {
    return handleApiError(err, { route: "/api/auth/me", requestId });
  }
}
