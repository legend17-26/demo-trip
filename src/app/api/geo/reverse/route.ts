import { NextRequest } from "next/server";
import { handleApiError, jsonError, jsonSuccess } from "@/lib/apiResponse";
import { reverseGeocodeCoordinates } from "@/lib/geo";
import { checkRateLimit } from "@/lib/rateLimit";
import { geoReverseQuerySchema } from "@/lib/validation/geoSchemas";

export async function GET(req: NextRequest) {
  try {
    const rateLimited = checkRateLimit(req, {
      namespace: "geo-reverse",
      maxRequests: 45,
      windowMs: 60 * 1000,
    });
    if (rateLimited) return rateLimited;

    const raw = Object.fromEntries(req.nextUrl.searchParams.entries());
    const parsed = geoReverseQuerySchema.parse(raw);

    const result = await reverseGeocodeCoordinates({
      latitude: parsed.lat,
      longitude: parsed.lng,
      lang: parsed.lang,
    });

    if (!result.address) {
      return jsonError(
        "No readable address found for the supplied coordinates.",
        "ADDRESS_NOT_FOUND",
        404
      );
    }

    return jsonSuccess({
      coordinates: {
        latitude: parsed.lat,
        longitude: parsed.lng,
      },
      address: result.address,
      provider: result.provider,
      cached: result.cached,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
