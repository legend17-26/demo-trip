import { fetchImageApiJson } from "@/lib/images/httpClient";
import { generateSmartImageQueries } from "@/lib/images/queryGenerator";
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

interface OpenverseResultItem {
  id: string;
  title?: string;
  url?: string;
  thumbnail?: string;
  foreign_landing_url?: string;
  creator?: string;
  license?: string;
  license_version?: string;
  license_url?: string;
  width?: number;
  height?: number;
  tags?: Array<{ name?: string }>;
}

export class OpenverseProvider implements DestinationImageProvider {
  readonly name = "openverse" as const;

  private async searchOpenverse(phrase: string, query: DestinationImageQuery, limit: number): Promise<DestinationPhoto[]> {
    const url = new URL("https://api.openverse.org/v1/images/");
    url.searchParams.set("q", phrase);
    url.searchParams.set("page_size", String(Math.min(20, Math.max(6, limit * 2))));
    url.searchParams.set("mature", "false");

    const { data: json, rateLimited } = await fetchImageApiJson<{
      results?: OpenverseResultItem[];
    }>(url.toString());
    if (rateLimited) {
      throw new Error("Openverse API rate limited");
    }
    const photos: DestinationPhoto[] = [];

    for (const item of json?.results || []) {
      // Use direct source HTTPS URL (Openverse /thumb/ proxy returns 403 HTML to browsers)
      const directUrl = normalizeHttpsImageUrl(item.url);
      const fallbackThumb = normalizeHttpsImageUrl(item.thumbnail);
      const thumb = directUrl || fallbackThumb;
      const full = directUrl || thumb;
      if (
        !thumb ||
        !full ||
        !isValidPhotographicAsset({
          title: item.title,
          url: thumb,
          width: item.width,
          height: item.height,
        })
      ) {
        continue;
      }

      const tagNames = (item.tags || []).map((t) => t.name || "");
      const hasEvidence = hasStrongDestinationEvidence(query, [
        item.title,
        ...tagNames,
      ]);
      if (!hasEvidence) continue;

      if (query.country) {
        const metaLower = `${item.title || ""} ${tagNames.join(" ")}`.toLowerCase();
        const matchesCountryOrCity =
          metaLower.includes(query.country.toLowerCase()) ||
          (query.city && metaLower.includes(query.city.toLowerCase())) ||
          metaLower.includes(query.placeName.toLowerCase());
        if (!matchesCountryOrCity) continue;
      }

      const licenseLabel = item.license
        ? `${item.license.toUpperCase()}${item.license_version ? " " + item.license_version : ""}`
        : "Open License";

      const relevanceScore = calculateImageRelevanceScore(query, {
        title: item.title || query.placeName,
        categories: tagNames.join(" "),
        source: "openverse",
        width: item.width,
        height: item.height,
      });

      const directNameInTitle = (item.title || "").toLowerCase().includes(query.placeName.toLowerCase());
      const matchQuality = classifyImageMatchQuality(relevanceScore, directNameInTitle);

      photos.push({
        id: `openverse:${item.id}`,
        url: full,
        thumbnailUrl: thumb,
        title: query.placeName,
        caption: item.title || query.placeName,
        source: "openverse",
        attribution: item.creator || "Openverse Contributor",
        license: licenseLabel,
        licenseUrl: item.license_url || null,
        sourceUrl: item.foreign_landing_url || item.url || null,
        width: item.width,
        height: item.height,
        matchQuality,
        matchedEntity: query.placeName,
        relevanceScore,
        isVerifiedPhoto: matchQuality === "exact",
      });

      if (photos.length >= limit) break;
    }

    return photos;
  }

  async fetchImages(
    query: DestinationImageQuery,
    limit: number
  ): Promise<DestinationPhoto[]> {
    const queryPlan = generateSmartImageQueries(query);
    const photos: DestinationPhoto[] = [];
    const seenIds = new Set<string>();

    const addUnique = (batch: DestinationPhoto[]) => {
      for (const p of batch) {
        if (seenIds.has(p.id)) continue;
        seenIds.add(p.id);
        photos.push(p);
        if (photos.length >= limit) break;
      }
    };

    // Try primary query first
    try {
      const primaryResults = await this.searchOpenverse(queryPlan.primary, query, limit);
      addUnique(primaryResults);
    } catch {
      // Ignore
    }

    // Try at most 1 contextual query if primary returned nothing
    if (photos.length === 0 && queryPlan.contextQueries.length > 0) {
      const phrase = queryPlan.contextQueries[0];
      try {
        const results = await this.searchOpenverse(phrase, query, limit);
        addUnique(results);
      } catch {
        // Ignore
      }
    }

    return photos;
  }
}
