import { NextRequest } from "next/server";
import { requireAuth, parseJsonBody } from "@/lib/authGuard";
import { tripIdParamSchema } from "@/lib/validation/tripSchemas";
import { upsertBudgetSchema } from "@/lib/validation/budgetSchemas";
import {
  getTripBudgetSummaryForUser,
  upsertTripBudgetForUser,
} from "@/lib/services/budgetService";
import { jsonSuccess, handleApiError } from "@/lib/apiResponse";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type TripBudgetRouteContext = {
  params: Promise<{ tripId: string }>;
};

/**
 * GET /api/trips/[tripId]/budget
 * Retrieves allocated budget, actual expenses, category breakdown, and remaining balance.
 */
export async function GET(req: NextRequest, context: TripBudgetRouteContext) {
  try {
    const { user } = await requireAuth(req);
    const { tripId } = await context.params;
    const validTripId = tripIdParamSchema.parse(tripId);

    const budgetSummary = await getTripBudgetSummaryForUser(
      validTripId,
      user.id
    );

    return jsonSuccess(budgetSummary, 200, {
      "Cache-Control": "no-store, no-cache, must-revalidate",
    });
  } catch (err) {
    return handleApiError(err);
  }
}

/**
 * PUT /api/trips/[tripId]/budget
 * Safely creates or updates (upserts) a trip's allocated budget record.
 */
export async function PUT(req: NextRequest, context: TripBudgetRouteContext) {
  try {
    const { user } = await requireAuth(req);
    const { tripId } = await context.params;
    const validTripId = tripIdParamSchema.parse(tripId);

    const body = await parseJsonBody(req);
    const validatedData = upsertBudgetSchema.parse(body);

    const budgetSummary = await upsertTripBudgetForUser(
      validTripId,
      user.id,
      validatedData
    );

    return jsonSuccess({
      ...budgetSummary,
      message: "Trip budget saved successfully",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
