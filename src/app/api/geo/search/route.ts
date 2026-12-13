import { NextRequest } from "next/server";
import { handleApiError, jsonSuccess } from "@/lib/apiResponse";
import { searchGlobalPlaces, searchGlobalPlacesAutocomplete } from "@/lib/geo";
import { getCountryByCode } from "@/lib/geo/countryDirectory";
import { checkRateLimit } from "@/lib/rateLimit";
import { geoSearchQuerySchema } from "@/lib/validation/geoSchemas";

export async function GET(req: NextRequest) {
  try {
    const rateLimited = checkRateLimit(req, {
      namespace: "geo-search",
      maxRequests: 90,
      windowMs: 60 * 1000,
    });
    if (rateLimited) return rateLimited;
    const raw = Object.fromEntries(req.nextUrl.searchParams.entries());
    const parsed = geoSearchQuerySchema.parse(raw);

    let isoCode: string | undefined;
    if (parsed.countryCode) {
      isoCode = getCountryByCode(parsed.countryCode)?.isoCode || parsed.countryCode;
    }

    if (parsed.autocomplete) {
      const result = await searchGlobalPlacesAutocomplete({
        query: parsed.q,
        countryCode: isoCode,
        worldwide: parsed.worldwide,
        latitude: parsed.lat,
        longitude: parsed.lng,
        limit: Math.min(8, Math.max(1, parsed.limit || 8)),
      });

      return jsonSuccess(
        {
          query: parsed.q,
          provider: result.provider,
          cached: result.cached,
          scope: result.scope,
          preferredCountryCode: result.preferredCountryCode,
          count: result.items.length,
          places: result.items,
        },
        200,
        { "Cache-Control": "public, max-age=120, s-maxage=300, stale-while-revalidate=600" }
      );
    }

    const result = await searchGlobalPlaces({
      query: parsed.q,
      countryCode: isoCode,
      worldwide: parsed.worldwide,
      latitude: parsed.lat,
      longitude: parsed.lng,
      limit: parsed.limit,
    });

    return jsonSuccess(
      {
        query: parsed.q,
        provider: result.provider,
        cached: result.cached,
        count: result.items.length,
        places: result.items,
      },
      200,
      { "Cache-Control": "public, max-age=120, s-maxage=300, stale-while-revalidate=600" }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
