import {
  DiscoveryCategory,
  GeoDiscoverOptions,
  GeoDiscoverResult,
  GeoProvider,
  GeoSearchOptions,
  NormalizedPlace,
  PlaceKind,
} from "@/lib/geo/types";
import { computeDistanceMeters } from "@/lib/images/relevance";
import { rankAutocompletePlaces } from "@/lib/geo/autocompleteRelevance";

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
};

function mapGeoapifyCategory(cats: string[] = []): PlaceKind {
  const joined = cats.join(",").toLowerCase();
  if (joined.includes("accommodation")) return "lodging";
  if (joined.includes("catering") || joined.includes("restaurant") || joined.includes("cafe")) return "food";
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
  const meters = computeDistanceMeters(originLat, originLng, targetLat, targetLng);
  return Math.round((meters / 1000) * 10) / 10;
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
    return rankAutocompletePlaces(raw, options.query);
  }

  async searchPlaces(options: GeoSearchOptions): Promise<NormalizedPlace[]> {
    const limit = Math.min(25, Math.max(1, options.limit || 12));
    const url = new URL("https://api.geoapify.com/v1/geocode/autocomplete");
    url.searchParams.set("text", options.query);
    url.searchParams.set("limit", String(limit));
    url.searchParams.set("lang", "en");
    url.searchParams.set("apiKey", this.apiKey);

    if (options.countryCode) {
      url.searchParams.set("filter", `countrycode:${options.countryCode.toLowerCase()}`);
    }
    if (options.latitude !== undefined && options.longitude !== undefined) {
      url.searchParams.set("bias", `proximity:${options.longitude},${options.latitude}`);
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
          city?: string;
          formatted?: string;
          lat: number;
          lon: number;
          result_type?: string;
          category?: string;
        };
      }>;
    };

    return (json.features || []).map((f) => {
      const p = f.properties;
      const name = p.name || p.city || p.state || p.country || p.formatted || "Unknown Place";
      const kind: PlaceKind =
        p.result_type === "country"
          ? "country"
          : p.result_type === "state"
            ? "region"
            : p.result_type === "city"
              ? "city"
              : "place";

      return {
        placeId: `geoapify:${p.place_id || `${p.lat}_${p.lon}`}`,
        provider: this.name,
        name,
        displayName: p.formatted || name,
        country: p.country || "",
        countryCode: (p.country_code || "").toUpperCase(),
        region: p.state || null,
        city: p.city || null,
        formattedAddress: p.formatted || name,
        latitude: p.lat,
        longitude: p.lon,
        category: kind,
        subcategory: p.category || p.result_type || null,
        description: p.formatted || null,
        imageUrl: null,
        mapUrl: `https://www.openstreetmap.org/?mlat=${p.lat.toFixed(5)}&mlon=${p.lon.toFixed(5)}#map=15/${p.lat.toFixed(5)}/${p.lon.toFixed(5)}`,
      };
    });
  }

  async discoverPlaces(options: GeoDiscoverOptions): Promise<GeoDiscoverResult> {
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

    const isCommercial = options.category === "food" || options.category === "lodging";

    const items: NormalizedPlace[] = (json.features || [])
      .filter((f) => Boolean(f.properties?.name))
      .map((f) => {
        const p = f.properties;
        const name = p.name || "Unnamed Place";
        const kind = mapGeoapifyCategory(p.categories);
        const distanceKm = roundDistanceKm(options.latitude, options.longitude, p.lat, p.lon);

        return {
          placeId: `geoapify:${p.place_id || `${p.lat}_${p.lon}`}`,
          provider: this.name,
          name,
          displayName: name,
          country: p.country || options.countryName || "",
          countryCode: (p.country_code || options.countryCode || "").toUpperCase(),
          region: p.state || null,
          city: p.city || options.placeName || null,
          formattedAddress: p.formatted || `${name}, ${p.city || options.placeName || ""}`,
          latitude: p.lat,
          longitude: p.lon,
          category: kind,
          subcategory: p.categories?.[0] || null,
          description: p.formatted || `${name} located ${distanceKm} km from center.`,
          imageUrl: null,
          distanceKm,
          popularityScore: 10,
          isTouristAttraction: !isCommercial,
          mapUrl: `https://www.openstreetmap.org/?mlat=${p.lat.toFixed(5)}&mlon=${p.lon.toFixed(5)}#map=16/${p.lat.toFixed(5)}/${p.lon.toFixed(5)}`,
        };
      });

    // Apply sorting
    if (options.sort === "distance") {
      items.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
    }

    return {
      items,
      hasMore: items.length === limit,
      totalEstimate: items.length,
      provider: this.name,
    };
  }
}
