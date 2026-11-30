import { fetchImageApiJson } from "@/lib/images/httpClient";
import { generateSmartImageQueries } from "@/lib/images/queryGenerator";
import {
  calculateImageRelevanceScore,
  computeDistanceMeters,
  hasStrongDestinationEvidence,
  isValidPhotographicAsset,
  stripHtmlTags,
} from "@/lib/images/relevance";
import {
  DestinationImageProvider,
  DestinationImageQuery,
  DestinationPhoto,
} from "@/lib/images/types";

interface WikiGeneratorSearchResponse {
  query?: {
    pages?: Record<
      string,
      {
        pageid: number;
        title: string;
        index?: number;
        extract?: string;
        thumbnail?: { source?: string; width?: number; height?: number };
        original?: { source?: string; width?: number; height?: number };
        coordinates?: Array<{ lat: number; lon: number }>;
      }
    >;
  };
}

interface WikiImagesGalleryResponse {
  query?: {
    pages?: Record<
      string,
      {
        pageid?: number;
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
          };
        }>;
      }
    >;
  };
}

export class WikipediaImageProvider implements DestinationImageProvider {
  readonly name = "wikipedia" as const;

  private async searchWikipediaForPage(
    searchTerm: string,
    query: DestinationImageQuery
  ): Promise<any | null> {
    const url = new URL("https://en.wikipedia.org/w/api.php");
    url.searchParams.set("action", "query");
    url.searchParams.set("generator", "search");
    url.searchParams.set("gsrsearch", searchTerm);
    url.searchParams.set("gsrlimit", "5");
    url.searchParams.set("prop", "pageimages|coordinates|extracts");
    url.searchParams.set("piprop", "thumbnail|original");
    url.searchParams.set("pithumbsize", "900");
    url.searchParams.set("exintro", "1");
    url.searchParams.set("explaintext", "1");
    url.searchParams.set("exsentences", "2");
    url.searchParams.set("format", "json");

    const { data, rateLimited } = await fetchImageApiJson<WikiGeneratorSearchResponse>(
      url.toString()
    );
    if (rateLimited) {
      throw new Error("Wikipedia API rate limited");
    }

    const pages = Object.values(data?.query?.pages || {}).sort(
      (a, b) => (a.index ?? 99) - (b.index ?? 99)
    );

    return (
      pages.find((page) => {
        if (!hasStrongDestinationEvidence(query, [page.title])) return false;

        const artCoord = page.coordinates?.[0];
        if (
          artCoord &&
          typeof query.latitude === "number" &&
          typeof query.longitude === "number" &&
          Number.isFinite(query.latitude) &&
          Number.isFinite(query.longitude)
        ) {
          const dist = computeDistanceMeters(
            query.latitude,
            query.longitude,
            artCoord.lat,
            artCoord.lon
          );
          if (dist > 80_000) return false;
        }

        if (query.country && !artCoord) {
          const txt = `${page.title} ${page.extract || ""}`.toLowerCase();
          const hasCountry = txt.includes(query.country.toLowerCase());
          const hasRegion =
            Boolean(query.region) && txt.includes(query.region!.toLowerCase());
          const hasCity = Boolean(query.city) && txt.includes(query.city!.toLowerCase());
          if (!hasCountry && !hasRegion && !hasCity) return false;
        }

        return true;
      }) || null
    );
  }

  async fetchImages(
    query: DestinationImageQuery,
    limit: number
  ): Promise<DestinationPhoto[]> {
    const queryPlan = generateSmartImageQueries(query);
    let matchedPage: any = null;

    // Search query tiers sequentially (max 2 tiers: primary, and top alias/context)
    const tiersToTry = queryPlan.allTiers.slice(0, 2);
    for (const term of tiersToTry) {
      try {
        matchedPage = await this.searchWikipediaForPage(term, query);
        if (matchedPage) break;
      } catch {
        // Continue to next tier
      }
    }

    if (!matchedPage) return [];

    const photos: DestinationPhoto[] = [];

    if (
      matchedPage.thumbnail?.source &&
      isValidPhotographicAsset({
        title: matchedPage.title,
        url: matchedPage.thumbnail.source,
        width: matchedPage.thumbnail.width,
        height: matchedPage.thumbnail.height,
      })
    ) {
      const artCoord = matchedPage.coordinates?.[0];
      const distMeters =
        artCoord && typeof query.latitude === "number" && typeof query.longitude === "number"
          ? computeDistanceMeters(query.latitude, query.longitude, artCoord.lat, artCoord.lon)
          : null;

      const relevanceScore = calculateImageRelevanceScore(query, {
        title: matchedPage.title,
        description: matchedPage.extract,
        source: "wikipedia",
        width: matchedPage.thumbnail.width,
        height: matchedPage.thumbnail.height,
        coordDistanceMeters: distMeters,
      });

      photos.push({
        id: `wiki-lead:${matchedPage.pageid}`,
        url: matchedPage.original?.source || matchedPage.thumbnail.source,
        thumbnailUrl: matchedPage.thumbnail.source,
        title: matchedPage.title,
        caption: matchedPage.extract || matchedPage.title,
        source: "wikipedia",
        attribution: "Wikipedia / Wikimedia Commons",
        license: "CC / Open License (see source)",
        licenseUrl: null,
        sourceUrl: `https://en.wikipedia.org/?curid=${matchedPage.pageid}`,
        width: matchedPage.thumbnail.width,
        height: matchedPage.thumbnail.height,
        matchQuality: "exact",
        matchedEntity: matchedPage.title,
        relevanceScore,
        isVerifiedPhoto: true,
      });
    }

    // When requesting a gallery (limit > 1), fetch article gallery images
    if (limit > 1 && photos.length < limit) {
      const galleryUrl = new URL("https://en.wikipedia.org/w/api.php");
      galleryUrl.searchParams.set("action", "query");
      galleryUrl.searchParams.set("pageids", String(matchedPage.pageid));
      galleryUrl.searchParams.set("generator", "images");
      galleryUrl.searchParams.set("gimlimit", "18");
      galleryUrl.searchParams.set("prop", "imageinfo");
      galleryUrl.searchParams.set("iiprop", "url|extmetadata|size|mime");
      galleryUrl.searchParams.set("iiurlwidth", "850");
      galleryUrl.searchParams.set("format", "json");

      try {
        const galRes = await fetchImageApiJson<WikiImagesGalleryResponse>(
          galleryUrl.toString()
        );
        const imgPages = Object.values(galRes.data?.query?.pages || {});
        for (const ip of imgPages) {
          const info = ip.imageinfo?.[0];
          if (!info) continue;
          const thumb = info.thumburl || info.url;
          const full = info.url || info.thumburl;
          if (
            !thumb ||
            !full ||
            !isValidPhotographicAsset({
              title: ip.title,
              url: full,
              mime: info.mime,
              width: info.width,
              height: info.height,
            })
          ) {
            continue;
          }

          const artist =
            stripHtmlTags(info.extmetadata?.Artist?.value) ||
            "Wikimedia Commons contributor";
          const license =
            stripHtmlTags(info.extmetadata?.LicenseShortName?.value) ||
            "Open License";
          const desc =
            stripHtmlTags(info.extmetadata?.ImageDescription?.value) ||
            ip.title.replace(/^File:/i, "").replace(/\.[^.]+$/, "");

          photos.push({
            id: `wiki-img:${matchedPage.pageid}:${ip.title}`,
            url: full,
            thumbnailUrl: thumb,
            title: matchedPage.title,
            caption: desc.slice(0, 220),
            source: "wikipedia",
            attribution: artist,
            license,
            licenseUrl: info.extmetadata?.LicenseUrl?.value || null,
            sourceUrl:
              info.descriptionurl ||
              `https://en.wikipedia.org/?curid=${matchedPage.pageid}`,
            width: info.width,
            height: info.height,
            matchQuality: "exact",
            matchedEntity: matchedPage.title,
            relevanceScore: 75,
            isVerifiedPhoto: true,
          });
          if (photos.length >= limit) break;
        }
      } catch {
        // Gallery lookup non-fatal
      }
    }

    return photos.slice(0, limit);
  }
}
