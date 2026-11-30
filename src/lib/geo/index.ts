import { geoResponseCache } from "@/lib/geo/cache";
import { GeoapifyGeoProvider } from "@/lib/geo/providers/geoapifyProvider";
import { GooglePlacesGeoProvider } from "@/lib/geo/providers/googlePlacesProvider";
import { OpenTravelGeoProvider } from "@/lib/geo/providers/openTravelProvider";
import { rankAutocompletePlaces } from "@/lib/geo/autocompleteRelevance";
import {
  GeoDiscoverOptions,
  GeoDiscoverResult,
  GeoProvider,
  GeoSearchOptions,
  NormalizedPlace,
} from "@/lib/geo/types";
import { enrichPlacesWithPrimaryImages } from "@/lib/images";

export { rankAutocompletePlaces };

export interface AutocompletePlaceDto {
  placeId: string;
  name: string;
  displayName: string;
  city: string | null;
  region: string | null;
  country: string;
  countryCode?: string;
  formattedAddress: string;
  category: string;
  latitude: number;
  longitude: number;
}

export function getGeoProvider(): GeoProvider {
  const configured = (process.env.GEO_PROVIDER || "auto").toLowerCase();
  const geoapifyKey = (process.env.GEOAPIFY_API_KEY || "").trim();
  const googleKey = (process.env.GOOGLE_PLACES_API_KEY || "").trim();

  if (configured === "google" && googleKey) {
    return new GooglePlacesGeoProvider(googleKey);
  }
  if ((configured === "geoapify" || configured === "auto") && geoapifyKey) {
    return new GeoapifyGeoProvider(geoapifyKey);
  }
  return new OpenTravelGeoProvider();
}

/**
 * Lightweight, high-speed destination autocomplete search.
 * Strictly avoids calling destination photography or image resolution providers.
 * Returns only essential fields with exact/prefix relevance ranking and 5-min server cache.
 * Automatically falls back to OpenTravel if the primary commercial provider fails or returns 0 results.
 */
export async function searchGlobalPlacesAutocomplete(
  options: GeoSearchOptions
): Promise<{ items: AutocompletePlaceDto[]; provider: string; cached: boolean }> {
  const primaryProvider = getGeoProvider();
  const normalizedQ = options.query.trim().toLowerCase();
  const limit = Math.min(8, Math.max(1, options.limit || 8));
  const cacheKey = `autocomplete:${primaryProvider.name}:${normalizedQ}:${options.countryCode || ""}:${limit}`;

  if (primaryProvider.cacheable) {
    const hit = geoResponseCache.get(cacheKey) as AutocompletePlaceDto[] | null;
    if (hit) {
      return { items: hit, provider: primaryProvider.name, cached: true };
    }
  }

  let rawPlaces: NormalizedPlace[] = [];
  let effectiveProviderName = primaryProvider.name;

  try {
    if (typeof (primaryProvider as any).searchPlacesAutocomplete === "function") {
      rawPlaces = await (primaryProvider as any).searchPlacesAutocomplete(options);
    } else {
      rawPlaces = await primaryProvider.searchPlaces({ ...options, limit });
    }

    // Fallback to OpenTravel if commercial provider returned 0 results
    if (rawPlaces.length === 0 && primaryProvider.name !== "opentravel") {
      console.warn(`[Geo] ${primaryProvider.name} returned 0 autocomplete results for "${options.query}"; falling back to OpenTravel.`);
      const fallback = new OpenTravelGeoProvider();
      rawPlaces = await fallback.searchPlacesAutocomplete(options);
      effectiveProviderName = fallback.name;
    }
  } catch (err) {
    if (primaryProvider.name !== "opentravel") {
      console.warn(`[Geo] ${primaryProvider.name} autocomplete failed (${(err as Error).message}); falling back to OpenTravel.`);
      const fallback = new OpenTravelGeoProvider();
      rawPlaces = await fallback.searchPlacesAutocomplete(options);
      effectiveProviderName = fallback.name;
    } else {
      throw err;
    }
  }

  // Ensure relevance ranking is applied
  const rankedPlaces = rankAutocompletePlaces(rawPlaces, options.query);

  // Return strictly essential fields without image URLs
  const items: AutocompletePlaceDto[] = rankedPlaces.slice(0, limit).map((p) => ({
    placeId: p.placeId,
    name: p.name,
    displayName: p.displayName || p.name,
    city: p.city || null,
    region: p.region || null,
    country: p.country,
    countryCode: p.countryCode,
    formattedAddress: p.formattedAddress || p.name,
    category: p.category,
    latitude: p.latitude,
    longitude: p.longitude,
  }));

  if (primaryProvider.cacheable && items.length > 0) {
    geoResponseCache.set(cacheKey, items, 5 * 60 * 1000);
  }

  return { items, provider: effectiveProviderName, cached: false };
}

export async function searchGlobalPlaces(
  options: GeoSearchOptions
): Promise<{ items: NormalizedPlace[]; provider: string; cached: boolean }> {
  const primaryProvider = getGeoProvider();
  const cacheKey = `search:${primaryProvider.name}:${options.query.toLowerCase()}:${options.countryCode || ""}:${options.latitude?.toFixed(2) || ""}:${options.longitude?.toFixed(2) || ""}:${options.limit || 12}`;

  if (primaryProvider.cacheable) {
    const hit = geoResponseCache.get(cacheKey) as NormalizedPlace[] | null;
    if (hit) {
      return { items: hit, provider: primaryProvider.name, cached: true };
    }
  }

  let rawItems: NormalizedPlace[] = [];
  let effectiveProviderName = primaryProvider.name;

  try {
    rawItems = await primaryProvider.searchPlaces(options);

    if (rawItems.length === 0 && primaryProvider.name !== "opentravel") {
      console.warn(`[Geo] ${primaryProvider.name} returned 0 search results for "${options.query}"; falling back to OpenTravel.`);
      const fallback = new OpenTravelGeoProvider();
      rawItems = await fallback.searchPlaces(options);
      effectiveProviderName = fallback.name;
    }
  } catch (err) {
    if (primaryProvider.name !== "opentravel") {
      console.warn(`[Geo] ${primaryProvider.name} search failed (${(err as Error).message}); falling back to OpenTravel.`);
      const fallback = new OpenTravelGeoProvider();
      rawItems = await fallback.searchPlaces(options);
      effectiveProviderName = fallback.name;
    } else {
      throw err;
    }
  }

  const items = await enrichPlacesWithPrimaryImages(rawItems, 4);
  if (primaryProvider.cacheable && items.length > 0) {
    geoResponseCache.set(cacheKey, items);
  }

  return { items, provider: effectiveProviderName, cached: false };
}

export async function discoverGlobalPlaces(
  options: GeoDiscoverOptions
): Promise<GeoDiscoverResult & { cached: boolean }> {
  const primaryProvider = getGeoProvider();
  const radiusKmKey = Math.round((options.radiusMeters || 10000) / 1000);
  const cacheKey = `discover:v2:${primaryProvider.name}:${options.category}:${options.sort || "popularity"}:${radiusKmKey}:${(options.queryFilter || "").toLowerCase()}:${options.latitude.toFixed(3)}:${options.longitude.toFixed(3)}:${options.countryCode || ""}:${options.offset || 0}:${options.limit || 12}`;

  if (primaryProvider.cacheable) {
    const hit = geoResponseCache.get(cacheKey) as GeoDiscoverResult | null;
    if (hit) {
      return { ...hit, cached: true };
    }
  }

  let rawResult: GeoDiscoverResult;

  try {
    rawResult = await primaryProvider.discoverPlaces(options);

    if (rawResult.items.length === 0 && primaryProvider.name !== "opentravel") {
      console.warn(`[Geo] ${primaryProvider.name} returned 0 discovery items for ${options.category} at (${options.latitude}, ${options.longitude}); falling back to OpenTravel.`);
      const fallback = new OpenTravelGeoProvider();
      rawResult = await fallback.discoverPlaces(options);
    }
  } catch (err) {
    if (primaryProvider.name !== "opentravel") {
      console.warn(`[Geo] ${primaryProvider.name} discoverPlaces failed (${(err as Error).message}); falling back to OpenTravel.`);
      const fallback = new OpenTravelGeoProvider();
      rawResult = await fallback.discoverPlaces(options);
    } else {
      throw err;
    }
  }

  const enrichedItems = await enrichPlacesWithPrimaryImages(rawResult.items, 2);
  const result = { ...rawResult, items: enrichedItems };

  if (primaryProvider.cacheable && result.items.length > 0) {
    geoResponseCache.set(cacheKey, result);
  }

  return { ...result, cached: false };
}
