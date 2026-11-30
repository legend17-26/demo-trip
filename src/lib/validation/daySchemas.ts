import { z } from "zod";

const optionalDayDateField = z
  .union([z.string(), z.date(), z.null()])
  .optional()
  .transform((val, ctx) => {
    if (val === undefined) return undefined;
    if (val === null || val === "") return null;
    const parsed = val instanceof Date ? val : new Date(val);
    if (Number.isNaN(parsed.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Invalid date format. Use ISO 8601 date string.",
      });
      return z.NEVER;
    }
    return parsed;
  });

export const dayIdParamSchema = z.string().uuid("Invalid day ID format");

export const createDaySchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Day title is required")
    .max(150, "Day title cannot exceed 150 characters"),
  description: z
    .string()
    .trim()
    .max(2000, "Day description cannot exceed 2000 characters")
    .nullable()
    .optional(),
  date: optionalDayDateField,
  dayNumber: z
    .number()
    .int("Day number must be a whole number")
    .min(1, "Day number must be at least 1")
    .max(30, "Day number cannot exceed 30")
    .optional(),
});

export const updateDaySchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Day title cannot be empty")
      .max(150, "Day title cannot exceed 150 characters")
      .optional(),
    description: z
      .string()
      .trim()
      .max(2000, "Day description cannot exceed 2000 characters")
      .nullable()
      .optional(),
    date: optionalDayDateField,
    dayNumber: z
      .number()
      .int("Day number must be a whole number")
      .min(1, "Day number must be at least 1")
      .max(30, "Day number cannot exceed 30")
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one updatable day field must be provided",
  });

export const reorderDaysSchema = z
  .object({
    orderedDayIds: z
      .array(z.string().uuid("Each day ID must be a valid UUID"))
      .min(1, "orderedDayIds must contain at least one day ID")
      .max(30, "Cannot reorder more than 30 days"),
  })
  .refine((data) => new Set(data.orderedDayIds).size === data.orderedDayIds.length, {
    message: "orderedDayIds must not contain duplicate day IDs",
    path: ["orderedDayIds"],
  });

export type CreateDayInput = z.infer<typeof createDaySchema>;
export type UpdateDayInput = z.infer<typeof updateDaySchema>;
export type ReorderDaysInput = z.infer<typeof reorderDaysSchema>;
