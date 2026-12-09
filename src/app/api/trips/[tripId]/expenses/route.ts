import { NextRequest } from "next/server";
import { requireAuth, parseJsonBody } from "@/lib/authGuard";
import { tripIdParamSchema } from "@/lib/validation/tripSchemas";
import {
  createExpenseSchema,
  listExpensesQuerySchema,
} from "@/lib/validation/expenseSchemas";
import {
  createExpenseForTrip,
  listTripExpensesForUser,
} from "@/lib/services/expenseService";
import { jsonSuccess, handleApiError } from "@/lib/apiResponse";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type TripExpensesRouteContext = {
  params: Promise<{ tripId: string }>;
};

/**
 * GET /api/trips/[tripId]/expenses
 * Lists expenses for an owned trip with sorting, category filtering, and totals.
 */
export async function GET(
  req: NextRequest,
  context: TripExpensesRouteContext
) {
  try {
    const { user } = await requireAuth(req);
    const { tripId } = await context.params;
    const validTripId = tripIdParamSchema.parse(tripId);

    const searchParams = req.nextUrl.searchParams;
    const rawQuery = {
      category: searchParams.get("category") || undefined,
      sortBy: searchParams.get("sortBy") || undefined,
      order: searchParams.get("order") || undefined,
    };

    const validatedQuery = listExpensesQuerySchema.parse(rawQuery);
    const result = await listTripExpensesForUser(
      validTripId,
      user.id,
      validatedQuery
    );

    return jsonSuccess(result, 200, {
      "Cache-Control": "no-store, no-cache, must-revalidate",
    });
  } catch (err) {
    return handleApiError(err);
  }
}

/**
 * POST /api/trips/[tripId]/expenses
 * Logs a new expense associated with the owned trip and authenticated user.
 */
export async function POST(
  req: NextRequest,
  context: TripExpensesRouteContext
) {
  try {
    const { user } = await requireAuth(req);
    const { tripId } = await context.params;
    const validTripId = tripIdParamSchema.parse(tripId);

    const body = await parseJsonBody(req);
    const validatedData = createExpenseSchema.parse(body);

    const expense = await createExpenseForTrip(
      validTripId,
      user.id,
      validatedData
    );

    return jsonSuccess(
      {
        expense,
        message: "Expense recorded successfully",
      },
      201
    );
  } catch (err) {
    return handleApiError(err);
  }
}
