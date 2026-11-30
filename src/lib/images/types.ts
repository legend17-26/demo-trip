export type ImageMatchQuality = "exact" | "hierarchical" | "nearby" | "category_context";

export type ImageSourceName =
  | "wikipedia"
  | "wikimedia-commons"
  | "openverse"
  | "pexels"
  | "google-places";

export interface DestinationPhoto {
  id: string;
  url: string;
  thumbnailUrl: string;
  title: string;
  caption: string | null;
  source: ImageSourceName;
  attribution: string;
  license: string;
  licenseUrl: string | null;
  sourceUrl: string | null;
  width?: number;
  height?: number;
  matchQuality: ImageMatchQuality;
  matchedEntity: string;
  relevanceScore?: number;
  isVerifiedPhoto?: boolean;
}

export interface DestinationImageQuery {
  placeName: string;
  city?: string | null;
  district?: string | null;
  region?: string | null;
  country?: string | null;
  countryCode?: string | null;
  category?: string | null;
  subcategory?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  limit?: number;
}

export interface DestinationImageResult {
  query: DestinationImageQuery;
  primaryImage: DestinationPhoto | null;
  gallery: DestinationPhoto[];
  providersUsed: string[];
  cached: boolean;
}

export interface DestinationImageProvider {
  readonly name: ImageSourceName;
  readonly isConfigured?: boolean;
  fetchImages(
    query: DestinationImageQuery,
    limit: number
  ): Promise<DestinationPhoto[]>;
}
