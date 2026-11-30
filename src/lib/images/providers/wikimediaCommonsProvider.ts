import { fetchImageApiJson } from "@/lib/images/httpClient";
import { generateSmartImageQueries } from "@/lib/images/queryGenerator";
import {
  calculateImageRelevanceScore,
  hasStrongDestinationEvidence,
  isValidPhotographicAsset,
  stripHtmlTags,
} from "@/lib/images/relevance";
import {
  DestinationImageProvider,
  DestinationImageQuery,
  DestinationPhoto,
} from "@/lib/images/types";

interface CommonsSearchPage {
  pageid: number;
  title: string;
  imageinfo?: Array<{
    url?: string;
    thumburl?: string;
    width?: number;
    height?: number;
    mime?: string;
    descriptionurl?: string;
    extmetadata?: {
      Artist?: { value?: string };
      LicenseShortName?: { value?: string };
      LicenseUrl?: { value?: string };
      ImageDescription?: { value?: string };
      Categories?: { value?: string };
    };
  }>;
}

export class WikimediaCommonsProvider implements DestinationImageProvider {
  readonly name = "wikimedia-commons" as const;

  private async runCommonsGenerator(
    searchParams: Record<string, string>,
    query: DestinationImageQuery,
    limit: number,
    skipCountryTextGate = false
  ): Promise<DestinationPhoto[]> {
    const url = new URL("https://commons.wikimedia.org/w/api.php");
    url.searchParams.set("action", "query");
    url.searchParams.set("prop", "imageinfo");
    url.searchParams.set("iiprop", "url|extmetadata|size|mime");
    url.searchParams.set("iiurlwidth", "900");
    url.searchParams.set("format", "json");
    for (const [k, v] of Object.entries(searchParams)) {
      url.searchParams.set(k, v);
    }

    const { data: json, rateLimited } = await fetchImageApiJson<{
      query?: { pages?: Record<string, CommonsSearchPage> };
    }>(url.toString());
    if (rateLimited) {
      throw new Error("Wikimedia Commons API rate limited");
    }
    const pages = Object.values(json?.query?.pages || {});
    const photos: DestinationPhoto[] = [];

    for (const page of pages) {
      const info = page.imageinfo?.[0];
      if (!info) continue;
      const thumb = info.thumburl || info.url;
      const full = info.url || info.thumburl;
      if (
        !thumb ||
        !full ||
        !isValidPhotographicAsset({
          title: page.title,
          url: full,
          mime: info.mime,
          width: info.width,
          height: info.height,
        })
      ) {
        continue;
      }

      const rawDesc = stripHtmlTags(info.extmetadata?.ImageDescription?.value);
      const rawCats = stripHtmlTags(info.extmetadata?.Categories?.value);
      const cleanFileTitle = page.title.replace(/^File:/i, "").replace(/\.[^.]+$/, "");

      // Check for strong destination evidence in file title, description, or categories
      const hasEvidence = hasStrongDestinationEvidence(query, [
        cleanFileTitle,
        rawDesc,
        rawCats,
      ]);
      if (!hasEvidence) continue;

      // When country is specified on free-text search, reject mismatched country matches
      if (!skipCountryTextGate && query.country) {
        const metaLower = `${cleanFileTitle} ${rawDesc} ${rawCats}`.toLowerCase();
        const countryLower = query.country.toLowerCase();
        const regionLower = query.region?.toLowerCase() || "";
        const cityLower = query.city?.toLowerCase() || "";
        const matchesLocation =
          metaLower.includes(countryLower) ||
          (regionLower && metaLower.includes(regionLower)) ||
          (cityLower && metaLower.includes(cityLower)) ||
          cleanFileTitle.toLowerCase().includes(query.placeName.toLowerCase());

        if (!matchesLocation) {
          continue;
        }
      }

      const artist = stripHtmlTags(info.extmetadata?.Artist?.value) || "Wikimedia Commons contributor";
      const license = stripHtmlTags(info.extmetadata?.LicenseShortName?.value) || "Open License";

      const relevanceScore = calculateImageRelevanceScore(query, {
        title: cleanFileTitle,
        description: rawDesc,
        categories: rawCats,
        source: "wikimedia-commons",
        width: info.width,
        height: info.height,
      });

      photos.push({
        id: `commons:${page.pageid}`,
        url: full,
        thumbnailUrl: thumb,
        title: query.placeName,
        caption: rawDesc ? rawDesc.slice(0, 220) : cleanFileTitle.replace(/_/g, " "),
        source: "wikimedia-commons",
        attribution: artist,
        license,
        licenseUrl: info.extmetadata?.LicenseUrl?.value || null,
        sourceUrl: info.descriptionurl || `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title)}`,
        width: info.width,
        height: info.height,
        matchQuality: "exact",
        matchedEntity: query.placeName,
        relevanceScore,
        isVerifiedPhoto: true,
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

    const gsrLimit = String(Math.min(24, Math.max(8, limit * 3)));

    // Tier 1: Search exact primary name
    try {
      const primaryBatch = await this.runCommonsGenerator(
        {
          generator: "search",
          gsrsearch: queryPlan.primary,
          gsrnamespace: "6",
          gsrlimit: gsrLimit,
        },
        query,
        limit,
        false
      );
      addUnique(primaryBatch);
    } catch {
      // Continue to next query tier
    }

    // Tier 2: Search top alias / spelling variant (e.g. "Muthyalamaduvu") if more photos needed
    if (photos.length < limit && queryPlan.aliases.length > 0) {
      const topAlias = queryPlan.aliases[0];
      try {
        const aliasBatch = await this.runCommonsGenerator(
          {
            generator: "search",
            gsrsearch: topAlias,
            gsrnamespace: "6",
            gsrlimit: gsrLimit,
          },
          query,
          limit - photos.length,
          false
        );
        addUnique(aliasBatch);
      } catch {
        // Ignore and continue
      }
    }

    // Tier 3: Contextual search (Place + City) if still needed
    if (photos.length < limit && queryPlan.contextQueries.length > 0) {
      const topCtx = queryPlan.contextQueries[0];
      try {
        const ctxBatch = await this.runCommonsGenerator(
          {
            generator: "search",
            gsrsearch: topCtx,
            gsrnamespace: "6",
            gsrlimit: gsrLimit,
          },
          query,
          limit - photos.length,
          false
        );
        addUnique(ctxBatch);
      } catch {
        // Ignore and continue
      }
    }

    // Tier 4: Coordinate-scoped Commons geosearch within 2.5km, requiring place evidence
    if (
      photos.length < limit &&
      typeof query.latitude === "number" &&
      typeof query.longitude === "number" &&
      Number.isFinite(query.latitude) &&
      Number.isFinite(query.longitude)
    ) {
      try {
        const geoPhotos = await this.runCommonsGenerator(
          {
            generator: "geosearch",
            ggscoord: `${query.latitude}|${query.longitude}`,
            ggsradius: "2500",
            ggslimit: gsrLimit,
            ggsnamespace: "6",
          },
          query,
          limit - photos.length,
          true
        );
        addUnique(geoPhotos);
      } catch {
        // Geosearch unavailable or empty
      }
    }

    return photos.sort((a, b) => (b.relevanceScore || 0) - (a.relevanceScore || 0));
  }
}
