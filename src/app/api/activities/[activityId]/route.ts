import { NextRequest } from "next/server";
import { requireAuth, parseJsonBody } from "@/lib/authGuard";
import {
  activityIdParamSchema,
  updateActivitySchema,
} from "@/lib/validation/activitySchemas";
import {
  deleteActivityForUser,
  getActivityByIdForUser,
  updateActivityForUser,
} from "@/lib/services/activityService";
import { jsonSuccess, handleApiError } from "@/lib/apiResponse";

type ActivityRouteContext = {
  params: Promise<{ activityId: string }>;
};

/**
 * GET /api/activities/[activityId]
 * Retrieves a single activity after verifying Activity -> TripDay -> Trip -> User ownership.
 */
export async function GET(req: NextRequest, context: ActivityRouteContext) {
  try {
    const { user } = await requireAuth(req);
    const { activityId } = await context.params;
    const validActivityId = activityIdParamSchema.parse(activityId);

    const activity = await getActivityByIdForUser(validActivityId, user.id);

    return jsonSuccess({ activity });
  } catch (err) {
    return handleApiError(err);
  }
}

/**
 * PATCH /api/activities/[activityId]
 * Updates editable fields on an activity after verifying ownership.
 */
export async function PATCH(req: NextRequest, context: ActivityRouteContext) {
  try {
    const { user } = await requireAuth(req);
    const { activityId } = await context.params;
    const validActivityId = activityIdParamSchema.parse(activityId);

    const body = await parseJsonBody(req);
    const validatedData = updateActivitySchema.parse(body);

    const activity = await updateActivityForUser(
      validActivityId,
      user.id,
      validatedData
    );

    return jsonSuccess({
      activity,
      message: "Activity updated successfully",
    });
  } catch (err) {
    return handleApiError(err);
  }
}

/**
 * DELETE /api/activities/[activityId]
 * Safely deletes an activity after verifying ownership.
 */
export async function DELETE(req: NextRequest, context: ActivityRouteContext) {
  try {
    const { user } = await requireAuth(req);
    const { activityId } = await context.params;
    const validActivityId = activityIdParamSchema.parse(activityId);

    const result = await deleteActivityForUser(validActivityId, user.id);

    return jsonSuccess({
      ...result,
      message: "Activity deleted successfully",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
