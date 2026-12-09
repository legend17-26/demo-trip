export type DiscoveryCategory =
  | "all"
  | "popular"
  | "attraction"
  | "historical"
  | "beach"
  | "nature"
  | "mountain"
  | "waterfall"
  | "religious"
  | "museum"
  | "adventure"
  | "wildlife"
  | "family"
  | "hidden_gem"
  | "food"
  | "lodging"
  | "shopping"
  | "entertainment";

export type PlaceKind =
  | "country"
  | "region"
  | "city"
  | "locality"
  | "attraction"
  | "historical"
  | "beach"
  | "nature"
  | "mountain"
  | "waterfall"
  | "religious"
  | "museum"
  | "adventure"
  | "wildlife"
  | "family"
  | "hidden_gem"
  | "food"
  | "lodging"
  | "shopping"
  | "entertainment"
  | "place";

export type PlaceTypeLabel =
  | "country"
  | "state"
  | "region"
  | "city"
  | "locality"
  | "attraction"
  | "place";

export type DiscoverySortMode = "popularity" | "distance";

export interface NormalizedPlace {
  placeId: string;
  provider: string;
  name: string;
  displayName: string;
  country: string;
  countryCode: string;
  region: string | null;
  city: string | null;
  formattedAddress: string;
  latitude: number;
  longitude: number;
  category: PlaceKind;
  placeType?: PlaceTypeLabel;
  subcategory: string | null;
  description: string | null;
  imageUrl: string | null;
  imageAttribution?: string | null;
  imageLicense?: string | null;
  imageSource?: string | null;
  imageSourceUrl?: string | null;
  distanceKm?: number | null;
  popularityScore?: number | null;
  population?: number | null;
  importance?: number | null;
  featureCode?: string | null;
  wikidataId?: string | null;
  isTouristAttraction?: boolean;
  mapUrl: string;
  wikipediaUrl?: string | null;
}

export interface GeoSearchOptions {
  query: string;
  countryCode?: string;
  worldwide?: boolean;
  latitude?: number;
  longitude?: number;
  limit?: number;
}

export interface GeoDiscoverOptions {
  latitude: number;
  longitude: number;
  placeName?: string;
  regionName?: string;
  countryName?: string;
  countryCode?: string;
  category: DiscoveryCategory;
  queryFilter?: string;
  sort?: DiscoverySortMode;
  radiusMeters?: number;
  offset?: number;
  limit?: number;
}

export interface GeoDiscoverResult {
  items: NormalizedPlace[];
  hasMore: boolean;
  totalEstimate?: number;
  provider: string;
}

export interface GeoReverseOptions {
  latitude: number;
  longitude: number;
  lang?: string;
}

/**
 * Normalized reverse-geocoding response.
 * Optional fields are strictly null when not supplied by the provider (never invented).
 * Note: geocodingConfidence reflects provider address match confidence (0..1),
 * which is distinct from browser device GPS accuracy (reported in metres on the client).
 */
export interface ReverseGeocodeResult {
  placeId: string | null;
  provider: string;
  formattedAddress: string;
  street: string | null;
  suburb: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  countryCode: string | null;
  postalCode: string | null;
  latitude: number;
  longitude: number;
  resultType: string | null;
  geocodingConfidence: number | null;
  mapUrl: string;
}

export interface GeoProvider {
  readonly name: string;
  readonly cacheable: boolean;
  searchPlaces(options: GeoSearchOptions): Promise<NormalizedPlace[]>;
  discoverPlaces(options: GeoDiscoverOptions): Promise<GeoDiscoverResult>;
  reverseGeocode?(options: GeoReverseOptions): Promise<ReverseGeocodeResult | null>;
}
