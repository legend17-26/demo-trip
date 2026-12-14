export type AccommodationCategory =
  | "hotel"
  | "hostel"
  | "motel"
  | "guest_house"
  | "apartment";

export type AccommodationCategoryFilter = "all" | AccommodationCategory;

export type OsmElementType = "node" | "way" | "relation";

export interface HotelAddress {
  houseNumber: string | null;
  street: string | null;
  suburb: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  country: string | null;
  formatted: string | null;
}

export interface OsmAttribution {
  text: string;
  url: string;
}

/**
 * Normalized OpenStreetMap accommodation record.
 * Every optional field is strictly nullable — missing OSM tags are never fabricated.
 */
export interface NormalizedHotel {
  id: string;
  osmType: OsmElementType;
  osmId: number;
  osmUrl: string;
  name: string;
  category: AccommodationCategory;
  categoryLabel: string;
  latitude: number;
  longitude: number;
  distanceKm: number | null;
  address: HotelAddress;
  phone: string | null;
  email: string | null;
  website: string | null;
  directBookingUrl: string | null;
  operator: string | null;
  brand: string | null;
  stars: string | null;
  rooms: number | null;
  wheelchair: string | null;
  internetAccess: string | null;
  checkIn: string | null;
  checkOut: string | null;
  wikidata: string | null;
  wikipedia: string | null;
  imageUrl: string | null;
  imageAttribution: string | null;
  imageLicense: string | null;
  imageSource: string | null;
  imageSourceUrl: string | null;
  imageFromOsmTag: boolean;
  imageIsRepresentative?: boolean;
  imageRepresentativeLabel?: string | null;
  matchedByName?: boolean;
  source: "openstreetmap-overpass";
  attribution: OsmAttribution;
}

export type HotelSearchMode = "destination" | "hotel_name";

export interface HotelDiscoveryOptions {
  latitude: number;
  longitude: number;
  placeName?: string;
  countryName?: string;
  countryCode?: string;
  searchQuery?: string;
  searchMode?: HotelSearchMode;
  radiusKm?: number;
  category?: AccommodationCategoryFilter;
  limit?: number;
  enrichImages?: boolean;
}

export interface HotelDiscoveryResult {
  center: {
    latitude: number;
    longitude: number;
    placeName: string;
    country: string;
    countryCode: string;
  };
  searchMode: HotelSearchMode;
  searchQuery: string | null;
  exactNameMatchFound: boolean;
  radiusKm: number;
  category: AccommodationCategoryFilter;
  total: number;
  hotels: NormalizedHotel[];
  provider: "openstreetmap-overpass";
  cached: boolean;
  attribution: OsmAttribution;
}

export const OSM_HOTEL_ATTRIBUTION: OsmAttribution = {
  text: "Hotel location data © OpenStreetMap contributors",
  url: "https://www.openstreetmap.org/copyright",
};
