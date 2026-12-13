import { NextRequest } from "next/server";
import { handleApiError, jsonSuccess } from "@/lib/apiResponse";
import { resolveDestinationImages } from "@/lib/images";
import { geoImagesQuerySchema } from "@/lib/validation/geoSchemas";

export async function GET(req: NextRequest) {
  try {
    const raw = Object.fromEntries(req.nextUrl.searchParams.entries());
    const parsed = geoImagesQuerySchema.parse(raw);

    const result = await resolveDestinationImages({
      placeName: parsed.placeName,
      city: parsed.city,
      region: parsed.region,
      country: parsed.country,
      countryCode: parsed.countryCode,
      category: parsed.category,
      subcategory: parsed.subcategory,
      latitude: parsed.lat,
      longitude: parsed.lng,
      limit: parsed.limit,
    });

    return jsonSuccess(result, 200, {
      "Cache-Control": "public, max-age=600, s-maxage=1800, stale-while-revalidate=3600",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
