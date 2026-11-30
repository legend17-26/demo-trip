import { NextRequest } from "next/server";
import { loginSchema } from "@/lib/validation/authSchemas";
import { authenticateUser } from "@/lib/services/userService";
import { createSession } from "@/lib/services/sessionService";
import {
  createSessionCookie,
  isSecureCookie,
  getSessionCookieOptions,
} from "@/lib/auth";
import { parseJsonBody } from "@/lib/authGuard";
import { jsonSuccess, handleApiError } from "@/lib/apiResponse";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await parseJsonBody(req);
    const validatedData = loginSchema.parse(body);

    // 1. Authenticate credentials
    const user = await authenticateUser(
      validatedData.emailOrUsername,
      validatedData.password
    );

    // 2. Issue secure database session
    const userAgent = req.headers.get("user-agent") || undefined;
    const ipAddress =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || undefined;

    const { rawToken, expiresAt } = await createSession(
      user.id,
      userAgent,
      ipAddress
    );

    // 3. Set HttpOnly session cookie
    const isSecure = isSecureCookie(req);
    const cookieHeader = createSessionCookie(rawToken, expiresAt, isSecure);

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
        "Set-Cookie": cookieHeader,
      }
    );

    response.cookies.set({
      ...getSessionCookieOptions(expiresAt, isSecure),
      value: rawToken,
    });

    return response;
  } catch (err) {
    return handleApiError(err);
  }
}
