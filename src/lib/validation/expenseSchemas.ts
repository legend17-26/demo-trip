import { z } from "zod";
import { hasValidCurrencyPrecision } from "@/lib/money";

export const EXPENSE_CATEGORIES = [
  "hotel",
  "flight",
  "food",
  "transport",
  "shopping",
  "activities",
  "extra",
] as const;

export const EXPENSE_SORT_FIELDS = [
  "expenseDate",
  "amount",
  "createdAt",
  "category",
] as const;

const optionalExpenseDateField = z
  .union([z.string(), z.date()])
  .optional()
  .transform((val, ctx) => {
    if (val === undefined) return undefined;
    const parsed = val instanceof Date ? val : new Date(val);
    if (Number.isNaN(parsed.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Invalid expenseDate format. Use ISO 8601 date string.",
      });
      return z.NEVER;
    }
    return parsed;
  });

export const expenseIdParamSchema = z
  .string()
  .uuid("Invalid expense ID format");

export const listExpensesQuerySchema = z.object({
  category: z.enum(EXPENSE_CATEGORIES).optional(),
  sortBy: z.enum(EXPENSE_SORT_FIELDS).default("expenseDate"),
  order: z.enum(["asc", "desc"]).default("desc"),
});

export const createExpenseSchema = z
  .object({
    category: z.enum(EXPENSE_CATEGORIES),
    description: z
      .string()
      .trim()
      .min(1, "Expense description is required")
      .max(255, "Expense description cannot exceed 255 characters"),
    amount: z
      .number()
      .finite("Expense amount must be a valid finite number")
      .gt(0, "Expense amount must be greater than zero")
      .max(100000000, "Expense amount exceeds maximum allowed value"),
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/, "Currency must be a 3-letter ISO code (e.g., USD)")
      .optional(),
    expenseDate: optionalExpenseDateField,
  })
  .superRefine((data, ctx) => {
    if (
      data.currency &&
      !hasValidCurrencyPrecision(data.amount, data.currency)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Expense amount exceeds allowed decimal precision for currency ${data.currency}`,
        path: ["amount"],
      });
    }
  });

export const updateExpenseSchema = z
  .object({
    category: z.enum(EXPENSE_CATEGORIES).optional(),
    description: z
      .string()
      .trim()
      .min(1, "Expense description cannot be empty")
      .max(255, "Expense description cannot exceed 255 characters")
      .optional(),
    amount: z
      .number()
      .finite("Expense amount must be a valid finite number")
      .gt(0, "Expense amount must be greater than zero")
      .max(100000000, "Expense amount exceeds maximum allowed value")
      .optional(),
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/, "Currency must be a 3-letter ISO code (e.g., USD)")
      .optional(),
    expenseDate: optionalExpenseDateField,
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one updatable expense field must be provided",
  })
  .superRefine((data, ctx) => {
    if (
      data.currency &&
      data.amount !== undefined &&
      !hasValidCurrencyPrecision(data.amount, data.currency)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Expense amount exceeds allowed decimal precision for currency ${data.currency}`,
        path: ["amount"],
      });
    }
  });

export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;
export type UpdateExpenseInput = z.infer<typeof updateExpenseSchema>;
export type ListExpensesQuery = z.infer<typeof listExpensesQuerySchema>;
