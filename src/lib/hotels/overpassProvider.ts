import {
  calculateDistanceKm,
  calculateExactDistanceKm,
  isValidCoordinate,
  isValidNonZeroCoordinate,
} from "@/lib/geo/coordinates";
import {
  AccommodationCategory,
  AccommodationCategoryFilter,
  HotelAddress,
  NormalizedHotel,
  OSM_HOTEL_ATTRIBUTION,
  OsmElementType,
} from "@/lib/hotels/types";
import { validateOfficialWebsiteUrl } from "@/lib/hotels/websiteValidation";

const USER_AGENT = "TripPlanner/2.0 (https://demo-trip-nine.vercel.app; support@tripplanner.app)";
const DEFAULT_OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://lz4.overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];
const OSM_NOMINATIM_SEARCH_URL = "https://nominatim.openstreetmap.org/search";

// Deprioritize recently failed/rate-limited mirrors (60s) or banned/HTML mirrors (10m)
const endpointCooldownUntil = new Map<string, number>();
const ENDPOINT_COOLDOWN_MS = 60 * 1000;
const ENDPOINT_LONG_COOLDOWN_MS = 10 * 60 * 1000;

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
  error?: string;
  remark?: string;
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

const OSM_DISALLOWED_IMAGE_REGEX =
  /(montage|collage|locator|location[_ -]?map|district[_ -]?map|coat[_ -]of[_ -]arms|logo|icon|emblem|flag)/i;

export function extractOsmImageUrl(tags: Record<string, string | undefined>): {
  imageUrl: string | null;
  imageAttribution: string | null;
  imageSourceUrl: string | null;
} {
  const directImage = cleanTag(tags.image);
  if (directImage && /^https:\/\//i.test(directImage) && !/[\s<>"']/.test(directImage)) {
    try {
      const parsed = new URL(directImage);
      const pathLower = parsed.pathname.toLowerCase();
      const isBadExt = /\.(svg|pdf|tif|tiff|ogg|webm|mp4|html?)(?:$|\?)/i.test(pathLower);
      if (parsed.protocol === "https:" && !isBadExt && !OSM_DISALLOWED_IMAGE_REGEX.test(pathLower)) {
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
    if (
      fileName &&
      /\.(jpe?g|png|webp)$/i.test(fileName) &&
      !OSM_DISALLOWED_IMAGE_REGEX.test(fileName)
    ) {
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
 * Deduplicates OSM accommodations by stable OSM ID, by exact normalized coordinate key + name,
 * and by normalized name within ~150m proximity (common in OSM when both a building way
 * and an entrance/POI node exist for the same hotel).
 */
export function deduplicateHotels(hotels: NormalizedHotel[]): NormalizedHotel[] {
  const byOsmId = new Map<string, NormalizedHotel>();
  for (const h of hotels) {
    if (!isValidNonZeroCoordinate(h.latitude, h.longitude)) continue;
    const prev = byOsmId.get(h.id);
    if (!prev || richnessScore(h) > richnessScore(prev)) {
      byOsmId.set(h.id, h);
    }
  }

  const deduped: NormalizedHotel[] = [];
  for (const candidate of byOsmId.values()) {
    const normName = candidate.name.toLowerCase().replace(/[^a-z0-9]/g, "");
    const candCoordKey = `${candidate.latitude.toFixed(4)}:${candidate.longitude.toFixed(4)}`;
    const existingIdx = deduped.findIndex((existing) => {
      const existingNorm = existing.name.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (existingNorm !== normName) return false;
      const existingCoordKey = `${existing.latitude.toFixed(4)}:${existing.longitude.toFixed(4)}`;
      if (existingCoordKey === candCoordKey) return true;
      const distKm = calculateExactDistanceKm(
        existing.latitude,
        existing.longitude,
        candidate.latitude,
        candidate.longitude
      );
      return distKm !== null && distKm <= 0.15;
    });

    if (existingIdx === -1) {
      deduped.push(candidate);
    } else if (richnessScore(candidate) > richnessScore(deduped[existingIdx])) {
      deduped[existingIdx] = candidate;
    }
  }

  return deduped;
}

/**
 * Strictly enforces Haversine radius filtering (exactDistanceKm <= radiusKm) after
 * normalization, rejecting invalid or (0,0) coordinates and recalculating displayed
 * distance from the exact same reference center used for filtering.
 */
export function filterHotelsStrictlyWithinRadius(
  hotels: NormalizedHotel[],
  referenceCenter: { latitude: number; longitude: number },
  radiusKm: number,
  categoryFilter: AccommodationCategoryFilter = "all"
): NormalizedHotel[] {
  if (
    !isValidNonZeroCoordinate(referenceCenter.latitude, referenceCenter.longitude) ||
    !Number.isFinite(radiusKm) ||
    radiusKm <= 0
  ) {
    return [];
  }

  const verified: Array<{ hotel: NormalizedHotel; exactDistanceKm: number }> = [];

  for (const hotel of deduplicateHotels(hotels || [])) {
    if (!hotel || !hotel.name?.trim()) continue;
    if (!normalizeAccommodationCategory(hotel.category)) continue;
    if (categoryFilter !== "all" && hotel.category !== categoryFilter) continue;
    if (!isValidNonZeroCoordinate(hotel.latitude, hotel.longitude)) continue;

    const exactDist = calculateExactDistanceKm(
      referenceCenter.latitude,
      referenceCenter.longitude,
      hotel.latitude,
      hotel.longitude
    );
    if (exactDist === null || exactDist > radiusKm) continue;

    verified.push({
      exactDistanceKm: exactDist,
      hotel: {
        ...hotel,
        distanceKm: Math.round(exactDist * 10) / 10,
      },
    });
  }

  verified.sort((a, b) => {
    const distDiff = a.exactDistanceKm - b.exactDistanceKm;
    if (Math.abs(distDiff) > 0.05) return distDiff;
    return richnessScore(b.hotel) - richnessScore(a.hotel);
  });

  return verified.map((entry) => entry.hotel);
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

  return `[out:json][timeout:12];
(
  nwr${tourismFilter}["name"](${south},${west},${north},${east});
);
out center tags ${safeLimit};`;
}

async function querySingleOverpassEndpoint(
  endpoint: string,
  query: string,
  options: {
    latitude: number;
    longitude: number;
    radiusKm: number;
    category: AccommodationCategoryFilter;
    limit: number;
    timeoutMs: number;
  },
  externalSignal?: AbortSignal
): Promise<NormalizedHotel[]> {
  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }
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
      throw new OverpassError(
        "OpenStreetMap Overpass server is temporarily rate-limiting requests. Please retry shortly.",
        "OVERPASS_RATE_LIMITED",
        503
      );
    }

    if (res.status === 504 || res.status === 408) {
      endpointCooldownUntil.set(endpoint, Date.now() + ENDPOINT_COOLDOWN_MS);
      throw new OverpassError(
        "OpenStreetMap Overpass query timed out. Try a smaller search radius or retry.",
        "OVERPASS_TIMEOUT",
        504
      );
    }

    if (!res.ok) {
      endpointCooldownUntil.set(endpoint, Date.now() + ENDPOINT_COOLDOWN_MS);
      throw new OverpassError(
        "OpenStreetMap Overpass server is temporarily unavailable. Please try again.",
        "OVERPASS_UNAVAILABLE",
        503
      );
    }

    const contentType = (res.headers?.get?.("content-type") || "").toLowerCase();
    if (contentType && !contentType.includes("json")) {
      endpointCooldownUntil.set(endpoint, Date.now() + ENDPOINT_LONG_COOLDOWN_MS);
      throw new OverpassError(
        "OpenStreetMap Overpass endpoint returned a non-JSON response. Retrying fallback.",
        "OVERPASS_UNAVAILABLE",
        503
      );
    }

    const json = (await res.json()) as OverpassResponse;
    if (json && typeof json.error === "string" && json.error.trim().length > 0) {
      const lowerErr = json.error.toLowerCase();
      const cooldown = lowerErr.includes("banned")
        ? ENDPOINT_LONG_COOLDOWN_MS
        : ENDPOINT_COOLDOWN_MS;
      endpointCooldownUntil.set(endpoint, Date.now() + cooldown);
      throw new OverpassError(
        "OpenStreetMap Overpass mirror rejected this query. Retrying fallback.",
        "OVERPASS_UNAVAILABLE",
        503
      );
    }
    if (!json || !Array.isArray(json.elements)) {
      endpointCooldownUntil.set(endpoint, Date.now() + ENDPOINT_COOLDOWN_MS);
      throw new OverpassError(
        "OpenStreetMap Overpass response was malformed.",
        "OVERPASS_UNAVAILABLE",
        503
      );
    }

    endpointCooldownUntil.delete(endpoint);

    const parsed = parseOverpassElements(
      json.elements,
      { latitude: options.latitude, longitude: options.longitude },
      options.category
    );
    const strict = filterHotelsStrictlyWithinRadius(
      parsed,
      { latitude: options.latitude, longitude: options.longitude },
      options.radiusKm,
      options.category
    );

    return strict.slice(0, options.limit);
  } catch (err) {
    if (err instanceof OverpassError) {
      throw err;
    }
    if (externalSignal?.aborted) {
      throw new OverpassError("Request superseded by faster mirror.", "OVERPASS_UNAVAILABLE", 503);
    }
    endpointCooldownUntil.set(endpoint, Date.now() + ENDPOINT_COOLDOWN_MS);
    if ((err as Error)?.name === "AbortError") {
      throw new OverpassError(
        "OpenStreetMap Overpass request timed out. Try a smaller search radius or retry.",
        "OVERPASS_TIMEOUT",
        504
      );
    }
    throw new OverpassError(
      "Unable to reach OpenStreetMap Overpass server. Please check connectivity and retry.",
      "OVERPASS_UNAVAILABLE",
      503
    );
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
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
  const endpoints = options.endpoints;

  // Race top 2 healthy mirrors concurrently to avoid 15-25s sequential mirror stalls
  const primaryWave = endpoints.slice(0, 2);
  const secondaryWave = endpoints.slice(2);

  if (primaryWave.length >= 2) {
    const waveAbort = new AbortController();
    try {
      const winner = await Promise.any(
        primaryWave.map((ep) => querySingleOverpassEndpoint(ep, query, options, waveAbort.signal))
      );
      waveAbort.abort();
      return winner;
    } catch (aggErr) {
      const errors =
        aggErr && typeof aggErr === "object" && "errors" in aggErr && Array.isArray((aggErr as { errors?: unknown[] }).errors)
          ? (aggErr as { errors: unknown[] }).errors
          : [aggErr];
      const firstOverpass = errors.find((e): e is OverpassError => e instanceof OverpassError);
      if (firstOverpass) lastError = firstOverpass;
    }
  } else if (primaryWave.length === 1) {
    try {
      return await querySingleOverpassEndpoint(primaryWave[0], query, options);
    } catch (err) {
      if (err instanceof OverpassError) lastError = err;
    }
  }

  for (const endpoint of secondaryWave) {
    try {
      return await querySingleOverpassEndpoint(endpoint, query, options);
    } catch (err) {
      if (err instanceof OverpassError) lastError = err;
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

interface NominatimHotelItem {
  osm_type?: string;
  osm_id?: number;
  lat?: string;
  lon?: string;
  category?: string;
  class?: string;
  type?: string;
  name?: string;
  display_name?: string;
  extratags?: Record<string, string | undefined>;
  address?: Record<string, string | undefined>;
}

/**
 * Polite OpenStreetMap Nominatim fallback used ONLY when all Overpass mirrors
 * are overloaded, rate-limited, or blocked on serverless cloud IPs.
 * Returns genuine OpenStreetMap ODbL accommodation records normalized through
 * the exact same OSM parser, distance filter, and website validator.
 */
export async function queryOsmNominatimHotelsFallback(options: {
  latitude: number;
  longitude: number;
  radiusKm: number;
  category: AccommodationCategoryFilter;
  limit: number;
  searchQuery?: string;
  timeoutMs?: number;
}): Promise<NormalizedHotel[]> {
  const safeRadius = Math.min(25000, Math.max(500, Math.round(options.radiusKm * 1000)));
  const latDelta = safeRadius / 111320;
  const cosLat = Math.max(0.1, Math.cos((options.latitude * Math.PI) / 180));
  const lngDelta = safeRadius / (111320 * cosLat);

  const south = Math.max(-90, options.latitude - latDelta).toFixed(6);
  const north = Math.min(90, options.latitude + latDelta).toFixed(6);
  const west = Math.max(-180, options.longitude - lngDelta).toFixed(6);
  const east = Math.min(180, options.longitude + lngDelta).toFixed(6);

  const categoryTerm =
    options.category === "all"
      ? "hotel"
      : options.category === "guest_house"
        ? "guest house"
        : options.category;

  const queryTerm =
    options.searchQuery && options.searchQuery.trim().length >= 3
      ? options.searchQuery.split(",")[0].trim()
      : categoryTerm;

  const url = new URL(OSM_NOMINATIM_SEARCH_URL);
  url.searchParams.set("q", queryTerm);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("extratags", "1");
  url.searchParams.set("bounded", "1");
  url.searchParams.set("viewbox", `${west},${north},${east},${south}`);
  url.searchParams.set("limit", String(Math.min(40, Math.max(12, options.limit * 2))));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 7000);

  try {
    const res = await fetch(url.toString(), {
      method: "GET",
      headers: {
        Accept: "application/json",
        "User-Agent": USER_AGENT,
      },
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new OverpassError(
        "OpenStreetMap accommodation fallback is temporarily unavailable. Please retry shortly.",
        res.status === 429 ? "OVERPASS_RATE_LIMITED" : "OVERPASS_UNAVAILABLE",
        503
      );
    }

    const rows = (await res.json()) as NominatimHotelItem[];
    if (!Array.isArray(rows)) {
      return [];
    }

    const elements: OverpassElement[] = [];
    for (const row of rows) {
      const osmClass = row?.category || row?.class;
      if (!row || osmClass !== "tourism") continue;
      const normalizedCat = normalizeAccommodationCategory(row.type);
      if (!normalizedCat) continue;
      const latNum = Number(row.lat);
      const lonNum = Number(row.lon);
      const osmId = Number(row.osm_id);
      if (!Number.isFinite(latNum) || !Number.isFinite(lonNum) || !Number.isFinite(osmId)) continue;
      const osmType: OsmElementType =
        row.osm_type === "way" || row.osm_type === "relation" ? row.osm_type : "node";

      const addr = row.address || {};
      const extra = row.extratags || {};
      const inferredName =
        cleanTag(row.name) ||
        cleanTag(addr.hotel) ||
        cleanTag(addr.tourism) ||
        cleanTag((row.display_name || "").split(",")[0]);
      if (!inferredName) continue;

      elements.push({
        type: osmType,
        id: osmId,
        lat: latNum,
        lon: lonNum,
        tags: {
          ...extra,
          tourism: normalizedCat.category,
          name: inferredName,
          "addr:housenumber": extra["addr:housenumber"] || addr.house_number,
          "addr:street": extra["addr:street"] || addr.road,
          "addr:suburb": extra["addr:suburb"] || addr.suburb || addr.neighbourhood,
          "addr:city": extra["addr:city"] || addr.city || addr.town || addr.village,
          "addr:state": extra["addr:state"] || addr.state,
          "addr:postcode": extra["addr:postcode"] || addr.postcode,
          "addr:country": extra["addr:country"] || addr.country,
        },
      });
    }

    const parsed = parseOverpassElements(
      elements,
      { latitude: options.latitude, longitude: options.longitude },
      options.category
    );
    const strict = filterHotelsStrictlyWithinRadius(
      parsed,
      { latitude: options.latitude, longitude: options.longitude },
      options.radiusKm,
      options.category
    );

    return strict.slice(0, options.limit);
  } catch (err) {
    if (err instanceof OverpassError) throw err;
    if ((err as Error)?.name === "AbortError") {
      throw new OverpassError(
        "OpenStreetMap hotel discovery timed out. Try a smaller search radius or retry.",
        "OVERPASS_TIMEOUT",
        504
      );
    }
    throw new OverpassError(
      "Unable to reach OpenStreetMap hotel services. Please check connectivity and retry.",
      "OVERPASS_UNAVAILABLE",
      503
    );
  } finally {
    clearTimeout(timer);
  }
}

export async function queryOverpassHotels(options: {
  latitude: number;
  longitude: number;
  radiusKm: number;
  category: AccommodationCategoryFilter;
  limit: number;
  searchQuery?: string;
  timeoutMs?: number;
  allowNominatimFallback?: boolean;
}): Promise<NormalizedHotel[]> {
  if (
    !isValidCoordinate(options.latitude, options.longitude) ||
    (options.latitude === 0 && options.longitude === 0)
  ) {
    throw new Error("Invalid coordinates supplied to Overpass hotel query");
  }

  const timeoutMs = options.timeoutMs ?? 6000;
  const endpoints = getConfiguredOverpassEndpoints();
  const useNominatimFallback =
    options.allowNominatimFallback !== undefined
      ? options.allowNominatimFallback
      : !(process.env.OVERPASS_API_URL || "").trim();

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
    // Polite OpenStreetMap Nominatim fallback using the exact requested radius (never silently widening/shrinking)
    if (err instanceof OverpassError && useNominatimFallback) {
      try {
        return await queryOsmNominatimHotelsFallback({
          latitude: options.latitude,
          longitude: options.longitude,
          radiusKm: options.radiusKm,
          category: options.category,
          limit: options.limit,
          searchQuery: options.searchQuery,
          timeoutMs: 7500,
        });
      } catch {
        throw err;
      }
    }

    throw err;
  }
}
