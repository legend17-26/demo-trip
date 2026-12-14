import { GeoTtlCache } from "@/lib/geo/cache";
import { isValidCoordinate } from "@/lib/geo/coordinates";
import { searchGlobalPlacesAutocomplete } from "@/lib/geo";
import { getCitiesForHierarchy, getCountryByCode } from "@/lib/geo/countryDirectory";
import { resolveDestinationImages } from "@/lib/images";
import { verifyHotelImageAssociation } from "@/lib/hotels/imageValidation";
import {
  filterHotelsStrictlyWithinRadius,
  OverpassError,
  queryOverpassHotels,
} from "@/lib/hotels/overpassProvider";
import {
  AccommodationCategoryFilter,
  HotelDiscoveryOptions,
  HotelDiscoveryResult,
  HotelSearchMode,
  NormalizedHotel,
  OSM_HOTEL_ATTRIBUTION,
} from "@/lib/hotels/types";

const HOTEL_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes for valid Overpass results
const HOTEL_STALE_FALLBACK_TTL_MS = 60 * 60 * 1000; // 60 minutes stale fallback during Overpass outages
const HOTEL_EMPTY_CACHE_TTL_MS = 2 * 60 * 1000; // 2 minutes for empty results
const HOTEL_IMAGE_ENRICH_BUDGET_MS = 3500; // Never let slow image lookups stall hotel discovery
const CURATED_REPRESENTATIVE_FALLBACK_URL =
  "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1200&q=80";
const MAX_CONCURRENT_OVERPASS = 2;

const hotelDiscoveryCache = new GeoTtlCache<HotelDiscoveryResult>(250, HOTEL_CACHE_TTL_MS);
const staleHotelFallbackCache = new GeoTtlCache<HotelDiscoveryResult>(250, HOTEL_STALE_FALLBACK_TTL_MS);
const inFlightHotelQueries = new Map<string, Promise<HotelDiscoveryResult>>();

let activeOverpassRequests = 0;
const overpassWaitQueue: Array<() => void> = [];

const HOTEL_NAME_INDICATOR_REGEX =
  /\b(hotel|resort|resorts|inn|lodge|motel|hostel|suites?|guest\s*house|guesthouse|guestline|ryokan|palace|residency|regency|retreat|comforts|villas?|homestay|marriott|hilton|hyatt|sheraton|radisson|ibis|novotel|taj|oberoi|itc|lemontree|lemon\s+tree|ginger|oyo|fabric|treebo|holiday\s+inn|westin|accor|four\s+seasons|ritz|intercontinental)\b/i;

const STREET_SEGMENT_REGEX =
  /\b(road|rd|street|st|avenue|ave|highway|hwy|lane|ln|marg|boulevard|blvd|drive|dr|cross|main\s+road|nh\s*\d+)\b/i;

export function detectHotelSearchMode(
  rawQuery?: string | null,
  resolvedPlaceCategory?: string | null
): HotelSearchMode {
  if (resolvedPlaceCategory === "lodging") return "hotel_name";
  const q = (rawQuery || "").trim();
  if (!q) return "destination";
  const segments = q
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  // Check the primary segment before the first comma (e.g. "Hotel Lutetia, Paris" or "Nandana Palace, Hosur Road, ...")
  const primarySegment = segments[0] || q;
  if (HOTEL_NAME_INDICATOR_REGEX.test(primarySegment)) {
    return "hotel_name";
  }
  // Specific property + street address query (e.g., "La Classic, Hosur Road, Attibele, Karnataka, India")
  if (segments.length >= 3 && STREET_SEGMENT_REGEX.test(segments[1])) {
    return "hotel_name";
  }
  return "destination";
}

function normalizeNameForMatch(raw?: string | null): string {
  return (raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function scoreHotelNameMatch(hotelName: string, query?: string | null): number {
  const qPrimary = normalizeNameForMatch((query || "").split(",")[0]);
  const hNorm = normalizeNameForMatch(hotelName);
  if (!qPrimary || qPrimary.length < 3 || !hNorm) return 0;

  if (hNorm === qPrimary) return 100;
  if (hNorm.startsWith(qPrimary) || qPrimary.startsWith(hNorm)) return 85;
  if (hNorm.includes(qPrimary) || qPrimary.includes(hNorm)) return 70;

  const qTokens = qPrimary.split(" ").filter((t) => t.length >= 3);
  if (qTokens.length >= 2) {
    const matched = qTokens.filter((t) => hNorm.includes(t)).length;
    if (matched === qTokens.length) return 65;
  }
  return 0;
}

async function acquireOverpassSlot(): Promise<void> {
  if (activeOverpassRequests < MAX_CONCURRENT_OVERPASS) {
    activeOverpassRequests++;
    return;
  }
  await new Promise<void>((resolve) => {
    overpassWaitQueue.push(() => {
      activeOverpassRequests++;
      resolve();
    });
  });
}

function releaseOverpassSlot(): void {
  activeOverpassRequests = Math.max(0, activeOverpassRequests - 1);
  const next = overpassWaitQueue.shift();
  if (next) next();
}

/**
 * Enriches top hotels lacking direct OSM image tags using the existing TripPlanner image pipeline.
 * Applies strict hotel-association verification (verifyHotelImageAssociation) so unrelated
 * events, cities, persons, or foreign-country photos are ALWAYS rejected.
 */
async function enrichHotelsWithVerifiedImages(
  hotels: NormalizedHotel[],
  context: { placeName?: string; countryName?: string; countryCode?: string },
  maxToEnrich = 8
): Promise<NormalizedHotel[]> {
  if (!hotels.length) return hotels;

  const enriched = [...hotels];
  const usedUrls = new Set<string>();
  for (const h of enriched) {
    if (h.imageUrl) {
      usedUrls.add(h.imageUrl.split("?")[0].toLowerCase());
    }
  }

  const candidates = enriched
    .map((hotel, idx) => ({ hotel, idx }))
    .filter(({ hotel }) => !hotel.imageUrl)
    .slice(0, maxToEnrich);

  const concurrency = 2;
  for (let i = 0; i < candidates.length; i += concurrency) {
    const batch = candidates.slice(i, i + concurrency);
    await Promise.all(
      batch.map(async ({ hotel, idx }) => {
        try {
          const imgRes = await resolveDestinationImages({
            placeName: hotel.name,
            city: hotel.address.city || context.placeName || null,
            region: hotel.address.state || null,
            country: hotel.address.country || context.countryName || null,
            countryCode: context.countryCode || null,
            category: "lodging",
            subcategory: hotel.category,
            latitude: hotel.latitude,
            longitude: hotel.longitude,
            limit: 3,
          });

          const match = imgRes.gallery.find((photo) => {
            const normUrl = photo.thumbnailUrl.split("?")[0].toLowerCase();
            if (usedUrls.has(normUrl)) return false;
            const verdict = verifyHotelImageAssociation(hotel, photo, context);
            return verdict.accepted;
          });

          if (match) {
            usedUrls.add(match.thumbnailUrl.split("?")[0].toLowerCase());
            enriched[idx] = {
              ...hotel,
              imageUrl: match.thumbnailUrl,
              imageAttribution: match.attribution,
              imageLicense: match.license,
              imageSource: match.source,
              imageSourceUrl: match.sourceUrl,
              imageFromOsmTag: false,
              imageIsRepresentative: false,
              imageRepresentativeLabel: null,
            };
          }
        } catch {
          // Leave imageUrl null so representative destination fallback can apply cleanly
        }
      })
    );
  }

  return enriched;
}

/**
 * Applies verified destination photographs as clearly-labeled representative previews
 * for hotels that lack a verified hotel-specific photograph (Priority 2–4 fallback).
 * Never claims a destination photo is an actual photograph of the hotel.
 */
function applyRepresentativeDestinationImages(
  hotels: NormalizedHotel[],
  destinationPhotos: Array<{
    thumbnailUrl: string;
    attribution: string;
    license: string;
    source: string;
    sourceUrl: string | null;
  }>,
  destinationLabel: string
): NormalizedHotel[] {
  if (!hotels.length) return hotels;
  const cleanLabel = destinationLabel.trim() || "destination";
  let repIndex = 0;

  return hotels.map((hotel) => {
    if (hotel.imageUrl) {
      return {
        ...hotel,
        imageIsRepresentative: hotel.imageIsRepresentative ?? false,
      };
    }

    if (destinationPhotos.length > 0) {
      const photo = destinationPhotos[repIndex % destinationPhotos.length];
      repIndex++;
      return {
        ...hotel,
        imageUrl: photo.thumbnailUrl,
        imageAttribution: photo.attribution,
        imageLicense: photo.license,
        imageSource: photo.source,
        imageSourceUrl: photo.sourceUrl,
        imageFromOsmTag: false,
        imageIsRepresentative: true,
        imageRepresentativeLabel: `Representative view of ${cleanLabel}`,
      };
    }

    return {
      ...hotel,
      imageUrl: CURATED_REPRESENTATIVE_FALLBACK_URL,
      imageAttribution: "Representative travel preview",
      imageLicense: "Unsplash License",
      imageSource: "curated-fallback",
      imageSourceUrl: null,
      imageFromOsmTag: false,
      imageIsRepresentative: true,
      imageRepresentativeLabel: `Representative travel view (${cleanLabel})`,
    };
  });
}

export async function resolveHotelSearchCenter(input: {
  q?: string;
  destination?: string;
  city?: string;
  countryCode?: string;
  lat?: number;
  lng?: number;
}): Promise<{
  latitude: number;
  longitude: number;
  placeName: string;
  country: string;
  countryCode: string;
  searchMode: HotelSearchMode;
  searchQuery: string | null;
} | null> {
  const lat = input.lat;
  const lng = input.lng;
  const rawQuery = (input.destination || input.q || input.city || "").trim();
  const placeName = input.city || input.destination || input.q || "";
  let country = "";
  let countryCode = input.countryCode || "";

  if (countryCode) {
    const c = getCountryByCode(countryCode);
    if (c) {
      country = c.name;
      countryCode = c.isoCode;
    }
  }

  if (isValidCoordinate(lat, lng) && !(lat === 0 && lng === 0)) {
    return {
      latitude: lat as number,
      longitude: lng as number,
      placeName: placeName || `${(lat as number).toFixed(4)}, ${(lng as number).toFixed(4)}`,
      country,
      countryCode,
      searchMode: detectHotelSearchMode(rawQuery, null),
      searchQuery: rawQuery || null,
    };
  }

  if (countryCode && input.city) {
    const match = getCitiesForHierarchy({
      countryCode,
      search: input.city,
      limit: 3,
    }).items[0];
    if (match && isValidCoordinate(match.latitude, match.longitude)) {
      return {
        latitude: match.latitude,
        longitude: match.longitude,
        placeName: match.name,
        country: match.countryName,
        countryCode: match.countryCode,
        searchMode: detectHotelSearchMode(rawQuery, "city"),
        searchQuery: rawQuery || null,
      };
    }
  }

  const queryText = [rawQuery, country].filter(Boolean).join(", ").trim();
  if (queryText.length >= 2) {
    const geo = await searchGlobalPlacesAutocomplete({
      query: queryText,
      countryCode: countryCode || undefined,
      limit: 5,
    });
    const best = geo.items.find((p) => isValidCoordinate(p.latitude, p.longitude));
    if (best) {
      return {
        latitude: best.latitude,
        longitude: best.longitude,
        placeName: best.city || best.name,
        country: country || best.country || "",
        countryCode: countryCode || best.countryCode || "",
        searchMode: detectHotelSearchMode(rawQuery, best.category),
        searchQuery: rawQuery || null,
      };
    }
  }

  return null;
}

export async function discoverHotelsWithOverpass(
  options: HotelDiscoveryOptions
): Promise<HotelDiscoveryResult> {
  if (
    !isValidCoordinate(options.latitude, options.longitude) ||
    (options.latitude === 0 && options.longitude === 0)
  ) {
    throw new Error("Invalid coordinates supplied for hotel discovery");
  }

  const radiusKm = Math.min(25, Math.max(0.5, options.radiusKm ?? 5));
  const category: AccommodationCategoryFilter = options.category ?? "hotel";
  const limit = Math.min(40, Math.max(1, options.limit ?? 24));
  const enrichImages = options.enrichImages !== false;
  const searchQuery = (options.searchQuery || "").trim() || null;
  const initialSearchMode: HotelSearchMode =
    options.searchMode || detectHotelSearchMode(searchQuery, null);

  const cacheKey = [
    "hotels:osm:v3",
    category,
    radiusKm.toFixed(1),
    options.latitude.toFixed(4),
    options.longitude.toFixed(4),
    String(limit),
    enrichImages ? "img1" : "img0",
    initialSearchMode,
    normalizeNameForMatch(searchQuery || "").slice(0, 40),
  ].join(":");

  const centerRef = { latitude: options.latitude, longitude: options.longitude };

  const cachedHit = hotelDiscoveryCache.get(cacheKey);
  if (cachedHit) {
    const strictCached = filterHotelsStrictlyWithinRadius(
      cachedHit.hotels,
      centerRef,
      radiusKm,
      category
    ).slice(0, limit);
    return {
      ...cachedHit,
      hotels: strictCached,
      total: strictCached.length,
      cached: true,
    };
  }

  const ongoing = inFlightHotelQueries.get(cacheKey);
  if (ongoing) {
    return await ongoing;
  }

  const task = (async (): Promise<HotelDiscoveryResult> => {
    await acquireOverpassSlot();
    let hotels: NormalizedHotel[];
    try {
      hotels = await queryOverpassHotels({
        latitude: options.latitude,
        longitude: options.longitude,
        radiusKm,
        category,
        limit,
        searchQuery: initialSearchMode === "hotel_name" ? searchQuery || undefined : undefined,
      });
    } catch (overpassErr) {
      const staleFallback = staleHotelFallbackCache.get(cacheKey);
      if (staleFallback && staleFallback.hotels.length > 0) {
        const strictStale = filterHotelsStrictlyWithinRadius(
          staleFallback.hotels,
          centerRef,
          radiusKm,
          category
        ).slice(0, limit);
        if (strictStale.length > 0) {
          return {
            ...staleFallback,
            hotels: strictStale,
            total: strictStale.length,
            cached: true,
          };
        }
      }
      throw overpassErr;
    } finally {
      releaseOverpassSlot();
    }

    // Strict post-normalization Haversine radius gate (no hotel > radiusKm or with invalid/(0,0) coords can ever pass)
    hotels = filterHotelsStrictlyWithinRadius(hotels, centerRef, radiusKm, category).slice(0, limit);

    // Score hotel-name matches so specific hotel queries rank matched property first
    let exactNameMatchFound = false;
    let effectiveSearchMode: HotelSearchMode = initialSearchMode;

    if (searchQuery) {
      const scored = hotels.map((h) => ({
        hotel: h,
        nameScore: scoreHotelNameMatch(h.name, searchQuery),
      }));
      exactNameMatchFound = scored.some((s) => s.nameScore >= 65);
      if (exactNameMatchFound) {
        effectiveSearchMode = "hotel_name";
        scored.sort((a, b) => {
          if (b.nameScore !== a.nameScore) return b.nameScore - a.nameScore;
          return (a.hotel.distanceKm ?? 9999) - (b.hotel.distanceKm ?? 9999);
        });
        hotels = scored.map((s) => ({
          ...s.hotel,
          matchedByName: s.nameScore >= 65,
        }));
      }
    }

    if (enrichImages && hotels.length > 0) {
      const destPlaceName =
        (options.placeName || hotels[0]?.address?.city || "").trim();
      const destCountry =
        (options.countryName || hotels[0]?.address?.country || "").trim();

      const destinationImagesPromise = destPlaceName
        ? resolveDestinationImages({
            placeName: destPlaceName,
            country: destCountry || null,
            countryCode: options.countryCode || null,
            category: "city",
            latitude: options.latitude,
            longitude: options.longitude,
            limit: 8,
          })
            .then((res) => res.gallery || [])
            .catch(() => [])
        : Promise.resolve([]);

      const [hotelEnriched, destGallery] = await Promise.all([
        Promise.race([
          enrichHotelsWithVerifiedImages(
            hotels,
            {
              placeName: options.placeName,
              countryName: options.countryName,
              countryCode: options.countryCode,
            },
            4
          ),
          new Promise<NormalizedHotel[]>((resolve) =>
            setTimeout(() => resolve(hotels), HOTEL_IMAGE_ENRICH_BUDGET_MS)
          ),
        ]),
        Promise.race([
          destinationImagesPromise,
          new Promise<never[]>((resolve) =>
            setTimeout(() => resolve([]), HOTEL_IMAGE_ENRICH_BUDGET_MS)
          ),
        ]),
      ]);

      hotels = applyRepresentativeDestinationImages(
        hotelEnriched,
        destGallery,
        destPlaceName || destCountry || "destination"
      );
    }

    const result: HotelDiscoveryResult = {
      center: {
        latitude: options.latitude,
        longitude: options.longitude,
        placeName: options.placeName || `${options.latitude.toFixed(4)}, ${options.longitude.toFixed(4)}`,
        country: options.countryName || "",
        countryCode: options.countryCode || "",
      },
      searchMode: effectiveSearchMode,
      searchQuery,
      exactNameMatchFound,
      radiusKm,
      category,
      total: hotels.length,
      hotels,
      provider: "openstreetmap-overpass",
      cached: false,
      attribution: OSM_HOTEL_ATTRIBUTION,
    };

    hotelDiscoveryCache.set(
      cacheKey,
      result,
      hotels.length > 0 ? HOTEL_CACHE_TTL_MS : HOTEL_EMPTY_CACHE_TTL_MS
    );
    if (hotels.length > 0) {
      staleHotelFallbackCache.set(cacheKey, result, HOTEL_STALE_FALLBACK_TTL_MS);
    }

    return result;
  })();

  inFlightHotelQueries.set(cacheKey, task);
  try {
    return await task;
  } finally {
    inFlightHotelQueries.delete(cacheKey);
  }
}

export { OverpassError, filterHotelsStrictlyWithinRadius };
