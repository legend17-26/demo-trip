import { prisma } from "@/lib/prisma";
import { verifyOwnership } from "@/lib/services/profileService";
import {
  calculateUtilizationPercentage,
  hasValidCurrencyPrecision,
  roundMoney,
  subtractMoney,
  sumMoney,
  toMinorUnits,
} from "@/lib/money";
import { UpsertBudgetInput } from "@/lib/validation/budgetSchemas";
import { EXPENSE_CATEGORIES } from "@/lib/validation/expenseSchemas";

export class BudgetServiceError extends Error {
  code: string;
  statusCode: number;

  constructor(message: string, code = "BUDGET_ERROR", statusCode = 400) {
    super(message);
    this.name = "BudgetServiceError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

type ExpenseCategoryKey = (typeof EXPENSE_CATEGORIES)[number];

const CATEGORY_TO_BUDGET_FIELD: Record<
  ExpenseCategoryKey,
  | "accommodationCost"
  | "flightCost"
  | "foodCost"
  | "transportCost"
  | "activitiesCost"
  | "shoppingCost"
  | "miscellaneousCost"
> = {
  hotel: "accommodationCost",
  flight: "flightCost",
  food: "foodCost",
  transport: "transportCost",
  activities: "activitiesCost",
  shopping: "shoppingCost",
  extra: "miscellaneousCost",
};

/**
 * Retrieves the allocated budget, actual expenses, category breakdown,
 * remaining balance, and estimated-vs-actual comparisons for an owned trip.
 */
export async function getTripBudgetSummaryForUser(
  tripId: string,
  authenticatedUserId: string
) {
  const trip = await prisma.trips.findUnique({
    where: { id: tripId },
    include: {
      budget: true,
      expenses: {
        select: {
          id: true,
          category: true,
          amount: true,
          currency: true,
        },
      },
      tripDays: {
        select: {
          activities: {
            select: {
              estimatedCost: true,
              currency: true,
            },
          },
        },
      },
    },
  });

  if (!trip) {
    throw new BudgetServiceError("Trip not found", "TRIP_NOT_FOUND", 404);
  }

  verifyOwnership(trip.userId, authenticatedUserId);

  const primaryCurrency = (trip.budget?.currency || trip.currency || "USD").toUpperCase();

  const budgetRecord = trip.budget;
  const allocatedCategories = {
    accommodationCost: roundMoney(budgetRecord?.accommodationCost ?? 0, primaryCurrency),
    flightCost: roundMoney(budgetRecord?.flightCost ?? 0, primaryCurrency),
    foodCost: roundMoney(budgetRecord?.foodCost ?? 0, primaryCurrency),
    transportCost: roundMoney(budgetRecord?.transportCost ?? 0, primaryCurrency),
    activitiesCost: roundMoney(budgetRecord?.activitiesCost ?? 0, primaryCurrency),
    shoppingCost: roundMoney(budgetRecord?.shoppingCost ?? 0, primaryCurrency),
    miscellaneousCost: roundMoney(budgetRecord?.miscellaneousCost ?? 0, primaryCurrency),
  };

  const categoryAllocatedSum = sumMoney(
    Object.values(allocatedCategories),
    primaryCurrency
  );

  const totalAllocatedBudget =
    budgetRecord !== null
      ? budgetRecord.totalEstimatedCost > 0 || categoryAllocatedSum === 0
        ? roundMoney(budgetRecord.totalEstimatedCost, primaryCurrency)
        : categoryAllocatedSum
      : roundMoney(trip.estimatedBudget, primaryCurrency);

  // Separate matching-currency expenses from foreign-currency records so currencies are never mixed
  const matchingAmountsByCategory: Record<string, number[]> = {};
  for (const cat of EXPENSE_CATEGORIES) {
    matchingAmountsByCategory[cat] = [];
  }
  const allMatchingExpenseAmounts: number[] = [];
  const foreignAmountsByCurrency: Record<string, number[]> = {};

  for (const exp of trip.expenses) {
    const expCurrency = (exp.currency || primaryCurrency).toUpperCase();
    if (expCurrency !== primaryCurrency) {
      if (!foreignAmountsByCurrency[expCurrency]) {
        foreignAmountsByCurrency[expCurrency] = [];
      }
      foreignAmountsByCurrency[expCurrency].push(exp.amount);
      continue;
    }

    allMatchingExpenseAmounts.push(exp.amount);
    const key = EXPENSE_CATEGORIES.includes(exp.category as ExpenseCategoryKey)
      ? exp.category
      : "extra";
    matchingAmountsByCategory[key].push(exp.amount);
  }

  const totalActualExpenses = sumMoney(allMatchingExpenseAmounts, primaryCurrency);
  const remainingBudget = subtractMoney(
    totalAllocatedBudget,
    totalActualExpenses,
    primaryCurrency
  );
  const utilizationPercentage = calculateUtilizationPercentage(
    totalActualExpenses,
    totalAllocatedBudget,
    primaryCurrency
  );
  const isOverBudget =
    toMinorUnits(totalActualExpenses, primaryCurrency) >
    toMinorUnits(totalAllocatedBudget, primaryCurrency);

  const unconvertedForeignTotals: Record<string, number> = {};
  for (const [foreignCurr, amounts] of Object.entries(foreignAmountsByCurrency)) {
    unconvertedForeignTotals[foreignCurr] = sumMoney(amounts, foreignCurr);
  }

  // Compute category-wise allocated vs actual spending
  const categoryBreakdown: Record<
    string,
    {
      allocated: number;
      actual: number;
      remaining: number;
      utilizationPercentage: number;
    }
  > = {};

  for (const cat of EXPENSE_CATEGORIES) {
    const budgetField = CATEGORY_TO_BUDGET_FIELD[cat];
    const allocated = allocatedCategories[budgetField];
    const actual = sumMoney(matchingAmountsByCategory[cat], primaryCurrency);
    categoryBreakdown[cat] = {
      allocated,
      actual,
      remaining: subtractMoney(allocated, actual, primaryCurrency),
      utilizationPercentage: calculateUtilizationPercentage(
        actual,
        allocated,
        primaryCurrency
      ),
    };
  }

  // Sum planned activity costs in matching currency for estimated-vs-actual insight
  const matchingActivityCosts: number[] = [];
  for (const day of trip.tripDays) {
    for (const act of day.activities) {
      if ((act.currency || primaryCurrency).toUpperCase() === primaryCurrency) {
        matchingActivityCosts.push(act.estimatedCost);
      }
    }
  }
  const plannedActivitiesCost = sumMoney(matchingActivityCosts, primaryCurrency);

  return {
    tripId: trip.id,
    currency: primaryCurrency,
    allocatedBudget: {
      id: budgetRecord?.id ?? null,
      tripId: trip.id,
      ...allocatedCategories,
      totalEstimatedCost: totalAllocatedBudget,
      currency: primaryCurrency,
    },
    actualSpending: {
      totalExpenses: totalActualExpenses,
      expenseCount: allMatchingExpenseAmounts.length,
      byCategory: categoryBreakdown,
      hasCurrencyMismatch: Object.keys(unconvertedForeignTotals).length > 0,
      unconvertedForeignTotals,
    },
    summary: {
      totalAllocatedBudget,
      totalActualExpenses,
      remainingBudget,
      utilizationPercentage,
      isOverBudget,
      plannedActivitiesCost,
      activitiesAllocatedVsActualDiff: subtractMoney(
        allocatedCategories.activitiesCost,
        categoryBreakdown.activities.actual,
        primaryCurrency
      ),
    },
  };
}

/**
 * Safely creates or updates a trip's Budgets record (upsert prevents duplicates)
 * and keeps Trips.estimatedBudget and Trips.currency synchronized.
 */
export async function upsertTripBudgetForUser(
  tripId: string,
  authenticatedUserId: string,
  input: UpsertBudgetInput
) {
  await prisma.$transaction(async (tx) => {
    const trip = await tx.trips.findUnique({
      where: { id: tripId },
      include: {
        budget: { select: { id: true, currency: true } },
        expenses: { select: { currency: true } },
      },
    });

    if (!trip) {
      throw new BudgetServiceError("Trip not found", "TRIP_NOT_FOUND", 404);
    }

    verifyOwnership(trip.userId, authenticatedUserId);

    const targetCurrency = (
      input.currency ??
      trip.budget?.currency ??
      trip.currency ??
      "USD"
    ).toUpperCase();

    const costValues = [
      input.accommodationCost,
      input.flightCost,
      input.foodCost,
      input.transportCost,
      input.activitiesCost,
      input.shoppingCost,
      input.miscellaneousCost,
    ];

    for (const val of costValues) {
      if (!hasValidCurrencyPrecision(val, targetCurrency)) {
        throw new BudgetServiceError(
          `Cost values exceed decimal precision allowed for ${targetCurrency}`,
          "INVALID_CURRENCY_PRECISION",
          422
        );
      }
    }

    // Prevent switching budget currency if expenses already exist in another currency
    const conflictingExpense = trip.expenses.find(
      (e) => (e.currency || targetCurrency).toUpperCase() !== targetCurrency
    );
    if (conflictingExpense) {
      throw new BudgetServiceError(
        `Cannot set budget currency to ${targetCurrency} while expenses exist in ${conflictingExpense.currency}`,
        "CURRENCY_CONFLICT",
        409
      );
    }

    const rounded = {
      accommodationCost: roundMoney(input.accommodationCost, targetCurrency),
      flightCost: roundMoney(input.flightCost, targetCurrency),
      foodCost: roundMoney(input.foodCost, targetCurrency),
      transportCost: roundMoney(input.transportCost, targetCurrency),
      activitiesCost: roundMoney(input.activitiesCost, targetCurrency),
      shoppingCost: roundMoney(input.shoppingCost, targetCurrency),
      miscellaneousCost: roundMoney(input.miscellaneousCost, targetCurrency),
    };

    const totalEstimatedCost = sumMoney(Object.values(rounded), targetCurrency);

    await tx.budgets.upsert({
      where: { tripId },
      create: {
        tripId,
        ...rounded,
        totalEstimatedCost,
        currency: targetCurrency,
      },
      update: {
        ...rounded,
        totalEstimatedCost,
        currency: targetCurrency,
      },
    });

    await tx.trips.update({
      where: { id: tripId },
      data: {
        estimatedBudget: totalEstimatedCost,
        currency: targetCurrency,
      },
    });
  });

  return await getTripBudgetSummaryForUser(tripId, authenticatedUserId);
}
