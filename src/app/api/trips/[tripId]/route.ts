import { NextRequest } from "next/server";
import { requireAuth, parseJsonBody } from "@/lib/authGuard";
import {
  tripIdParamSchema,
  updateTripSchema,
} from "@/lib/validation/tripSchemas";
import {
  deleteTripForUser,
  getTripByIdForUser,
  updateTripForUser,
} from "@/lib/services/tripService";
import { jsonSuccess, handleApiError } from "@/lib/apiResponse";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type TripRouteContext = {
  params: Promise<{ tripId: string }>;
};

/**
 * GET /api/trips/[tripId]
 * Returns complete details of a single trip after verifying ownership.
 */
export async function GET(req: NextRequest, context: TripRouteContext) {
  try {
    const { user } = await requireAuth(req);
    const { tripId } = await context.params;
    const validTripId = tripIdParamSchema.parse(tripId);

    const trip = await getTripByIdForUser(validTripId, user.id);

    return jsonSuccess({ trip }, 200, {
      "Cache-Control": "no-store, no-cache, must-revalidate",
    });
  } catch (err) {
    return handleApiError(err);
  }
}

/**
 * PATCH /api/trips/[tripId]
 * Updates permitted fields of an owned trip.
 */
export async function PATCH(req: NextRequest, context: TripRouteContext) {
  try {
    const { user } = await requireAuth(req);
    const { tripId } = await context.params;
    const validTripId = tripIdParamSchema.parse(tripId);

    const body = await parseJsonBody(req);
    const validatedData = updateTripSchema.parse(body);

    const trip = await updateTripForUser(validTripId, user.id, validatedData);

    return jsonSuccess({
      trip,
      message: "Trip updated successfully",
    });
  } catch (err) {
    return handleApiError(err);
  }
}

/**
 * DELETE /api/trips/[tripId]
 * Deletes an owned trip and cascades related records via PostgreSQL constraints.
 */
export async function DELETE(req: NextRequest, context: TripRouteContext) {
  try {
    const { user } = await requireAuth(req);
    const { tripId } = await context.params;
    const validTripId = tripIdParamSchema.parse(tripId);

    const result = await deleteTripForUser(validTripId, user.id);

    return jsonSuccess({
      ...result,
      message: "Trip deleted successfully",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
