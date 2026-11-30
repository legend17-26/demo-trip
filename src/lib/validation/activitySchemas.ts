import { z } from "zod";

export const ACTIVITY_CATEGORIES = [
  "sight",
  "tourism",
  "lodging",
  "dining",
  "transit",
] as const;

const TIME_24H_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

const optionalTimeField = z
  .union([z.string(), z.null()])
  .optional()
  .transform((val, ctx) => {
    if (val === undefined) return undefined;
    if (val === null) return null;
    const trimmed = val.trim();
    if (trimmed === "") return null;
    if (!TIME_24H_REGEX.test(trimmed)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Time must be in 24-hour HH:MM format (e.g., 09:00 or 14:30)",
      });
      return z.NEVER;
    }
    return trimmed;
  });

export const activityIdParamSchema = z
  .string()
  .uuid("Invalid activity ID format");

export const createActivitySchema = z
  .object({
    activityName: z
      .string()
      .trim()
      .min(1, "Activity name is required")
      .max(150, "Activity name cannot exceed 150 characters"),
    description: z
      .string()
      .trim()
      .max(2000, "Description cannot exceed 2000 characters")
      .nullable()
      .optional(),
    location: z
      .string()
      .trim()
      .max(255, "Location cannot exceed 255 characters")
      .nullable()
      .optional(),
    estimatedCost: z
      .number()
      .finite("Estimated cost must be a valid number")
      .min(0, "Estimated cost cannot be negative")
      .max(100000000, "Estimated cost exceeds maximum allowed value")
      .default(0),
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/, "Currency must be a 3-letter ISO code (e.g., USD)")
      .optional(),
    startTime: optionalTimeField,
    endTime: optionalTimeField,
    category: z.enum(ACTIVITY_CATEGORIES).default("sight"),
  })
  .superRefine((data, ctx) => {
    if (data.startTime && data.endTime && data.endTime < data.startTime) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "End time cannot be earlier than start time",
        path: ["endTime"],
      });
    }
  });

export const updateActivitySchema = z
  .object({
    activityName: z
      .string()
      .trim()
      .min(1, "Activity name cannot be empty")
      .max(150, "Activity name cannot exceed 150 characters")
      .optional(),
    description: z
      .string()
      .trim()
      .max(2000, "Description cannot exceed 2000 characters")
      .nullable()
      .optional(),
    location: z
      .string()
      .trim()
      .max(255, "Location cannot exceed 255 characters")
      .nullable()
      .optional(),
    estimatedCost: z
      .number()
      .finite("Estimated cost must be a valid number")
      .min(0, "Estimated cost cannot be negative")
      .max(100000000, "Estimated cost exceeds maximum allowed value")
      .optional(),
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/, "Currency must be a 3-letter ISO code (e.g., USD)")
      .optional(),
    startTime: optionalTimeField,
    endTime: optionalTimeField,
    category: z.enum(ACTIVITY_CATEGORIES).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one updatable activity field must be provided",
  })
  .superRefine((data, ctx) => {
    if (data.startTime && data.endTime && data.endTime < data.startTime) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "End time cannot be earlier than start time",
        path: ["endTime"],
      });
    }
  });

export type CreateActivityInput = z.infer<typeof createActivitySchema>;
export type UpdateActivityInput = z.infer<typeof updateActivitySchema>;
