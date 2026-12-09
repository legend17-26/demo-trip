import {
  DiscoveryCategory,
  GeoDiscoverOptions,
  GeoDiscoverResult,
  GeoProvider,
  GeoReverseOptions,
  GeoSearchOptions,
  NormalizedPlace,
  PlaceKind,
  ReverseGeocodeResult,
} from "@/lib/geo/types";
import {
  buildOpenStreetMapUrl,
  calculateDistanceKm,
  isValidCoordinate,
} from "@/lib/geo/coordinates";
import {
  isValidAutocompleteCoordinate,
  parseAutocompleteQuery,
  rankAutocompletePlaces,
} from "@/lib/geo/autocompleteRelevance";

const USER_AGENT = "TripPlannerApp/2.0 (https://tripplanner.local; contact@tripplanner.local)";

const GEOAPIFY_CATEGORY_MAP: Record<DiscoveryCategory, string> = {
  all: "tourism.sights,tourism.attraction,natural,leisure.park,entertainment.museum,heritage",
  popular: "tourism.attraction,tourism.sights,heritage",
  attraction: "tourism.attraction,tourism.sights,entertainment.museum",
  historical: "heritage,tourism.sights.memorial,tourism.sights.castle,tourism.sights.archaeological_site",
  beach: "beach,natural.sand,natural.water",
  nature: "natural,leisure.park,national_park",
  mountain: "natural.mountain,tourism.sights.viewpoint",
  waterfall: "natural.water,natural",
  religious: "religion.place_of_worship,tourism.sights.place_of_worship",
  museum: "entertainment.museum,entertainment.culture.art_gallery",
  adventure: "sport,natural.mountain,leisure.park",
  wildlife: "natural.protected_area,entertainment.zoo,entertainment.aquarium",
  family: "entertainment.theme_park,entertainment.zoo,entertainment.aquarium,leisure.park",
  hidden_gem: "tourism.sights.viewpoint,heritage,natural",
  food: "catering.restaurant,catering.cafe",
  lodging: "accommodation.hotel,accommodation.hostel,accommodation.guest_house,accommodation.motel",
  shopping: "commercial.shopping_mall,commercial.marketplace,commercial.department_store,commercial.gift_and_souvenir",
  entertainment: "entertainment.cinema,entertainment.theme_park,entertainment.activity_park,entertainment.culture.theatre",
};

function mapGeoapifyCategory(cats: string[] = []): PlaceKind {
  const joined = cats.join(",").toLowerCase();
  if (joined.includes("accommodation")) return "lodging";
  if (joined.includes("catering") || joined.includes("restaurant") || joined.includes("cafe")) return "food";
  if (joined.includes("commercial.shopping") || joined.includes("marketplace") || joined.includes("department_store")) return "shopping";
  if (joined.includes("cinema") || joined.includes("theatre") || joined.includes("activity_park") || joined.includes("nightclub")) return "entertainment";
  if (joined.includes("waterfall")) return "waterfall";
  if (joined.includes("beach")) return "beach";
  if (joined.includes("mountain") || joined.includes("peak")) return "mountain";
  if (
    joined.includes("religion") ||
    joined.includes("worship") ||
    joined.includes("temple") ||
    joined.includes("church") ||
    joined.includes("mosque")
  ) {
    return "religious";
  }
  if (joined.includes("museum") || joined.includes("gallery")) return "museum";
  if (joined.includes("zoo") || joined.includes("wildlife") || joined.includes("aquarium")) return "wildlife";
  if (joined.includes("theme_park") || joined.includes("amusement")) return "family";
  if (
    joined.includes("heritage") ||
    joined.includes("memorial") ||
    joined.includes("castle") ||
    joined.includes("archaeological") ||
    joined.includes("historic")
  ) {
    return "historical";
  }
  if (joined.includes("natural") || joined.includes("park")) return "nature";
  if (joined.includes("populated_place.city") || joined.includes("administrative")) return "city";
  return "attraction";
}

function roundDistanceKm(
  originLat: number,
  originLng: number,
  targetLat: number,
  targetLng: number
): number {
  return calculateDistanceKm(originLat, originLng, targetLat, targetLng);
}

function fetchWithTimeout(url: string, timeoutMs = 6500): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "application/json",
    },
    signal: controller.signal,
  }).finally(() => clearTimeout(timer));
}

export class GeoapifyGeoProvider implements GeoProvider {
  readonly name = "geoapify";
  readonly cacheable = true;
  private readonly apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  /**
   * Lightweight autocomplete for destination searches.
   */
  async searchPlacesAutocomplete(options: GeoSearchOptions): Promise<NormalizedPlace[]> {
    const raw = await this.searchPlaces(options);
    return rankAutocompletePlaces(raw, options.query, {
      countryCode: options.countryCode,
      worldwide: options.worldwide,
    });
  }

  async searchPlaces(options: GeoSearchOptions): Promise<NormalizedPlace[]> {
    const parsed = parseAutocompleteQuery(options.query, {
      countryCode: options.countryCode,
      worldwide: options.worldwide,
    });
    const limit = Math.min(25, Math.max(1, options.limit || 12));
    const url = new URL("https://api.geoapify.com/v1/geocode/autocomplete");
    url.searchParams.set("text", parsed.rawQuery);
    url.searchParams.set("limit", String(Math.min(25, Math.max(limit, 12))));
    url.searchParams.set("lang", "en");
    url.searchParams.set("apiKey", this.apiKey);

    if (parsed.explicitCountryCode) {
      url.searchParams.set("filter", `countrycode:${parsed.explicitCountryCode.toLowerCase()}`);
    } else if (!parsed.worldwide && parsed.preferredCountryCode) {
      url.searchParams.set("bias", `countrycode:${parsed.preferredCountryCode.toLowerCase()}`);
    }

    if (
      options.latitude !== undefined &&
      options.longitude !== undefined &&
      isValidCoordinate(options.latitude, options.longitude)
    ) {
      // Geoapify proximity bias strictly expects [longitude, latitude] order
      url.searchParams.append("bias", `proximity:${options.longitude},${options.latitude}`);
    }

    let res: Response;
    try {
      res = await fetchWithTimeout(url.toString(), 6500);
    } catch (err) {
      throw new Error(`Geoapify autocomplete network error or timeout: ${(err as Error).message}`);
    }

    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        throw new Error(`Geoapify authentication failed (HTTP ${res.status}): Check API key configuration`);
      }
      if (res.status === 429) {
        throw new Error("Geoapify API rate limit or quota exceeded (HTTP 429)");
      }
      throw new Error(`Geoapify autocomplete returned HTTP ${res.status}`);
    }

    const json = (await res.json()) as {
      features?: Array<{
        properties: {
          place_id?: string;
          name?: string;
          country?: string;
          country_code?: string;
          state?: string;
          county?: string;
          city?: string;
          town?: string;
          village?: string;
          suburb?: string;
          formatted?: string;
          lat: number;
          lon: number;
          result_type?: string;
          category?: string;
          rank?: {
            importance?: number;
            confidence?: number;
            popularity?: number;
          };
        };
      }>;
    };

    const normalized = (json.features || [])
      .filter((f) => isValidAutocompleteCoordinate(f.properties?.lat, f.properties?.lon))
      .map((f) => {
        const p = f.properties;
        const resultType = (p.result_type || "").toLowerCase();
        const city = p.city || p.town || p.village || null;
        const stateOrRegion = p.state || p.county || null;
        const name =
          resultType === "country"
            ? p.country || p.name || p.formatted || "Unknown Place"
            : resultType === "state"
              ? p.state || p.name || p.formatted || "Unknown Place"
              : p.name || city || stateOrRegion || p.country || p.formatted || "Unknown Place";

        const kind: PlaceKind =
          resultType === "country"
            ? "country"
            : resultType === "state" || resultType === "county"
              ? "region"
              : resultType === "city"
                ? "city"
                : resultType === "suburb" || resultType === "postcode"
                  ? "locality"
                  : "place";

        const placeType =
          resultType === "country"
            ? ("country" as const)
            : resultType === "state"
              ? ("state" as const)
              : resultType === "county"
                ? ("region" as const)
                : resultType === "city"
                  ? ("city" as const)
                  : resultType === "suburb"
                    ? ("locality" as const)
                    : ("place" as const);

        const importance =
          typeof p.rank?.importance === "number" && Number.isFinite(p.rank.importance)
            ? p.rank.importance
            : typeof p.rank?.popularity === "number" && Number.isFinite(p.rank.popularity)
              ? Math.min(1, p.rank.popularity / 10)
              : null;

        return {
          placeId: `geoapify:${p.place_id || `${p.lat.toFixed(5)}_${p.lon.toFixed(5)}`}`,
          provider: this.name,
          name,
          displayName: p.formatted || name,
          country: p.country || "",
          countryCode: (p.country_code || "").toUpperCase(),
          region: stateOrRegion,
          city: resultType === "state" || resultType === "country" ? null : city,
          formattedAddress: p.formatted || name,
          latitude: p.lat,
          longitude: p.lon,
          category: kind,
          placeType,
          subcategory: p.category || p.result_type || null,
          importance,
          description: p.formatted || null,
          imageUrl: null,
          mapUrl: buildOpenStreetMapUrl(p.lat, p.lon, 15),
        };
      });

    return rankAutocompletePlaces(normalized, options.query, {
      countryCode: options.countryCode,
      worldwide: options.worldwide,
    }).slice(0, limit);
  }

  /**
   * Reverse geocoding using Geoapify /v1/geocode/reverse.
   * Returns only fields supplied by Geoapify (never fabricates missing fields).
   */
  async reverseGeocode(options: GeoReverseOptions): Promise<ReverseGeocodeResult | null> {
    if (!isValidCoordinate(options.latitude, options.longitude)) {
      throw new Error("Invalid coordinates supplied to Geoapify reverse geocoding");
    }

    const url = new URL("https://api.geoapify.com/v1/geocode/reverse");
    url.searchParams.set("lat", String(options.latitude));
    url.searchParams.set("lon", String(options.longitude));
    url.searchParams.set("lang", options.lang || "en");
    url.searchParams.set("limit", "1");
    url.searchParams.set("apiKey", this.apiKey);

    let res: Response;
    try {
      res = await fetchWithTimeout(url.toString(), 6500);
    } catch (err) {
      throw new Error(`Geoapify reverse geocoding network error or timeout: ${(err as Error).message}`);
    }

    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        throw new Error(`Geoapify authentication failed (HTTP ${res.status}): Check API key configuration`);
      }
      if (res.status === 429) {
        throw new Error("Geoapify API rate limit or quota exceeded (HTTP 429)");
      }
      throw new Error(`Geoapify reverse geocoding returned HTTP ${res.status}`);
    }

    const json = (await res.json()) as {
      features?: Array<{
        properties?: {
          place_id?: string;
          formatted?: string;
          address_line1?: string;
          housenumber?: string;
          street?: string;
          suburb?: string;
          district?: string;
          neighbourhood?: string;
          village?: string;
          town?: string;
          city?: string;
          county?: string;
          state?: string;
          country?: string;
          country_code?: string;
          postcode?: string;
          lat?: number;
          lon?: number;
          result_type?: string;
          rank?: { confidence?: number };
        };
      }>;
    };

    const props = json.features?.[0]?.properties;
    if (!props) return null;

    const resolvedLat = isValidCoordinate(props.lat, props.lon) ? props.lat! : options.latitude;
    const resolvedLng = isValidCoordinate(props.lat, props.lon) ? props.lon! : options.longitude;
    const street = [props.housenumber, props.street].filter(Boolean).join(" ").trim() || null;
    const suburb = props.suburb || props.neighbourhood || props.district || null;
    const city = props.city || props.town || props.village || null;
    const state = props.state || props.county || null;
    const country = props.country || null;
    const countryCode = props.country_code ? props.country_code.toUpperCase() : null;
    const postalCode = props.postcode || null;
    const fallbackFormatted = [street, suburb, city, state, postalCode, country]
      .filter(Boolean)
      .join(", ");
    const formattedAddress =
      props.formatted || fallbackFormatted || `${resolvedLat.toFixed(5)}, ${resolvedLng.toFixed(5)}`;

    const confidenceRaw = props.rank?.confidence;
    const geocodingConfidence =
      typeof confidenceRaw === "number" && Number.isFinite(confidenceRaw)
        ? Math.max(0, Math.min(1, confidenceRaw))
        : null;

    return {
      placeId: props.place_id ? `geoapify:${props.place_id}` : null,
      provider: this.name,
      formattedAddress,
      street,
      suburb,
      city,
      state,
      country,
      countryCode,
      postalCode,
      latitude: resolvedLat,
      longitude: resolvedLng,
      resultType: props.result_type || null,
      geocodingConfidence,
      mapUrl: buildOpenStreetMapUrl(resolvedLat, resolvedLng, 16),
    };
  }

  async discoverPlaces(options: GeoDiscoverOptions): Promise<GeoDiscoverResult> {
    if (!isValidCoordinate(options.latitude, options.longitude)) {
      throw new Error("Invalid coordinates supplied to Geoapify places discovery");
    }

    const limit = Math.min(30, Math.max(1, options.limit || 12));
    const offset = Math.max(0, options.offset || 0);
    const radius = Math.min(50000, Math.max(1000, options.radiusMeters || 10000));
    const url = new URL("https://api.geoapify.com/v2/places");

    const categoryFilter = GEOAPIFY_CATEGORY_MAP[options.category] || GEOAPIFY_CATEGORY_MAP.all;
    url.searchParams.set("categories", categoryFilter);
    url.searchParams.set("filter", `circle:${options.longitude},${options.latitude},${radius}`);
    url.searchParams.set("bias", `proximity:${options.longitude},${options.latitude}`);
    url.searchParams.set("limit", String(limit));
    url.searchParams.set("offset", String(offset));
    url.searchParams.set("apiKey", this.apiKey);

    let res: Response;
    try {
      res = await fetchWithTimeout(url.toString(), 6500);
    } catch (err) {
      throw new Error(`Geoapify places network error or timeout: ${(err as Error).message}`);
    }

    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        throw new Error(`Geoapify authentication failed (HTTP ${res.status}): Check API key configuration`);
      }
      if (res.status === 429) {
        throw new Error("Geoapify API rate limit or quota exceeded (HTTP 429)");
      }
      throw new Error(`Geoapify places returned HTTP ${res.status}`);
    }

    const json = (await res.json()) as {
      features?: Array<{
        properties: {
          place_id?: string;
          name?: string;
          country?: string;
          country_code?: string;
          state?: string;
          city?: string;
          formatted?: string;
          lat: number;
          lon: number;
          categories?: string[];
        };
      }>;
    };

    const isCommercial =
      options.category === "food" ||
      options.category === "lodging" ||
      options.category === "shopping" ||
      options.category === "entertainment";

    const seenKeys = new Set<string>();
    const queryFilterLower = (options.queryFilter || "").trim().toLowerCase();
    const items: NormalizedPlace[] = [];

    for (const f of json.features || []) {
      const p = f.properties;
      if (!p?.name || !isValidCoordinate(p.lat, p.lon)) continue;

      const name = p.name.trim();
      const dedupeKey = `${name.toLowerCase().replace(/[^a-z0-9]/g, "")}:${p.lat.toFixed(3)}:${p.lon.toFixed(3)}`;
      if (seenKeys.has(dedupeKey)) continue;

      const kind = mapGeoapifyCategory(p.categories);
      if (queryFilterLower) {
        const hay = `${name} ${p.formatted || ""} ${kind} ${(p.categories || []).join(" ")}`.toLowerCase();
        if (!hay.includes(queryFilterLower)) continue;
      }

      seenKeys.add(dedupeKey);
      const distanceKm = roundDistanceKm(options.latitude, options.longitude, p.lat, p.lon);

      items.push({
        placeId: `geoapify:${p.place_id || `${p.lat}_${p.lon}`}`,
        provider: this.name,
        name,
        displayName: name,
        country: p.country || options.countryName || "",
        countryCode: (p.country_code || options.countryCode || "").toUpperCase(),
        region: p.state || null,
        city: p.city || options.placeName || null,
        formattedAddress: p.formatted || "",
        latitude: p.lat,
        longitude: p.lon,
        category: kind,
        subcategory: p.categories?.[0] || null,
        description: p.formatted || null,
        imageUrl: null,
        distanceKm,
        popularityScore: 10,
        isTouristAttraction: !isCommercial,
        mapUrl: buildOpenStreetMapUrl(p.lat, p.lon, 16),
      });
    }

    // Apply distance sorting when requested
    if (options.sort === "distance") {
      items.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
    }

    return {
      items,
      hasMore: (json.features || []).length === limit,
      totalEstimate: items.length,
      provider: this.name,
    };
  }
}
