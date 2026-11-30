import { z } from "zod";

export const TRAVEL_TYPES = ["Solo", "Couple", "Family", "Friends"] as const;
export const BUDGET_TIERS = ["budget", "moderate", "luxury"] as const;
export const TRIP_STATUSES = ["DRAFT", "ACTIVE", "COMPLETED", "CANCELLED"] as const;
export const TRIP_SORT_FIELDS = [
  "createdAt",
  "updatedAt",
  "startDate",
  "estimatedBudget",
  "tripName",
] as const;

const optionalDateField = z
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

export const tripIdParamSchema = z.string().uuid("Invalid trip ID format");

export const listTripsQuerySchema = z.object({
  status: z.enum(TRIP_STATUSES).optional(),
  search: z.string().trim().max(100).optional(),
  sortBy: z.enum(TRIP_SORT_FIELDS).default("createdAt"),
  order: z.enum(["asc", "desc"]).default("desc"),
});

export const createTripSchema = z
  .object({
    tripName: z
      .string()
      .trim()
      .min(1, "Trip name is required")
      .max(150, "Trip name cannot exceed 150 characters"),
    destination: z
      .string()
      .trim()
      .min(1, "Destination is required")
      .max(150, "Destination cannot exceed 150 characters"),
    country: z
      .string()
      .trim()
      .min(1, "Country is required")
      .max(100, "Country cannot exceed 100 characters"),
    startDate: optionalDateField,
    endDate: optionalDateField,
    numberOfDays: z
      .number()
      .int("Number of days must be a whole number")
      .min(1, "Trip must be at least 1 day")
      .max(30, "Trip cannot exceed 30 days")
      .optional(),
    numberOfTravellers: z
      .number()
      .int("Number of travellers must be a whole number")
      .min(1, "At least 1 traveller is required")
      .max(50, "Number of travellers cannot exceed 50")
      .default(1),
    travelType: z.enum(TRAVEL_TYPES).default("Solo"),
    budgetTier: z.enum(BUDGET_TIERS).default("moderate"),
    estimatedBudget: z
      .number()
      .finite("Estimated budget must be a valid number")
      .min(0, "Estimated budget cannot be negative")
      .max(100000000, "Estimated budget exceeds maximum allowed value")
      .default(0),
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/, "Currency must be a 3-letter ISO code (e.g., USD)")
      .default("USD"),
    status: z.enum(TRIP_STATUSES).default("ACTIVE"),
  })
  .superRefine((data, ctx) => {
    if (data.startDate && data.endDate) {
      if (data.endDate.getTime() < data.startDate.getTime()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "End date cannot be earlier than start date",
          path: ["endDate"],
        });
      }
    }
  });

export const updateTripSchema = z
  .object({
    tripName: z
      .string()
      .trim()
      .min(1, "Trip name cannot be empty")
      .max(150, "Trip name cannot exceed 150 characters")
      .optional(),
    destination: z
      .string()
      .trim()
      .min(1, "Destination cannot be empty")
      .max(150, "Destination cannot exceed 150 characters")
      .optional(),
    country: z
      .string()
      .trim()
      .min(1, "Country cannot be empty")
      .max(100, "Country cannot exceed 100 characters")
      .optional(),
    startDate: optionalDateField,
    endDate: optionalDateField,
    numberOfDays: z
      .number()
      .int("Number of days must be a whole number")
      .min(1, "Trip must be at least 1 day")
      .max(30, "Trip cannot exceed 30 days")
      .optional(),
    numberOfTravellers: z
      .number()
      .int("Number of travellers must be a whole number")
      .min(1, "At least 1 traveller is required")
      .max(50, "Number of travellers cannot exceed 50")
      .optional(),
    travelType: z.enum(TRAVEL_TYPES).optional(),
    budgetTier: z.enum(BUDGET_TIERS).optional(),
    estimatedBudget: z
      .number()
      .finite("Estimated budget must be a valid number")
      .min(0, "Estimated budget cannot be negative")
      .max(100000000, "Estimated budget exceeds maximum allowed value")
      .optional(),
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/, "Currency must be a 3-letter ISO code (e.g., USD)")
      .optional(),
    status: z.enum(TRIP_STATUSES).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one updatable trip field must be provided",
  })
  .superRefine((data, ctx) => {
    if (data.startDate && data.endDate) {
      if (data.endDate.getTime() < data.startDate.getTime()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "End date cannot be earlier than start date",
          path: ["endDate"],
        });
      }
    }
  });

export type CreateTripInput = z.infer<typeof createTripSchema>;
export type UpdateTripInput = z.infer<typeof updateTripSchema>;
export type ListTripsQuery = z.infer<typeof listTripsQuerySchema>;
