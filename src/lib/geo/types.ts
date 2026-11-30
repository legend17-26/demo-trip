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
  | "lodging";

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
  subcategory: string | null;
  description: string | null;
  imageUrl: string | null;
  imageAttribution?: string | null;
  imageLicense?: string | null;
  imageSource?: string | null;
  imageSourceUrl?: string | null;
  distanceKm?: number | null;
  popularityScore?: number | null;
  wikidataId?: string | null;
  isTouristAttraction?: boolean;
  mapUrl: string;
  wikipediaUrl?: string | null;
}

export interface GeoSearchOptions {
  query: string;
  countryCode?: string;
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

export interface GeoProvider {
  readonly name: string;
  readonly cacheable: boolean;
  searchPlaces(options: GeoSearchOptions): Promise<NormalizedPlace[]>;
  discoverPlaces(options: GeoDiscoverOptions): Promise<GeoDiscoverResult>;
}
