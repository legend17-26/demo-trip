import { NextRequest } from "next/server";
import { requireAuth, parseJsonBody } from "@/lib/authGuard";
import { dayIdParamSchema, updateDaySchema } from "@/lib/validation/daySchemas";
import { deleteDayForUser, updateDayForUser } from "@/lib/services/dayService";
import { jsonSuccess, handleApiError } from "@/lib/apiResponse";

type DayRouteContext = {
  params: Promise<{ dayId: string }>;
};

/**
 * PATCH /api/days/[dayId]
 * Updates permitted fields on a TripDay after verifying parent trip ownership.
 */
export async function PATCH(req: NextRequest, context: DayRouteContext) {
  try {
    const { user } = await requireAuth(req);
    const { dayId } = await context.params;
    const validDayId = dayIdParamSchema.parse(dayId);

    const body = await parseJsonBody(req);
    const validatedData = updateDaySchema.parse(body);

    const day = await updateDayForUser(validDayId, user.id, validatedData);

    return jsonSuccess({
      day,
      message: "Trip day updated successfully",
    });
  } catch (err) {
    return handleApiError(err);
  }
}

/**
 * DELETE /api/days/[dayId]
 * Safely deletes a TripDay (cascading its Activities) and re-sequences remaining days.
 */
export async function DELETE(req: NextRequest, context: DayRouteContext) {
  try {
    const { user } = await requireAuth(req);
    const { dayId } = await context.params;
    const validDayId = dayIdParamSchema.parse(dayId);

    const result = await deleteDayForUser(validDayId, user.id);

    return jsonSuccess({
      ...result,
      message: "Trip day deleted successfully",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
