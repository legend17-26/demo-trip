import { geoResponseCache } from "@/lib/geo/cache";
import { GeoapifyGeoProvider } from "@/lib/geo/providers/geoapifyProvider";
import { GooglePlacesGeoProvider } from "@/lib/geo/providers/googlePlacesProvider";
import { OpenTravelGeoProvider } from "@/lib/geo/providers/openTravelProvider";
import {
  isValidAutocompleteCoordinate,
  normalizePlaceType,
  parseAutocompleteQuery,
  rankAutocompletePlaces,
} from "@/lib/geo/autocompleteRelevance";
import {
  GeoDiscoverOptions,
  GeoDiscoverResult,
  GeoProvider,
  GeoReverseOptions,
  GeoSearchOptions,
  NormalizedPlace,
  PlaceTypeLabel,
  ReverseGeocodeResult,
} from "@/lib/geo/types";
import { isValidCoordinate } from "@/lib/geo/coordinates";
import { enrichPlacesWithPrimaryImages } from "@/lib/images";

export { rankAutocompletePlaces, parseAutocompleteQuery };

export interface AutocompleteResponsePayload {
  items: AutocompletePlaceDto[];
  provider: string;
  cached: boolean;
  scope: "country" | "worldwide" | "default_in";
  preferredCountryCode: string | null;
}

const inFlightAutocomplete = new Map<string, Promise<AutocompleteResponsePayload>>();
const inFlightReverse = new Map<
  string,
  Promise<{ address: ReverseGeocodeResult | null; provider: string; cached: boolean }>
>();

export interface AutocompletePlaceDto {
  placeId: string;
  name: string;
  displayName: string;
  city: string | null;
  region: string | null;
  state: string | null;
  country: string;
  countryCode?: string;
  formattedAddress: string;
  category: string;
  placeType: PlaceTypeLabel;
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
): Promise<AutocompleteResponsePayload> {
  const primaryProvider = getGeoProvider();
  const parsed = parseAutocompleteQuery(options.query, {
    countryCode: options.countryCode,
    worldwide: options.worldwide,
  });
  const normalizedQ = options.query.trim().toLowerCase();
  const limit = Math.min(8, Math.max(1, options.limit || 8));
  const cacheKey = `autocomplete:v2:${primaryProvider.name}:${normalizedQ}:${options.countryCode || ""}:${parsed.worldwide ? "global" : "pref"}:${limit}`;

  if (primaryProvider.cacheable) {
    const hit = geoResponseCache.get(cacheKey) as AutocompletePlaceDto[] | null;
    if (hit) {
      return {
        items: hit,
        provider: primaryProvider.name,
        cached: true,
        scope: parsed.scope,
        preferredCountryCode: parsed.preferredCountryCode,
      };
    }
  }

  const ongoing = inFlightAutocomplete.get(cacheKey);
  if (ongoing) {
    return await ongoing;
  }

  const task = (async (): Promise<AutocompleteResponsePayload> => {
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

    // Ensure relevance ranking, deduplication, and strict coordinate validity
    const validPlaces = rawPlaces.filter((p) => isValidAutocompleteCoordinate(p.latitude, p.longitude));
    const rankedPlaces = rankAutocompletePlaces(validPlaces, options.query, {
      countryCode: options.countryCode,
      worldwide: options.worldwide,
    });

    // Return strictly essential structured fields without image URLs
    const items: AutocompletePlaceDto[] = rankedPlaces.slice(0, limit).map((p) => {
      const placeType = normalizePlaceType(p);
      return {
        placeId: p.placeId,
        name: p.name,
        displayName: p.displayName || p.name,
        city: p.city || null,
        region: p.region || null,
        state: p.region || null,
        country: p.country,
        countryCode: p.countryCode,
        formattedAddress: p.formattedAddress || p.name,
        category: p.category,
        placeType,
        latitude: p.latitude,
        longitude: p.longitude,
      };
    });

    if (primaryProvider.cacheable && items.length > 0) {
      geoResponseCache.set(cacheKey, items, 5 * 60 * 1000);
    }

    return {
      items,
      provider: effectiveProviderName,
      cached: false,
      scope: parsed.scope,
      preferredCountryCode: parsed.preferredCountryCode,
    };
  })();

  inFlightAutocomplete.set(cacheKey, task);
  try {
    return await task;
  } finally {
    inFlightAutocomplete.delete(cacheKey);
  }
}

/**
 * Server-side reverse geocoding with caching, in-flight deduplication,
 * and Geoapify -> OpenTravel fallback. Never exposes provider keys to the client.
 */
export async function reverseGeocodeCoordinates(
  options: GeoReverseOptions
): Promise<{ address: ReverseGeocodeResult | null; provider: string; cached: boolean }> {
  if (!isValidCoordinate(options.latitude, options.longitude)) {
    throw new Error("Invalid latitude or longitude range");
  }

  const primaryProvider = getGeoProvider();
  // Round to 4 decimal places (~11m grid) for cache reuse while preserving exact response coords
  const cacheKey = `reverse:v1:${primaryProvider.name}:${options.latitude.toFixed(4)}:${options.longitude.toFixed(4)}:${options.lang || "en"}`;

  if (primaryProvider.cacheable) {
    const hit = geoResponseCache.get(cacheKey) as ReverseGeocodeResult | null;
    if (hit) {
      return { address: hit, provider: hit.provider, cached: true };
    }
  }

  const ongoing = inFlightReverse.get(cacheKey);
  if (ongoing) {
    return await ongoing;
  }

  const task = (async () => {
    let resolved: ReverseGeocodeResult | null = null;
    let effectiveProviderName = primaryProvider.name;

    try {
      if (typeof primaryProvider.reverseGeocode === "function") {
        resolved = await primaryProvider.reverseGeocode(options);
      }

      if (!resolved && primaryProvider.name !== "opentravel") {
        console.warn(`[Geo] ${primaryProvider.name} returned no reverse geocode match; falling back to OpenTravel.`);
        const fallback = new OpenTravelGeoProvider();
        resolved = await fallback.reverseGeocode(options);
        effectiveProviderName = fallback.name;
      }
    } catch (err) {
      if (primaryProvider.name !== "opentravel") {
        console.warn(`[Geo] ${primaryProvider.name} reverseGeocode failed (${(err as Error).message}); falling back to OpenTravel.`);
        const fallback = new OpenTravelGeoProvider();
        resolved = await fallback.reverseGeocode(options);
        effectiveProviderName = fallback.name;
      } else {
        throw err;
      }
    }

    if (primaryProvider.cacheable && resolved) {
      geoResponseCache.set(cacheKey, resolved, 15 * 60 * 1000);
    }

    return {
      address: resolved,
      provider: resolved?.provider || effectiveProviderName,
      cached: false,
    };
  })();

  inFlightReverse.set(cacheKey, task);
  try {
    return await task;
  } finally {
    inFlightReverse.delete(cacheKey);
  }
}

export async function searchGlobalPlaces(
  options: GeoSearchOptions
): Promise<{ items: NormalizedPlace[]; provider: string; cached: boolean }> {
  const primaryProvider = getGeoProvider();
  const cacheKey = `search:v2:${primaryProvider.name}:${options.query.toLowerCase()}:${options.countryCode || ""}:${options.worldwide ? "global" : "pref"}:${options.latitude?.toFixed(2) || ""}:${options.longitude?.toFixed(2) || ""}:${options.limit || 12}`;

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

  const rankedItems = rankAutocompletePlaces(
    rawItems.filter((p) => isValidAutocompleteCoordinate(p.latitude, p.longitude)),
    options.query,
    {
      countryCode: options.countryCode,
      worldwide: options.worldwide,
    }
  ).slice(0, options.limit || 12);

  const items = await enrichPlacesWithPrimaryImages(rankedItems, 4);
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
