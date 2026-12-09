import {
  GeoDiscoverOptions,
  GeoDiscoverResult,
  GeoProvider,
  GeoSearchOptions,
  NormalizedPlace,
} from "@/lib/geo/types";
import { buildOpenStreetMapUrl, isValidCoordinate } from "@/lib/geo/coordinates";

/**
 * Adapter for Google Places API (New).
 * Activated when GOOGLE_PLACES_API_KEY is configured and GEO_PROVIDER=google.
 * Disables non-Place-ID response caching in compliance with Google Maps Platform Terms.
 */
export class GooglePlacesGeoProvider implements GeoProvider {
  readonly name = "google";
  readonly cacheable = false;
  private readonly apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async searchPlaces(options: GeoSearchOptions): Promise<NormalizedPlace[]> {
    const body: Record<string, unknown> = {
      textQuery: options.countryCode
        ? `${options.query} ${options.countryCode}`
        : options.query,
      maxResultCount: Math.min(20, Math.max(1, options.limit || 12)),
    };

    if (options.latitude !== undefined && options.longitude !== undefined) {
      body.locationBias = {
        circle: {
          center: { latitude: options.latitude, longitude: options.longitude },
          radius: 50000,
        },
      };
    }

    const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": this.apiKey,
        "X-Goog-FieldMask":
          "places.id,places.displayName,places.formattedAddress,places.location,places.types,places.addressComponents",
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      throw new Error(`Google Places search returned ${res.status}`);
    }

    const json = (await res.json()) as {
      places?: Array<{
        id: string;
        displayName?: { text?: string };
        formattedAddress?: string;
        location?: { latitude: number; longitude: number };
        types?: string[];
        addressComponents?: Array<{ longText?: string; shortText?: string; types?: string[] }>;
      }>;
    };

    return (json.places || [])
      .filter((p) => isValidCoordinate(p.location?.latitude, p.location?.longitude))
      .map((p) => {
        const comps = p.addressComponents || [];
        const countryComp = comps.find((c) => c.types?.includes("country"));
        const regionComp = comps.find((c) => c.types?.includes("administrative_area_level_1"));
        const cityComp = comps.find((c) => c.types?.includes("locality"));
        const lat = p.location!.latitude;
        const lng = p.location!.longitude;

        return {
          placeId: `google:${p.id}`,
          provider: this.name,
          name: p.displayName?.text || p.formattedAddress || "Place",
          displayName: p.displayName?.text || p.formattedAddress || "Place",
          country: countryComp?.longText || "",
          countryCode: (countryComp?.shortText || "").toUpperCase(),
          region: regionComp?.longText || null,
          city: cityComp?.longText || null,
          formattedAddress: p.formattedAddress || "",
          latitude: lat,
          longitude: lng,
          category: "attraction",
          subcategory: p.types?.[0] || null,
          description: p.formattedAddress || null,
          imageUrl: null,
          mapUrl: buildOpenStreetMapUrl(lat, lng, 15),
        };
      });
  }

  async discoverPlaces(options: GeoDiscoverOptions): Promise<GeoDiscoverResult> {
    const query = [options.category === "all" ? "tourist attraction" : options.category, options.placeName, options.countryName]
      .filter(Boolean)
      .join(" in ");
    const items = await this.searchPlaces({
      query: query || "tourist attraction",
      latitude: options.latitude,
      longitude: options.longitude,
      limit: options.limit || 12,
    });
    return {
      items,
      hasMore: false,
      provider: this.name,
    };
  }
}
