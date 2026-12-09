import { NextRequest } from "next/server";
import {
  extractSessionToken,
  getClearSessionCookieOptions,
  isSecureCookie,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { revokeSession } from "@/lib/services/sessionService";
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
    const cookieHeader = req.headers.get("cookie");
    const token =
      req.cookies.get(SESSION_COOKIE_NAME)?.value ||
      extractSessionToken(cookieHeader);

    if (token) {
      await revokeSession(token);
    }

    const isSecure = isSecureCookie(req);

    const response = jsonSuccess(
      { message: "Logged out successfully" },
      200,
      {
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "X-Request-Id": requestId,
      }
    );

    response.cookies.set(getClearSessionCookieOptions(isSecure));

    return response;
  } catch (err) {
    return handleApiError(err, { route: "/api/auth/logout", requestId });
  }
}
