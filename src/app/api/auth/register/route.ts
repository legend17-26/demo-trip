import { NextRequest } from "next/server";
import { registerSchema } from "@/lib/validation/authSchemas";
import { createUser } from "@/lib/services/userService";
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
    const validatedData = registerSchema.parse(body);

    // 1. Create User and Profile
    const newUser = await createUser(validatedData);

    // 2. Automatically establish secure session
    const userAgent = req.headers.get("user-agent") || undefined;
    const ipAddress =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || undefined;

    const { rawToken, expiresAt } = await createSession(
      newUser.id,
      userAgent,
      ipAddress
    );

    // 3. Set secure HttpOnly session cookie
    const isSecure = isSecureCookie(req);
    const cookieHeader = createSessionCookie(rawToken, expiresAt, isSecure);

    const response = jsonSuccess(
      {
        user: newUser,
        message: "Registration successful. Welcome to TripPlanner!",
      },
      201,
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
