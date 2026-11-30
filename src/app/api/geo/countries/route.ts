import { NextRequest } from "next/server";
import { handleApiError, jsonSuccess } from "@/lib/apiResponse";
import { searchCountries } from "@/lib/geo/countryDirectory";
import { geoCountriesQuerySchema } from "@/lib/validation/geoSchemas";

export async function GET(req: NextRequest) {
  try {
    const searchParams = Object.fromEntries(req.nextUrl.searchParams.entries());
    const parsed = geoCountriesQuerySchema.parse(searchParams);
    const countries = searchCountries(parsed.search);

    return jsonSuccess({
      total: countries.length,
      countries,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
