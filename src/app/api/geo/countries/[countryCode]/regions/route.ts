import { NextRequest } from "next/server";
import { handleApiError, jsonError, jsonSuccess } from "@/lib/apiResponse";
import {
  getCitiesForHierarchy,
  getCountryByCode,
  getStatesForCountry,
} from "@/lib/geo/countryDirectory";
import { geoCountryCodeSchema } from "@/lib/validation/geoSchemas";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ countryCode: string }> }
) {
  try {
    const { countryCode } = await context.params;
    const validCode = geoCountryCodeSchema.parse(countryCode);
    const country = getCountryByCode(validCode);

    if (!country) {
      return jsonError("Country not found", "NOT_FOUND", 404);
    }

    const search = req.nextUrl.searchParams.get("search") || undefined;
    const regions = getStatesForCountry(country.isoCode, search);

    // Some small sovereign states/city-states have 0 ISO subdivisions; provide cities directly
    const directCities =
      regions.length === 0
        ? getCitiesForHierarchy({ countryCode: country.isoCode, limit: 50 }).items
        : [];

    return jsonSuccess(
      {
        country,
        totalRegions: regions.length,
        regions,
        directCities,
      },
      200,
      { "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
