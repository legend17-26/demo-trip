import { NextRequest } from "next/server";
import { handleApiError, jsonSuccess } from "@/lib/apiResponse";
import { requireAuth } from "@/lib/authGuard";
import { deleteUserSavedPlace } from "@/lib/services/savedPlaceService";
import { savedPlaceIdSchema } from "@/lib/validation/geoSchemas";

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ placeId: string }> }
) {
  try {
    const auth = await requireAuth(req);
    const { placeId } = await context.params;
    const validId = savedPlaceIdSchema.parse(placeId);
    const deleted = await deleteUserSavedPlace(auth.user.id, validId);
    return jsonSuccess({ deleted });
  } catch (err) {
    return handleApiError(err);
  }
}
