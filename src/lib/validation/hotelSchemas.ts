import { z } from "zod";
import { geoCountryCodeSchema } from "@/lib/validation/geoSchemas";

export const ACCOMMODATION_CATEGORY_FILTERS = [
  "all",
  "hotel",
  "hostel",
  "motel",
  "guest_house",
  "apartment",
] as const;

export const hotelDiscoverQuerySchema = z.object({
  q: z.string().trim().min(2, "Destination query must be at least 2 characters").max(160).optional(),
  destination: z.string().trim().min(2, "Destination must be at least 2 characters").max(160).optional(),
  city: z.string().trim().max(120).optional(),
  countryCode: geoCountryCodeSchema.optional(),
  lat: z.coerce.number().finite().min(-90).max(90).optional(),
  lng: z.coerce.number().finite().min(-180).max(180).optional(),
  radiusKm: z.coerce.number().finite().min(0.5).max(25).default(5),
  category: z.enum(ACCOMMODATION_CATEGORY_FILTERS).default("hotel"),
  limit: z.coerce.number().int().min(1).max(40).default(24),
  enrichImages: z
    .union([z.boolean(), z.enum(["true", "false", "1", "0"])])
    .transform((v) => v === true || v === "true" || v === "1")
    .optional(),
});

export type HotelDiscoverQuery = z.infer<typeof hotelDiscoverQuerySchema>;
