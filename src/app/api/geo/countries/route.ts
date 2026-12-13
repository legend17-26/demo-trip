import { NextRequest } from "next/server";
import { handleApiError, jsonSuccess } from "@/lib/apiResponse";
import { searchCountries } from "@/lib/geo/countryDirectory";
import { geoCountriesQuerySchema } from "@/lib/validation/geoSchemas";

export async function GET(req: NextRequest) {
  try {
    const searchParams = Object.fromEntries(req.nextUrl.searchParams.entries());
    const parsed = geoCountriesQuerySchema.parse(searchParams);
    const countries = searchCountries(parsed.search);

    return jsonSuccess(
      {
        total: countries.length,
        countries,
      },
      200,
      { "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
