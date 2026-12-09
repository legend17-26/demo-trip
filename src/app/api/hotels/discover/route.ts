import { NextRequest } from "next/server";
import { handleApiError, jsonError, jsonSuccess } from "@/lib/apiResponse";
import {
  discoverHotelsWithOverpass,
  OverpassError,
  resolveHotelSearchCenter,
} from "@/lib/hotels";
import { checkRateLimit } from "@/lib/rateLimit";
import { hotelDiscoverQuerySchema } from "@/lib/validation/hotelSchemas";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET(req: NextRequest) {
  try {
    const rateLimited = checkRateLimit(req, {
      namespace: "hotels-discover",
      maxRequests: 25,
      windowMs: 60 * 1000,
    });
    if (rateLimited) return rateLimited;

    const raw = Object.fromEntries(req.nextUrl.searchParams.entries());
    const parsed = hotelDiscoverQuerySchema.parse(raw);

    const hasCoordinates = parsed.lat !== undefined && parsed.lng !== undefined;
    const hasDestination = Boolean(parsed.q || parsed.destination || parsed.city);

    if (!hasCoordinates && !hasDestination) {
      return jsonError(
        "Provide a destination name (q) or valid latitude/longitude coordinates to discover hotels.",
        "MISSING_DESTINATION",
        422
      );
    }

    const center = await resolveHotelSearchCenter({
      q: parsed.q,
      destination: parsed.destination,
      city: parsed.city,
      countryCode: parsed.countryCode,
      lat: parsed.lat,
      lng: parsed.lng,
    });

    if (!center) {
      return jsonError(
        "Could not resolve destination coordinates. Try a city or landmark name.",
        "DESTINATION_NOT_FOUND",
        404
      );
    }

    const result = await discoverHotelsWithOverpass({
      latitude: center.latitude,
      longitude: center.longitude,
      placeName: center.placeName,
      countryName: center.country,
      countryCode: center.countryCode,
      searchQuery: center.searchQuery || undefined,
      searchMode: center.searchMode,
      radiusKm: parsed.radiusKm,
      category: parsed.category,
      limit: parsed.limit,
      enrichImages: parsed.enrichImages,
    });

    return jsonSuccess(result);
  } catch (err) {
    if (err instanceof OverpassError) {
      return jsonError(err.message, err.code, err.statusCode);
    }
    return handleApiError(err);
  }
}
