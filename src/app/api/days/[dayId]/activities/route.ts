import { NextRequest } from "next/server";
import { requireAuth, parseJsonBody } from "@/lib/authGuard";
import { dayIdParamSchema } from "@/lib/validation/daySchemas";
import { createActivitySchema } from "@/lib/validation/activitySchemas";
import {
  createActivityForDay,
  listDayActivitiesForUser,
} from "@/lib/services/activityService";
import { jsonSuccess, handleApiError } from "@/lib/apiResponse";

type DayActivitiesRouteContext = {
  params: Promise<{ dayId: string }>;
};

/**
 * GET /api/days/[dayId]/activities
 * Lists activities belonging to a specific TripDay in scheduled order.
 */
export async function GET(
  req: NextRequest,
  context: DayActivitiesRouteContext
) {
  try {
    const { user } = await requireAuth(req);
    const { dayId } = await context.params;
    const validDayId = dayIdParamSchema.parse(dayId);

    const activities = await listDayActivitiesForUser(validDayId, user.id);

    return jsonSuccess({
      activities,
      count: activities.length,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

/**
 * POST /api/days/[dayId]/activities
 * Creates a new activity under a specific TripDay after verifying ownership.
 */
export async function POST(
  req: NextRequest,
  context: DayActivitiesRouteContext
) {
  try {
    const { user } = await requireAuth(req);
    const { dayId } = await context.params;
    const validDayId = dayIdParamSchema.parse(dayId);

    const body = await parseJsonBody(req);
    const validatedData = createActivitySchema.parse(body);

    const activity = await createActivityForDay(
      validDayId,
      user.id,
      validatedData
    );

    return jsonSuccess(
      {
        activity,
        message: "Activity created successfully",
      },
      201
    );
  } catch (err) {
    return handleApiError(err);
  }
}
