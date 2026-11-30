import { NextRequest } from "next/server";
import { requireAuth, parseJsonBody } from "@/lib/authGuard";
import { tripIdParamSchema } from "@/lib/validation/tripSchemas";
import { reorderDaysSchema } from "@/lib/validation/daySchemas";
import { reorderTripDaysForUser } from "@/lib/services/dayService";
import { jsonSuccess, handleApiError } from "@/lib/apiResponse";

type ReorderRouteContext = {
  params: Promise<{ tripId: string }>;
};

async function handleReorder(req: NextRequest, context: ReorderRouteContext) {
  try {
    const { user } = await requireAuth(req);
    const { tripId } = await context.params;
    const validTripId = tripIdParamSchema.parse(tripId);

    const body = await parseJsonBody(req);
    const validatedData = reorderDaysSchema.parse(body);

    const days = await reorderTripDaysForUser(
      validTripId,
      user.id,
      validatedData.orderedDayIds
    );

    return jsonSuccess({
      days,
      message: "Trip days reordered successfully",
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest, context: ReorderRouteContext) {
  return handleReorder(req, context);
}

export async function PATCH(req: NextRequest, context: ReorderRouteContext) {
  return handleReorder(req, context);
}
