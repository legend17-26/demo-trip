import { NextRequest } from "next/server";
import {
  extractSessionToken,
  createClearSessionCookie,
  isSecureCookie,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { revokeSession } from "@/lib/services/sessionService";
import { jsonSuccess, handleApiError } from "@/lib/apiResponse";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const cookieHeader = req.headers.get("cookie");
    const token =
      req.cookies.get(SESSION_COOKIE_NAME)?.value ||
      extractSessionToken(cookieHeader);

    if (token) {
      await revokeSession(token);
    }

    const isSecure = isSecureCookie(req);
    const clearCookieHeader = createClearSessionCookie(isSecure);

    const response = jsonSuccess(
      { message: "Logged out successfully" },
      200,
      {
        "Set-Cookie": clearCookieHeader,
        "Cache-Control": "no-store, no-cache, must-revalidate",
      }
    );

    response.cookies.set({
      name: SESSION_COOKIE_NAME,
      value: "",
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      expires: new Date(0),
      maxAge: 0,
      secure: isSecure,
    });

    return response;
  } catch (err) {
    return handleApiError(err);
  }
}
