import { NextRequest } from "next/server";
import { handleApiError, jsonError, jsonSuccess } from "@/lib/apiResponse";
import { discoverGlobalPlaces, searchGlobalPlaces } from "@/lib/geo";
import {
  getCitiesForHierarchy,
  getCountryByCode,
  getStatesForCountry,
} from "@/lib/geo/countryDirectory";
import { checkRateLimit } from "@/lib/rateLimit";
import { geoDiscoverQuerySchema } from "@/lib/validation/geoSchemas";

export async function GET(req: NextRequest) {
  try {
    const rateLimited = checkRateLimit(req, {
      namespace: "geo-discover",
      maxRequests: 60,
      windowMs: 60 * 1000,
    });
    if (rateLimited) return rateLimited;
    const raw = Object.fromEntries(req.nextUrl.searchParams.entries());
    const parsed = geoDiscoverQuerySchema.parse(raw);

    let lat = parsed.lat;
    let lng = parsed.lng;
    let resolvedPlaceName = parsed.placeName || parsed.city || parsed.q || "";
    let resolvedCountryName = "";
    let resolvedCountryCode = parsed.countryCode || "";

    if (parsed.countryCode) {
      const country = getCountryByCode(parsed.countryCode);
      if (country) {
        resolvedCountryName = country.name;
        resolvedCountryCode = country.isoCode;
      }
    }

    // Resolve coordinates cleanly from hierarchy or live geocoder if not supplied
    if (lat === undefined || lng === undefined) {
      if (resolvedCountryCode && parsed.city) {
        const matchCity = getCitiesForHierarchy({
          countryCode: resolvedCountryCode,
          stateCode: parsed.stateCode,
          search: parsed.city,
          limit: 5,
        }).items[0];
        if (matchCity) {
          lat = matchCity.latitude;
          lng = matchCity.longitude;
          resolvedPlaceName = matchCity.name;
        }
      }

      if ((lat === undefined || lng === undefined) && resolvedCountryCode && parsed.stateCode) {
        const stateMatch = getStatesForCountry(resolvedCountryCode).find(
          (s) => s.isoCode === parsed.stateCode!.toUpperCase()
        );
        if (stateMatch && stateMatch.latitude !== null && stateMatch.longitude !== null) {
          lat = stateMatch.latitude;
          lng = stateMatch.longitude;
          resolvedPlaceName = resolvedPlaceName || stateMatch.name;
        }
      }

      if ((lat === undefined || lng === undefined) && (parsed.q || parsed.city)) {
        const searchText = [parsed.city || parsed.q, resolvedCountryName].filter(Boolean).join(", ");
        const geo = await searchGlobalPlaces({
          query: searchText,
          countryCode: resolvedCountryCode || undefined,
          limit: 3,
        });
        if (geo.items.length > 0) {
          lat = geo.items[0].latitude;
          lng = geo.items[0].longitude;
          resolvedPlaceName = geo.items[0].city || geo.items[0].name;
          resolvedCountryName = resolvedCountryName || geo.items[0].country;
          resolvedCountryCode = resolvedCountryCode || geo.items[0].countryCode;
        }
      }

      if ((lat === undefined || lng === undefined) && resolvedCountryCode) {
        const country = getCountryByCode(resolvedCountryCode);
        if (country && country.latitude !== null && country.longitude !== null) {
          lat = country.latitude;
          lng = country.longitude;
          resolvedPlaceName = resolvedPlaceName || country.name;
        }
      }
    }

    if (lat === undefined || lng === undefined) {
      return jsonError(
        "Provide latitude/longitude or a searchable city, country, or landmark to discover nearby attractions.",
        "MISSING_COORDINATES",
        422
      );
    }

    const result = await discoverGlobalPlaces({
      latitude: lat,
      longitude: lng,
      placeName: resolvedPlaceName || undefined,
      countryName: resolvedCountryName || undefined,
      countryCode: resolvedCountryCode || undefined,
      category: parsed.category,
      queryFilter: parsed.q || undefined,
      sort: parsed.sort,
      radiusMeters: parsed.radiusKm * 1000,
      offset: parsed.offset,
      limit: parsed.limit,
    });

    return jsonSuccess(
      {
        center: {
          latitude: lat,
          longitude: lng,
          placeName: resolvedPlaceName,
          country: resolvedCountryName,
          countryCode: resolvedCountryCode,
        },
        category: parsed.category,
        sort: parsed.sort,
        radiusKm: parsed.radiusKm,
        offset: parsed.offset,
        limit: parsed.limit,
        hasMore: result.hasMore,
        totalEstimate: result.totalEstimate ?? result.items.length,
        provider: result.provider,
        cached: result.cached,
        places: result.items,
      },
      200,
      { "Cache-Control": "public, max-age=120, s-maxage=300, stale-while-revalidate=600" }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
