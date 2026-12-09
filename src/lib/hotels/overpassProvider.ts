import { calculateDistanceKm, isValidCoordinate } from "@/lib/geo/coordinates";
import {
  AccommodationCategory,
  AccommodationCategoryFilter,
  HotelAddress,
  NormalizedHotel,
  OSM_HOTEL_ATTRIBUTION,
  OsmElementType,
} from "@/lib/hotels/types";
import { validateOfficialWebsiteUrl } from "@/lib/hotels/websiteValidation";

const USER_AGENT = "TripPlannerApp/2.0 (https://tripplanner.local; contact@tripplanner.local)";
const DEFAULT_OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://lz4.overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];

// Deprioritize recently failed/rate-limited mirrors for 60s to speed up failover
const endpointCooldownUntil = new Map<string, number>();
const ENDPOINT_COOLDOWN_MS = 60 * 1000;

export interface OverpassElement {
  type: OsmElementType | string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat?: number; lon?: number };
  bounds?: { minlat?: number; minlon?: number; maxlat?: number; maxlon?: number };
  geometry?: Array<{ lat?: number; lon?: number }>;
  tags?: Record<string, string | undefined>;
}

export interface OverpassResponse {
  version?: number;
  generator?: string;
  elements?: OverpassElement[];
}

export class OverpassError extends Error {
  readonly code: "OVERPASS_TIMEOUT" | "OVERPASS_RATE_LIMITED" | "OVERPASS_UNAVAILABLE";
  readonly statusCode: number;

  constructor(
    message: string,
    code: "OVERPASS_TIMEOUT" | "OVERPASS_RATE_LIMITED" | "OVERPASS_UNAVAILABLE",
    statusCode: number
  ) {
    super(message);
    this.name = "OverpassError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

const CATEGORY_LABELS: Record<AccommodationCategory, string> = {
  hotel: "Hotel",
  hostel: "Hostel",
  motel: "Motel",
  guest_house: "Guest House",
  apartment: "Apartment",
};

export function getConfiguredOverpassEndpoints(): string[] {
  const configured = (process.env.OVERPASS_API_URL || "").trim();
  if (configured) {
    return configured
      .split(",")
      .map((u) => u.trim())
      .filter(Boolean);
  }
  const now = Date.now();
  const healthy: string[] = [];
  const cooling: string[] = [];
  for (const ep of DEFAULT_OVERPASS_ENDPOINTS) {
    const until = endpointCooldownUntil.get(ep) || 0;
    if (until > now) {
      cooling.push(ep);
    } else {
      healthy.push(ep);
    }
  }
  return [...healthy, ...cooling];
}

export function normalizeAccommodationCategory(
  tourismTag?: string | null
): { category: AccommodationCategory; label: string } | null {
  const raw = (tourismTag || "").trim().toLowerCase();
  if (
    raw === "hotel" ||
    raw === "hostel" ||
    raw === "motel" ||
    raw === "guest_house" ||
    raw === "apartment"
  ) {
    return { category: raw, label: CATEGORY_LABELS[raw] };
  }
  return null;
}

/**
 * Extracts validated [latitude, longitude] from an OSM node, way, or relation element.
 */
export function extractOsmCoordinates(
  el: OverpassElement
): { latitude: number; longitude: number } | null {
  const isUsableHotelCoord = (lat: unknown, lon: unknown): lat is number =>
    isValidCoordinate(lat, lon) && !(Number(lat) === 0 && Number(lon) === 0);

  if (isUsableHotelCoord(el.lat, el.lon)) {
    return { latitude: el.lat as number, longitude: el.lon as number };
  }
  if (el.center && isUsableHotelCoord(el.center.lat, el.center.lon)) {
    return { latitude: el.center.lat as number, longitude: el.center.lon as number };
  }
  if (
    el.bounds &&
    isValidCoordinate(el.bounds.minlat, el.bounds.minlon) &&
    isValidCoordinate(el.bounds.maxlat, el.bounds.maxlon)
  ) {
    const midLat = ((el.bounds.minlat as number) + (el.bounds.maxlat as number)) / 2;
    const midLng = ((el.bounds.minlon as number) + (el.bounds.maxlon as number)) / 2;
    if (isUsableHotelCoord(midLat, midLng)) {
      return { latitude: midLat, longitude: midLng };
    }
  }
  if (Array.isArray(el.geometry) && el.geometry.length > 0) {
    for (const pt of el.geometry) {
      if (isUsableHotelCoord(pt?.lat, pt?.lon)) {
        return { latitude: pt.lat as number, longitude: pt.lon as number };
      }
    }
  }
  return null;
}

function cleanTag(value?: string | null): string | null {
  if (!value || typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function extractOsmImageUrl(tags: Record<string, string | undefined>): {
  imageUrl: string | null;
  imageAttribution: string | null;
  imageSourceUrl: string | null;
} {
  const directImage = cleanTag(tags.image);
  if (directImage && /^https:\/\//i.test(directImage) && !/[\s<>"']/.test(directImage)) {
    try {
      const parsed = new URL(directImage);
      if (parsed.protocol === "https:") {
        return {
          imageUrl: parsed.toString(),
          imageAttribution: "OpenStreetMap mapped image",
          imageSourceUrl: parsed.toString(),
        };
      }
    } catch {
      // Ignore malformed OSM image tag
    }
  }

  const commons = cleanTag(tags.wikimedia_commons);
  if (commons && /^File:/i.test(commons)) {
    const fileName = commons.replace(/^File:/i, "").trim().replace(/\s+/g, "_");
    if (fileName && !/\.(svg|pdf|ogg|webm|mp4)$/i.test(fileName)) {
      const thumbUrl = `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(fileName)}?width=800`;
      const sourceUrl = `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(fileName)}`;
      return {
        imageUrl: thumbUrl,
        imageAttribution: "Wikimedia Commons (OSM wikimedia_commons tag)",
        imageSourceUrl: sourceUrl,
      };
    }
  }

  return { imageUrl: null, imageAttribution: null, imageSourceUrl: null };
}

function buildHotelAddress(tags: Record<string, string | undefined>): HotelAddress {
  const houseNumber = cleanTag(tags["addr:housenumber"]);
  const street = cleanTag(tags["addr:street"]);
  const suburb = cleanTag(tags["addr:suburb"]) || cleanTag(tags["addr:neighbourhood"]);
  const city = cleanTag(tags["addr:city"]) || cleanTag(tags["addr:town"]) || cleanTag(tags["addr:village"]);
  const state = cleanTag(tags["addr:state"]) || cleanTag(tags["addr:province"]);
  const postalCode = cleanTag(tags["addr:postcode"]);
  const country = cleanTag(tags["addr:country"]);
  const fullAddr = cleanTag(tags["addr:full"]);

  const streetLine = [houseNumber, street].filter(Boolean).join(" ").trim() || null;
  const parts = [streetLine, suburb, city, state, postalCode, country].filter(Boolean);
  const formatted = fullAddr || (parts.length > 0 ? parts.join(", ") : null);

  return {
    houseNumber,
    street,
    suburb,
    city,
    state,
    postalCode,
    country,
    formatted,
  };
}

function parsePositiveInteger(raw?: string | null): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const num = Number(trimmed);
  return Number.isSafeInteger(num) && num > 0 && num <= 20000 ? num : null;
}

export function normalizeOsmElement(
  el: OverpassElement,
  referenceCenter?: { latitude: number; longitude: number }
): NormalizedHotel | null {
  if (!el || typeof el.id !== "number" || !Number.isFinite(el.id)) return null;
  if (el.type !== "node" && el.type !== "way" && el.type !== "relation") return null;

  const tags = el.tags || {};
  const name = cleanTag(tags.name) || cleanTag(tags["name:en"]);
  if (!name) return null;

  const categoryInfo = normalizeAccommodationCategory(tags.tourism);
  if (!categoryInfo) return null;

  const coords = extractOsmCoordinates(el);
  if (!coords) return null;

  const website =
    validateOfficialWebsiteUrl(tags.website) ||
    validateOfficialWebsiteUrl(tags["contact:website"]) ||
    validateOfficialWebsiteUrl(tags.url) ||
    validateOfficialWebsiteUrl(tags["contact:url"]);

  const rawDirectBooking =
    validateOfficialWebsiteUrl(tags["website:booking"]) ||
    validateOfficialWebsiteUrl(tags["booking:website"]) ||
    validateOfficialWebsiteUrl(tags["reservation:website"]);
  const directBookingUrl =
    rawDirectBooking && rawDirectBooking !== website ? rawDirectBooking : null;

  const phone = cleanTag(tags.phone) || cleanTag(tags["contact:phone"]);
  const email = cleanTag(tags.email) || cleanTag(tags["contact:email"]);
  const operator = cleanTag(tags.operator);
  const brand = cleanTag(tags.brand);
  const stars = cleanTag(tags.stars);
  const rooms = parsePositiveInteger(tags.rooms);
  const wheelchair = cleanTag(tags.wheelchair);
  const internetAccess = cleanTag(tags.internet_access);
  const checkIn = cleanTag(tags.check_in);
  const checkOut = cleanTag(tags.check_out);
  const wikidata = cleanTag(tags.wikidata);
  const wikipedia = cleanTag(tags.wikipedia);

  const address = buildHotelAddress(tags);
  const osmImg = extractOsmImageUrl(tags);

  const distanceKm = referenceCenter
    ? calculateDistanceKm(
        referenceCenter.latitude,
        referenceCenter.longitude,
        coords.latitude,
        coords.longitude
      )
    : null;

  return {
    id: `osm:${el.type}:${el.id}`,
    osmType: el.type,
    osmId: el.id,
    osmUrl: `https://www.openstreetmap.org/${el.type}/${el.id}`,
    name,
    category: categoryInfo.category,
    categoryLabel: categoryInfo.label,
    latitude: coords.latitude,
    longitude: coords.longitude,
    distanceKm,
    address,
    phone,
    email,
    website,
    directBookingUrl,
    operator,
    brand,
    stars,
    rooms,
    wheelchair,
    internetAccess,
    checkIn,
    checkOut,
    wikidata,
    wikipedia,
    imageUrl: osmImg.imageUrl,
    imageAttribution: osmImg.imageAttribution,
    imageLicense: osmImg.imageUrl ? "See OpenStreetMap / Wikimedia source" : null,
    imageSource: osmImg.imageUrl ? "openstreetmap" : null,
    imageSourceUrl: osmImg.imageSourceUrl,
    imageFromOsmTag: Boolean(osmImg.imageUrl),
    source: "openstreetmap-overpass",
    attribution: OSM_HOTEL_ATTRIBUTION,
  };
}

function richnessScore(hotel: NormalizedHotel): number {
  let score = 0;
  if (hotel.website) score += 5;
  if (hotel.address.formatted) score += 3;
  if (hotel.phone) score += 2;
  if (hotel.stars) score += 2;
  if (hotel.rooms !== null) score += 1;
  if (hotel.operator || hotel.brand) score += 1;
  if (hotel.imageUrl) score += 2;
  if (hotel.osmType === "way" || hotel.osmType === "relation") score += 1;
  return score;
}

/**
 * Deduplicates OSM accommodations by stable OSM ID and by normalized name within ~120m proximity
 * (common in OSM when both a building way and an entrance/POI node exist for the same hotel).
 */
export function deduplicateHotels(hotels: NormalizedHotel[]): NormalizedHotel[] {
  const byOsmId = new Map<string, NormalizedHotel>();
  for (const h of hotels) {
    if (!byOsmId.has(h.id)) {
      byOsmId.set(h.id, h);
    }
  }

  const deduped: NormalizedHotel[] = [];
  for (const candidate of byOsmId.values()) {
    const normName = candidate.name.toLowerCase().replace(/[^a-z0-9]/g, "");
    const existingIdx = deduped.findIndex((existing) => {
      const existingNorm = existing.name.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (existingNorm !== normName) return false;
      const distKm = calculateDistanceKm(
        existing.latitude,
        existing.longitude,
        candidate.latitude,
        candidate.longitude
      );
      return distKm <= 0.15;
    });

    if (existingIdx === -1) {
      deduped.push(candidate);
    } else if (richnessScore(candidate) > richnessScore(deduped[existingIdx])) {
      deduped[existingIdx] = candidate;
    }
  }

  return deduped;
}

export function parseOverpassElements(
  elements: OverpassElement[],
  referenceCenter?: { latitude: number; longitude: number },
  categoryFilter: AccommodationCategoryFilter = "hotel"
): NormalizedHotel[] {
  const normalized: NormalizedHotel[] = [];
  for (const el of elements || []) {
    try {
      const hotel = normalizeOsmElement(el, referenceCenter);
      if (!hotel) continue;
      if (categoryFilter !== "all" && hotel.category !== categoryFilter) continue;
      normalized.push(hotel);
    } catch {
      // Skip malformed individual OSM element safely
    }
  }

  const unique = deduplicateHotels(normalized);
  unique.sort((a, b) => {
    const distDiff = (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999);
    if (Math.abs(distDiff) > 0.05) return distDiff;
    return richnessScore(b) - richnessScore(a);
  });

  return unique;
}

export function buildOverpassHotelQuery(options: {
  latitude: number;
  longitude: number;
  radiusMeters: number;
  category: AccommodationCategoryFilter;
  maxElements: number;
}): string {
  const safeRadius = Math.min(25000, Math.max(500, Math.round(options.radiusMeters)));
  const safeLimit = Math.min(80, Math.max(10, Math.round(options.maxElements)));

  // Convert radius to an indexed bounding box (faster & lighter on public Overpass servers than around:)
  const latDelta = safeRadius / 111320;
  const cosLat = Math.max(0.1, Math.cos((options.latitude * Math.PI) / 180));
  const lngDelta = safeRadius / (111320 * cosLat);

  const south = Math.max(-90, options.latitude - latDelta).toFixed(6);
  const north = Math.min(90, options.latitude + latDelta).toFixed(6);
  const west = Math.max(-180, options.longitude - lngDelta).toFixed(6);
  const east = Math.min(180, options.longitude + lngDelta).toFixed(6);

  const tourismFilter =
    options.category === "all"
      ? `["tourism"~"^(hotel|hostel|motel|guest_house|apartment)$"]`
      : `["tourism"="${options.category}"]`;

  return `[out:json][timeout:10];
(
  nwr${tourismFilter}["name"](${south},${west},${north},${east});
);
out center tags ${safeLimit};`;
}

async function fetchOverpassBatch(options: {
  latitude: number;
  longitude: number;
  radiusKm: number;
  category: AccommodationCategoryFilter;
  limit: number;
  timeoutMs: number;
  endpoints: string[];
}): Promise<NormalizedHotel[]> {
  const query = buildOverpassHotelQuery({
    latitude: options.latitude,
    longitude: options.longitude,
    radiusMeters: options.radiusKm * 1000,
    category: options.category,
    maxElements: Math.min(80, Math.max(options.limit * 2, 30)),
  });

  let lastError: OverpassError | null = null;

  for (const endpoint of options.endpoints) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs);

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
          Accept: "application/json",
          "User-Agent": USER_AGENT,
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });

      if (res.status === 429) {
        endpointCooldownUntil.set(endpoint, Date.now() + ENDPOINT_COOLDOWN_MS);
        lastError = new OverpassError(
          "OpenStreetMap Overpass server is temporarily rate-limiting requests. Please retry shortly.",
          "OVERPASS_RATE_LIMITED",
          503
        );
        continue;
      }

      if (res.status === 504 || res.status === 408) {
        endpointCooldownUntil.set(endpoint, Date.now() + ENDPOINT_COOLDOWN_MS);
        lastError = new OverpassError(
          "OpenStreetMap Overpass query timed out. Try a smaller search radius or retry.",
          "OVERPASS_TIMEOUT",
          504
        );
        continue;
      }

      if (!res.ok) {
        endpointCooldownUntil.set(endpoint, Date.now() + ENDPOINT_COOLDOWN_MS);
        lastError = new OverpassError(
          "OpenStreetMap Overpass server is temporarily unavailable. Please try again.",
          "OVERPASS_UNAVAILABLE",
          503
        );
        continue;
      }

      const contentType = (res.headers?.get?.("content-type") || "").toLowerCase();
      if (contentType && !contentType.includes("json")) {
        endpointCooldownUntil.set(endpoint, Date.now() + ENDPOINT_COOLDOWN_MS);
        lastError = new OverpassError(
          "OpenStreetMap Overpass endpoint returned a non-JSON response. Retrying fallback.",
          "OVERPASS_UNAVAILABLE",
          503
        );
        continue;
      }

      const json = (await res.json()) as OverpassResponse;
      if (!json || !Array.isArray(json.elements)) {
        lastError = new OverpassError(
          "OpenStreetMap Overpass response was malformed.",
          "OVERPASS_UNAVAILABLE",
          503
        );
        continue;
      }

      // Clear any previous cooldown on successful response
      endpointCooldownUntil.delete(endpoint);

      const parsed = parseOverpassElements(
        json.elements,
        { latitude: options.latitude, longitude: options.longitude },
        options.category
      ).filter((h) => h.distanceKm === null || h.distanceKm <= options.radiusKm + 0.1);

      return parsed.slice(0, options.limit);
    } catch (err) {
      endpointCooldownUntil.set(endpoint, Date.now() + ENDPOINT_COOLDOWN_MS);
      if ((err as Error)?.name === "AbortError") {
        lastError = new OverpassError(
          "OpenStreetMap Overpass request timed out. Try a smaller search radius or retry.",
          "OVERPASS_TIMEOUT",
          504
        );
      } else {
        lastError = new OverpassError(
          "Unable to reach OpenStreetMap Overpass server. Please check connectivity and retry.",
          "OVERPASS_UNAVAILABLE",
          503
        );
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw (
    lastError ||
    new OverpassError(
      "OpenStreetMap Overpass server is currently unavailable.",
      "OVERPASS_UNAVAILABLE",
      503
    )
  );
}

export async function queryOverpassHotels(options: {
  latitude: number;
  longitude: number;
  radiusKm: number;
  category: AccommodationCategoryFilter;
  limit: number;
  timeoutMs?: number;
}): Promise<NormalizedHotel[]> {
  if (
    !isValidCoordinate(options.latitude, options.longitude) ||
    (options.latitude === 0 && options.longitude === 0)
  ) {
    throw new Error("Invalid coordinates supplied to Overpass hotel query");
  }

  const timeoutMs = options.timeoutMs ?? 8500;
  const endpoints = getConfiguredOverpassEndpoints();

  try {
    return await fetchOverpassBatch({
      latitude: options.latitude,
      longitude: options.longitude,
      radiusKm: options.radiusKm,
      category: options.category,
      limit: options.limit,
      timeoutMs,
      endpoints,
    });
  } catch (err) {
    // If a wide search timed out in a dense city, try a lighter 2.5 km central bbox on the primary mirror
    if (
      err instanceof OverpassError &&
      err.code === "OVERPASS_TIMEOUT" &&
      options.radiusKm > 3 &&
      endpoints.length > 0
    ) {
      try {
        return await fetchOverpassBatch({
          latitude: options.latitude,
          longitude: options.longitude,
          radiusKm: 2.5,
          category: options.category,
          limit: options.limit,
          timeoutMs: Math.min(timeoutMs, 6500),
          endpoints: endpoints.slice(0, 2),
        });
      } catch {
        throw err;
      }
    }
    throw err;
  }
}
