import { NextRequest } from "next/server";
import { extractSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";
import { validateSession } from "@/lib/services/sessionService";
import { jsonSuccess, jsonError, handleApiError } from "@/lib/apiResponse";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const cookieHeader = req.headers.get("cookie");
    const token =
      req.cookies.get(SESSION_COOKIE_NAME)?.value ||
      extractSessionToken(cookieHeader);

    if (!token) {
      return jsonError("Authentication required", "UNAUTHORIZED", 401, null, {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      });
    }

    const sessionData = await validateSession(token);

    if (!sessionData) {
      return jsonError(
        "Session invalid or expired. Please sign in again",
        "UNAUTHORIZED",
        401,
        null,
        {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        }
      );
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
      }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
