import { NextRequest } from "next/server";
import { requireAuth, parseJsonBody } from "@/lib/authGuard";
import { tripIdParamSchema } from "@/lib/validation/tripSchemas";
import { createDaySchema } from "@/lib/validation/daySchemas";
import {
  createTripDayForUser,
  listTripDaysForUser,
} from "@/lib/services/dayService";
import { jsonSuccess, handleApiError } from "@/lib/apiResponse";

type TripDaysRouteContext = {
  params: Promise<{ tripId: string }>;
};

/**
 * GET /api/trips/[tripId]/days
 * Returns all days for an owned trip, sorted by dayNumber ascending.
 */
export async function GET(req: NextRequest, context: TripDaysRouteContext) {
  try {
    const { user } = await requireAuth(req);
    const { tripId } = await context.params;
    const validTripId = tripIdParamSchema.parse(tripId);

    const days = await listTripDaysForUser(validTripId, user.id);

    return jsonSuccess({
      days,
      count: days.length,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

/**
 * POST /api/trips/[tripId]/days
 * Creates a new day in an owned trip, auto-assigning the next sequential dayNumber if omitted.
 */
export async function POST(req: NextRequest, context: TripDaysRouteContext) {
  try {
    const { user } = await requireAuth(req);
    const { tripId } = await context.params;
    const validTripId = tripIdParamSchema.parse(tripId);

    const body = await parseJsonBody(req);
    const validatedData = createDaySchema.parse(body);

    const day = await createTripDayForUser(validTripId, user.id, validatedData);

    return jsonSuccess(
      {
        day,
        message: "Trip day created successfully",
      },
      201
    );
  } catch (err) {
    return handleApiError(err);
  }
}
