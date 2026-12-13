import {
  calculateImageRelevanceScore,
  classifyImageMatchQuality,
  hasStrongDestinationEvidence,
  isValidPhotographicAsset,
  normalizeHttpsImageUrl,
} from "@/lib/images/relevance";
import {
  DestinationImageProvider,
  DestinationImageQuery,
  DestinationPhoto,
} from "@/lib/images/types";

interface PexelsSearchResponse {
  total_results?: number;
  page?: number;
  per_page?: number;
  photos?: Array<{
    id: number;
    width: number;
    height: number;
    url: string;
    photographer: string;
    photographer_url: string;
    photographer_id: number;
    avg_color: string;
    src: {
      original: string;
      large2x: string;
      large: string;
      medium: string;
      small: string;
      portrait: string;
      landscape: string;
      tiny: string;
    };
    alt?: string;
  }>;
}

export class PexelsProvider implements DestinationImageProvider {
  readonly name = "pexels" as const;
  private readonly apiKey: string | null;

  constructor(apiKey?: string | null) {
    this.apiKey = (apiKey || process.env.PEXELS_API_KEY || "").trim() || null;
  }

  get isConfigured(): boolean {
    return Boolean(this.apiKey && this.apiKey.length > 5);
  }

  async fetchImages(
    query: DestinationImageQuery,
    limit: number
  ): Promise<DestinationPhoto[]> {
    if (!this.isConfigured || !this.apiKey) {
      return [];
    }

    const searchQuery = [
      query.placeName,
      query.city && query.city !== query.placeName ? query.city : null,
      query.country,
    ]
      .filter(Boolean)
      .join(" ");

    if (!searchQuery) return [];

    const url = new URL("https://api.pexels.com/v1/search");
    url.searchParams.set("query", searchQuery);
    url.searchParams.set("per_page", String(Math.min(15, Math.max(5, limit))));
    url.searchParams.set("orientation", "landscape");

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3800);

    try {
      const res = await fetch(url.toString(), {
        headers: {
          Authorization: this.apiKey,
          Accept: "application/json",
          "User-Agent": "TripPlannerApp/2.0",
        },
        signal: controller.signal,
      });

      if (!res.ok) {
        if (res.status === 429) {
          throw new Error("Pexels API rate limited");
        }
        return [];
      }

      const json = (await res.json()) as PexelsSearchResponse;
      const photos: DestinationPhoto[] = [];

      for (const p of json.photos || []) {
        const thumb = normalizeHttpsImageUrl(p.src.large || p.src.medium || p.src.landscape);
        const full = normalizeHttpsImageUrl(p.src.large2x || p.src.original) || thumb;

        if (
          !thumb ||
          !full ||
          !isValidPhotographicAsset({
            title: p.alt || query.placeName,
            url: full,
            width: p.width,
            height: p.height,
          })
        ) {
          continue;
        }

        // Validate destination evidence in the photo's alt description
        const altText = (p.alt || "").trim();
        if (!altText || !hasStrongDestinationEvidence(query, [altText])) {
          continue;
        }

        const relevanceScore = calculateImageRelevanceScore(query, {
          title: altText,
          source: "pexels",
          width: p.width,
          height: p.height,
        });
        const pexelsQuality = classifyImageMatchQuality(
          relevanceScore,
          altText.toLowerCase().includes(query.placeName.toLowerCase())
        );

        photos.push({
          id: `pexels:${p.id}`,
          url: full,
          thumbnailUrl: thumb,
          title: query.placeName,
          caption: altText || `${query.placeName}`,
          source: "pexels",
          attribution: `${p.photographer} on Pexels`,
          license: "Pexels Free License",
          licenseUrl: "https://www.pexels.com/license/",
          sourceUrl: p.url,
          width: p.width,
          height: p.height,
          matchQuality: pexelsQuality,
          matchedEntity: query.placeName,
          relevanceScore,
          isVerifiedPhoto: pexelsQuality === "exact",
        });

        if (photos.length >= limit) break;
      }

      return photos;
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
    }
  }
}
