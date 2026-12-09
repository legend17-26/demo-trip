import { NextRequest } from "next/server";
import { requireAuth, parseJsonBody } from "@/lib/authGuard";
import {
  getUserProfileWithStats,
  updateUserProfile,
} from "@/lib/services/profileService";
import { profileUpdateSchema } from "@/lib/validation/authSchemas";
import { jsonSuccess, handleApiError } from "@/lib/apiResponse";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const { user } = await requireAuth(req);
    const profileData = await getUserProfileWithStats(user.id);
    return jsonSuccess(profileData, 200, {
      "Cache-Control": "no-store, no-cache, must-revalidate",
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const { user } = await requireAuth(req);
    const body = await parseJsonBody(req);
    const validatedData = profileUpdateSchema.parse(body);

    const updated = await updateUserProfile(
      user.id,
      user.id,
      validatedData
    );

    return jsonSuccess({
      message: "Profile preferences updated successfully",
      ...updated,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
