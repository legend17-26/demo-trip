import { NextRequest } from "next/server";
import { requireAuth, parseJsonBody } from "@/lib/authGuard";
import {
  expenseIdParamSchema,
  updateExpenseSchema,
} from "@/lib/validation/expenseSchemas";
import {
  deleteExpenseForUser,
  getExpenseByIdForUser,
  updateExpenseForUser,
} from "@/lib/services/expenseService";
import { jsonSuccess, handleApiError } from "@/lib/apiResponse";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type ExpenseRouteContext = {
  params: Promise<{ expenseId: string }>;
};

/**
 * GET /api/expenses/[expenseId]
 * Retrieves an individual expense after verifying ownership through its parent trip.
 */
export async function GET(req: NextRequest, context: ExpenseRouteContext) {
  try {
    const { user } = await requireAuth(req);
    const { expenseId } = await context.params;
    const validExpenseId = expenseIdParamSchema.parse(expenseId);

    const expense = await getExpenseByIdForUser(validExpenseId, user.id);

    return jsonSuccess({ expense }, 200, {
      "Cache-Control": "no-store, no-cache, must-revalidate",
    });
  } catch (err) {
    return handleApiError(err);
  }
}

/**
 * PATCH /api/expenses/[expenseId]
 * Updates permitted fields on an expense after verifying ownership.
 */
export async function PATCH(req: NextRequest, context: ExpenseRouteContext) {
  try {
    const { user } = await requireAuth(req);
    const { expenseId } = await context.params;
    const validExpenseId = expenseIdParamSchema.parse(expenseId);

    const body = await parseJsonBody(req);
    const validatedData = updateExpenseSchema.parse(body);

    const expense = await updateExpenseForUser(
      validExpenseId,
      user.id,
      validatedData
    );

    return jsonSuccess({
      expense,
      message: "Expense updated successfully",
    });
  } catch (err) {
    return handleApiError(err);
  }
}

/**
 * DELETE /api/expenses/[expenseId]
 * Safely deletes an expense after verifying ownership.
 */
export async function DELETE(req: NextRequest, context: ExpenseRouteContext) {
  try {
    const { user } = await requireAuth(req);
    const { expenseId } = await context.params;
    const validExpenseId = expenseIdParamSchema.parse(expenseId);

    const result = await deleteExpenseForUser(validExpenseId, user.id);

    return jsonSuccess({
      ...result,
      message: "Expense deleted successfully",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
