import { z } from "zod";
import { hasValidCurrencyPrecision } from "@/lib/money";

const nonNegativeCostField = z
  .number()
  .finite("Cost must be a valid finite number")
  .min(0, "Budget cost cannot be negative")
  .max(100000000, "Budget cost exceeds maximum allowed value");

export const upsertBudgetSchema = z
  .object({
    accommodationCost: nonNegativeCostField.default(0),
    flightCost: nonNegativeCostField.default(0),
    foodCost: nonNegativeCostField.default(0),
    transportCost: nonNegativeCostField.default(0),
    activitiesCost: nonNegativeCostField.default(0),
    shoppingCost: nonNegativeCostField.default(0),
    miscellaneousCost: nonNegativeCostField.default(0),
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/, "Currency must be a 3-letter ISO code (e.g., USD)")
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.currency) return;
    const costKeys = [
      "accommodationCost",
      "flightCost",
      "foodCost",
      "transportCost",
      "activitiesCost",
      "shoppingCost",
      "miscellaneousCost",
    ] as const;

    for (const key of costKeys) {
      if (!hasValidCurrencyPrecision(data[key], data.currency)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Invalid decimal precision for currency ${data.currency}`,
          path: [key],
        });
      }
    }
  });

export type UpsertBudgetInput = z.infer<typeof upsertBudgetSchema>;
