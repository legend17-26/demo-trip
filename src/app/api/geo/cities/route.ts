import { NextRequest } from "next/server";
import { handleApiError, jsonError, jsonSuccess } from "@/lib/apiResponse";
import {
  getCitiesForHierarchy,
  getCountryByCode,
} from "@/lib/geo/countryDirectory";
import { geoCitiesQuerySchema } from "@/lib/validation/geoSchemas";

export async function GET(req: NextRequest) {
  try {
    const raw = Object.fromEntries(req.nextUrl.searchParams.entries());
    const parsed = geoCitiesQuerySchema.parse(raw);

    const country = getCountryByCode(parsed.countryCode);
    if (!country) {
      return jsonError("Country not found", "NOT_FOUND", 404);
    }

    const result = getCitiesForHierarchy({
      countryCode: country.isoCode,
      stateCode: parsed.stateCode,
      search: parsed.search,
      page: parsed.page,
      limit: parsed.limit,
    });

    return jsonSuccess(
      {
        country,
        ...result,
      },
      200,
      { "Cache-Control": "public, max-age=1800, s-maxage=3600, stale-while-revalidate=86400" }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
