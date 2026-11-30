import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { verifyOwnership } from "@/lib/services/profileService";
import {
  hasValidCurrencyPrecision,
  roundMoney,
  sumMoney,
} from "@/lib/money";
import {
  CreateExpenseInput,
  EXPENSE_CATEGORIES,
  ListExpensesQuery,
  UpdateExpenseInput,
} from "@/lib/validation/expenseSchemas";

export class ExpenseServiceError extends Error {
  code: string;
  statusCode: number;

  constructor(message: string, code = "EXPENSE_ERROR", statusCode = 400) {
    super(message);
    this.name = "ExpenseServiceError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

/**
 * Lists expenses for an owned trip with sorting, optional category filtering,
 * and currency-safe summary totals.
 */
export async function listTripExpensesForUser(
  tripId: string,
  authenticatedUserId: string,
  query: ListExpensesQuery
) {
  const trip = await prisma.trips.findUnique({
    where: { id: tripId },
    select: {
      id: true,
      userId: true,
      currency: true,
      budget: {
        select: {
          currency: true,
        },
      },
    },
  });

  if (!trip) {
    throw new ExpenseServiceError("Trip not found", "TRIP_NOT_FOUND", 404);
  }

  verifyOwnership(trip.userId, authenticatedUserId);

  const primaryCurrency = (trip.budget?.currency || trip.currency || "USD").toUpperCase();

  const where: Prisma.ExpensesWhereInput = {
    tripId,
    userId: authenticatedUserId,
  };
  if (query.category) {
    where.category = query.category;
  }

  const orderBy: Prisma.ExpensesOrderByWithRelationInput[] = [
    { [query.sortBy]: query.order },
    { createdAt: "desc" },
  ];

  const expenses = await prisma.expenses.findMany({
    where,
    orderBy,
  });

  const matchingAmounts: number[] = [];
  const amountsByCategory: Record<string, number[]> = {};
  for (const cat of EXPENSE_CATEGORIES) {
    amountsByCategory[cat] = [];
  }
  const foreignAmountsByCurrency: Record<string, number[]> = {};

  for (const exp of expenses) {
    const expCurr = (exp.currency || primaryCurrency).toUpperCase();
    if (expCurr !== primaryCurrency) {
      if (!foreignAmountsByCurrency[expCurr]) {
        foreignAmountsByCurrency[expCurr] = [];
      }
      foreignAmountsByCurrency[expCurr].push(exp.amount);
      continue;
    }

    matchingAmounts.push(exp.amount);
    const catKey = amountsByCategory[exp.category] ? exp.category : "extra";
    amountsByCategory[catKey].push(exp.amount);
  }

  const byCategory: Record<string, number> = {};
  for (const cat of EXPENSE_CATEGORIES) {
    byCategory[cat] = sumMoney(amountsByCategory[cat], primaryCurrency);
  }

  const unconvertedForeignTotals: Record<string, number> = {};
  for (const [curr, vals] of Object.entries(foreignAmountsByCurrency)) {
    unconvertedForeignTotals[curr] = sumMoney(vals, curr);
  }

  return {
    expenses,
    count: expenses.length,
    summary: {
      currency: primaryCurrency,
      totalAmount: sumMoney(matchingAmounts, primaryCurrency),
      byCategory,
      hasCurrencyMismatch: Object.keys(unconvertedForeignTotals).length > 0,
      unconvertedForeignTotals,
    },
  };
}

/**
 * Creates a new expense tied strictly to the authenticated user and owned trip.
 * Prevents currency mixing and enforces currency decimal precision.
 */
export async function createExpenseForTrip(
  tripId: string,
  authenticatedUserId: string,
  input: CreateExpenseInput
) {
  return await prisma.$transaction(async (tx) => {
    const trip = await tx.trips.findUnique({
      where: { id: tripId },
      select: {
        id: true,
        userId: true,
        currency: true,
        budget: {
          select: {
            currency: true,
          },
        },
      },
    });

    if (!trip) {
      throw new ExpenseServiceError("Trip not found", "TRIP_NOT_FOUND", 404);
    }

    verifyOwnership(trip.userId, authenticatedUserId);

    const tripCurrency = (trip.budget?.currency || trip.currency || "USD").toUpperCase();
    const targetCurrency = (input.currency ?? tripCurrency).toUpperCase();

    if (targetCurrency !== tripCurrency) {
      throw new ExpenseServiceError(
        `Expense currency (${targetCurrency}) must match trip currency (${tripCurrency})`,
        "CURRENCY_MISMATCH",
        422
      );
    }

    if (!hasValidCurrencyPrecision(input.amount, targetCurrency)) {
      throw new ExpenseServiceError(
        `Amount exceeds allowed decimal precision for currency ${targetCurrency}`,
        "INVALID_CURRENCY_PRECISION",
        422
      );
    }

    return await tx.expenses.create({
      data: {
        userId: authenticatedUserId,
        tripId: trip.id,
        category: input.category,
        description: input.description,
        amount: roundMoney(input.amount, targetCurrency),
        currency: targetCurrency,
        expenseDate: input.expenseDate ?? new Date(),
      },
    });
  });
}

/**
 * Retrieves an individual expense after verifying ownership through parent Trip and User.
 */
export async function getExpenseByIdForUser(
  expenseId: string,
  authenticatedUserId: string
) {
  const expense = await prisma.expenses.findUnique({
    where: { id: expenseId },
    include: {
      trip: {
        select: {
          id: true,
          userId: true,
          tripName: true,
          currency: true,
        },
      },
    },
  });

  if (!expense) {
    throw new ExpenseServiceError("Expense not found", "EXPENSE_NOT_FOUND", 404);
  }

  verifyOwnership(expense.trip.userId, authenticatedUserId);
  verifyOwnership(expense.userId, authenticatedUserId);

  const { trip, ...expenseFields } = expense;
  return {
    ...expenseFields,
    trip: {
      id: trip.id,
      tripName: trip.tripName,
      currency: trip.currency,
    },
  };
}

/**
 * Updates permitted fields of an expense after verifying ownership and currency consistency.
 */
export async function updateExpenseForUser(
  expenseId: string,
  authenticatedUserId: string,
  input: UpdateExpenseInput
) {
  return await prisma.$transaction(async (tx) => {
    const existing = await tx.expenses.findUnique({
      where: { id: expenseId },
      include: {
        trip: {
          select: {
            id: true,
            userId: true,
            currency: true,
            budget: {
              select: {
                currency: true,
              },
            },
          },
        },
      },
    });

    if (!existing) {
      throw new ExpenseServiceError("Expense not found", "EXPENSE_NOT_FOUND", 404);
    }

    verifyOwnership(existing.trip.userId, authenticatedUserId);
    verifyOwnership(existing.userId, authenticatedUserId);

    const tripCurrency = (
      existing.trip.budget?.currency ||
      existing.trip.currency ||
      "USD"
    ).toUpperCase();
    const targetCurrency = (
      input.currency ??
      existing.currency ??
      tripCurrency
    ).toUpperCase();

    if (targetCurrency !== tripCurrency) {
      throw new ExpenseServiceError(
        `Expense currency (${targetCurrency}) must match trip currency (${tripCurrency})`,
        "CURRENCY_MISMATCH",
        422
      );
    }

    const effectiveAmount = input.amount ?? existing.amount;
    if (!hasValidCurrencyPrecision(effectiveAmount, targetCurrency)) {
      throw new ExpenseServiceError(
        `Amount exceeds allowed decimal precision for currency ${targetCurrency}`,
        "INVALID_CURRENCY_PRECISION",
        422
      );
    }

    const updateData: Prisma.ExpensesUpdateInput = {};
    if (input.category !== undefined) updateData.category = input.category;
    if (input.description !== undefined)
      updateData.description = input.description;
    if (input.amount !== undefined)
      updateData.amount = roundMoney(input.amount, targetCurrency);
    if (input.currency !== undefined) updateData.currency = targetCurrency;
    if (input.expenseDate !== undefined)
      updateData.expenseDate = input.expenseDate;

    return await tx.expenses.update({
      where: { id: expenseId },
      data: updateData,
    });
  });
}

/**
 * Safely deletes an expense after verifying ownership through parent Trip and User.
 */
export async function deleteExpenseForUser(
  expenseId: string,
  authenticatedUserId: string
) {
  return await prisma.$transaction(async (tx) => {
    const existing = await tx.expenses.findUnique({
      where: { id: expenseId },
      select: {
        id: true,
        userId: true,
        tripId: true,
        trip: {
          select: {
            userId: true,
          },
        },
      },
    });

    if (!existing) {
      throw new ExpenseServiceError("Expense not found", "EXPENSE_NOT_FOUND", 404);
    }

    verifyOwnership(existing.trip.userId, authenticatedUserId);
    verifyOwnership(existing.userId, authenticatedUserId);

    await tx.expenses.delete({
      where: { id: expenseId },
    });

    return {
      deleted: true,
      expenseId: existing.id,
      tripId: existing.tripId,
    };
  });
}
