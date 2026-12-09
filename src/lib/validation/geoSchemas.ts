import { z } from "zod";
import { ACTIVITY_CATEGORIES } from "@/lib/validation/activitySchemas";

export const DISCOVERY_CATEGORIES = [
  "all",
  "popular",
  "attraction",
  "historical",
  "beach",
  "nature",
  "mountain",
  "waterfall",
  "religious",
  "museum",
  "adventure",
  "wildlife",
  "family",
  "hidden_gem",
  "food",
  "lodging",
  "shopping",
  "entertainment",
] as const;

export const DISCOVERY_SORT_MODES = ["popularity", "distance"] as const;

export const geoCountriesQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
});

export const geoCountryCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{2,3}$/, "Country code must be a 2- or 3-letter ISO 3166 code");

export const geoCitiesQuerySchema = z.object({
  countryCode: geoCountryCodeSchema,
  stateCode: z.string().trim().max(16).optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(200).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(48),
});

export const geoSearchQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(2, "Search query must be at least 2 characters")
    .max(160, "Search query cannot exceed 160 characters"),
  countryCode: geoCountryCodeSchema.optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  limit: z.coerce.number().int().min(1).max(25).default(12),
  autocomplete: z
    .union([z.boolean(), z.enum(["true", "false", "1", "0"])])
    .transform((v) => v === true || v === "true" || v === "1")
    .optional(),
  worldwide: z
    .union([z.boolean(), z.enum(["true", "false", "1", "0"])])
    .transform((v) => v === true || v === "true" || v === "1")
    .optional(),
});

export const geoDiscoverQuerySchema = z.object({
  q: z.string().trim().max(160).optional(),
  placeName: z.string().trim().max(160).optional(),
  countryCode: geoCountryCodeSchema.optional(),
  stateCode: z.string().trim().max(16).optional(),
  city: z.string().trim().max(120).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  category: z.enum(DISCOVERY_CATEGORIES).default("all"),
  sort: z.enum(DISCOVERY_SORT_MODES).default("popularity"),
  radiusKm: z.coerce.number().min(1).max(60).default(10),
  offset: z.coerce.number().int().min(0).max(200).default(0),
  limit: z.coerce.number().int().min(1).max(30).default(12),
});

export const createSavedPlaceSchema = z.object({
  placeName: z
    .string()
    .trim()
    .min(1, "Place name is required")
    .max(180, "Place name cannot exceed 180 characters"),
  location: z
    .string()
    .trim()
    .min(1, "Location description is required")
    .max(255, "Location cannot exceed 255 characters"),
  country: z
    .string()
    .trim()
    .min(1, "Country is required")
    .max(100, "Country cannot exceed 100 characters"),
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  category: z.enum(ACTIVITY_CATEGORIES).default("tourism"),
});

export const savedPlaceIdSchema = z.string().uuid("Invalid saved place ID format");

export const geoReverseQuerySchema = z.object({
  lat: z
    .string()
    .trim()
    .min(1, "Latitude is required")
    .transform((v) => Number(v))
    .refine((v) => Number.isFinite(v) && v >= -90 && v <= 90, {
      message: "Latitude must be a valid number between -90 and 90",
    }),
  lng: z
    .string()
    .trim()
    .min(1, "Longitude is required")
    .transform((v) => Number(v))
    .refine((v) => Number.isFinite(v) && v >= -180 && v <= 180, {
      message: "Longitude must be a valid number between -180 and 180",
    }),
  lang: z
    .string()
    .trim()
    .regex(/^[a-z]{2}(-[A-Z]{2})?$/, "Invalid language code")
    .optional(),
});

export const geoImagesQuerySchema = z.object({
  placeName: z
    .string()
    .trim()
    .min(1, "Place name is required")
    .max(180, "Place name cannot exceed 180 characters"),
  city: z.string().trim().max(120).optional(),
  region: z.string().trim().max(120).optional(),
  country: z.string().trim().max(100).optional(),
  countryCode: geoCountryCodeSchema.optional(),
  category: z.string().trim().max(60).optional(),
  subcategory: z.string().trim().max(100).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  limit: z.coerce.number().int().min(1).max(12).default(8),
});
