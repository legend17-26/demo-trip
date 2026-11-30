import { DestinationImageQuery, DestinationPhoto } from "@/lib/images/types";

const DISALLOWED_FILENAME_REGEX =
  /(?:^|[\s_/:-])(flag|flags|coat[_ -]of[_ -]arms|locator|location[_ -]map|district[_ -]map|map[_ -]of|blank[_ -]map|outline[_ -]map|relief[_ -]map|administrative[_ -]map|emblem|seal[_ -]of|logo|icon|symbol|diagram|chart|graph|signature|autograph|coa\.|wappen|blason|escudo)/i;

const DISALLOWED_MIME_REGEX = /(svg|pdf|tiff|webp-lossless-diagram|ogg|webm|mp4)/i;

const STOP_WORDS = new Set([
  "the",
  "of",
  "in",
  "at",
  "and",
  "for",
  "to",
  "de",
  "la",
  "le",
  "city",
  "town",
  "village",
  "district",
  "state",
  "province",
  "region",
  "country",
  "india",
  "united",
  "states",
  "france",
  "japan",
]);

export function stripHtmlTags(raw?: string | null): string {
  if (!raw) return "";
  return raw
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeTextTokens(input?: string | null): string[] {
  if (!input) return [];
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

export function getPlaceIdentityTokens(query: DestinationImageQuery): string[] {
  const base = normalizeTextTokens(query.placeName);
  if (base.length > 0) return base;
  return normalizeTextTokens(query.city);
}

export function isValidPhotographicAsset(params: {
  title?: string;
  url?: string;
  mime?: string;
  width?: number;
  height?: number;
}): boolean {
  const { title = "", url = "", mime = "", width, height } = params;
  if (!url || !url.startsWith("http")) return false;
  if (DISALLOWED_MIME_REGEX.test(mime)) return false;
  if (/\.(svg|pdf|tif|tiff)(?:$|\?)/i.test(url)) return false;
  if (DISALLOWED_FILENAME_REGEX.test(title) || DISALLOWED_FILENAME_REGEX.test(url)) {
    return false;
  }
  if (typeof width === "number" && width > 0 && width < 220) return false;
  if (typeof height === "number" && height > 0 && height < 140) return false;
  return true;
}

/**
 * Checks whether candidate metadata text contains authentic evidence of the destination.
 * Matches multi-word tokens, known aliases, exonyms, and city/regional context.
 */
export function hasStrongDestinationEvidence(
  query: DestinationImageQuery,
  candidateTextParts: Array<string | null | undefined>
): boolean {
  const placeTokens = getPlaceIdentityTokens(query);
  if (placeTokens.length === 0) return false;

  const haystack = candidateTextParts
    .filter(Boolean)
    .join(" ")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  // 1. Direct compound check (e.g. "muthyalamaduvu" in haystack when placeName is "Muthyala Maduvu")
  const collapsedPlace = query.placeName.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (collapsedPlace.length >= 5 && haystack.replace(/[^a-z0-9]/g, "").includes(collapsedPlace)) {
    return true;
  }

  let matched = 0;
  for (const tok of placeTokens) {
    const tokenHit =
      tok.length <= 3
        ? new RegExp(`(?:^|[^a-z0-9])${tok}(?:$|[^a-z0-9])`).test(haystack)
        : haystack.includes(tok);
    if (tokenHit) {
      matched++;
    }
  }

  if (matched === placeTokens.length) return true;

  // Support localized exonym / distinct token matching
  const genericWords = new Set([
    "dr",
    "shri",
    "sri",
    "tower",
    "temple",
    "shrine",
    "beach",
    "park",
    "garden",
    "museum",
    "fort",
    "palace",
    "bridge",
    "lake",
    "mountain",
    "falls",
    "waterfall",
  ]);

  const distinctiveMatched = placeTokens.some(
    (tok) => tok.length >= 4 && !genericWords.has(tok) && haystack.includes(tok)
  );

  const contextTokens = [
    ...normalizeTextTokens(query.city),
    ...normalizeTextTokens(query.district),
    ...normalizeTextTokens(query.region),
    ...normalizeTextTokens(query.country),
  ];
  const hasContext = contextTokens.some((ct) => haystack.includes(ct));

  if (distinctiveMatched && hasContext) {
    return true;
  }

  if (placeTokens.length >= 3) {
    return matched / placeTokens.length >= 0.6;
  }

  return false;
}

/**
 * Calculates a relevance score (0 - 100) for a candidate photograph.
 */
export function calculateImageRelevanceScore(
  query: DestinationImageQuery,
  params: {
    title: string;
    description?: string | null;
    categories?: string | null;
    source: string;
    width?: number;
    height?: number;
    coordDistanceMeters?: number | null;
  }
): number {
  let score = 20; // Base score for reaching validation

  const textBlock = `${params.title} ${params.description || ""} ${params.categories || ""}`.toLowerCase();
  const placeTokens = getPlaceIdentityTokens(query);

  // Exact place name match
  const lowerPlace = query.placeName.toLowerCase();
  if (textBlock.includes(lowerPlace)) {
    score += 40;
  } else {
    let matchedTokens = 0;
    for (const tok of placeTokens) {
      if (textBlock.includes(tok)) matchedTokens++;
    }
    score += Math.round((matchedTokens / Math.max(1, placeTokens.length)) * 30);
  }

  // City match
  if (query.city && textBlock.includes(query.city.toLowerCase())) {
    score += 15;
  }

  // Region / Country match
  if (query.country && textBlock.includes(query.country.toLowerCase())) {
    score += 10;
  }

  // Category keyword match
  if (query.category && query.category !== "all" && textBlock.includes(query.category.replace(/_/g, " "))) {
    score += 5;
  }

  // Coordinate distance scoring (if available)
  if (typeof params.coordDistanceMeters === "number") {
    if (params.coordDistanceMeters < 5000) {
      score += 10;
    } else if (params.coordDistanceMeters < 25000) {
      score += 5;
    } else if (params.coordDistanceMeters > 80000) {
      score -= 30;
    }
  }

  // High resolution bonus
  if (params.width && params.height) {
    if (params.width >= 800 && params.height >= 500) {
      score += 5;
    }
    // Good aspect ratio check (landscape 1.2 to 2.0 preferred for travel cards)
    const ratio = params.width / params.height;
    if (ratio >= 1.2 && ratio <= 1.9) {
      score += 5;
    }
  }

  return Math.min(100, Math.max(0, score));
}

export function computeDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function deduplicatePhotos(
  photos: DestinationPhoto[],
  limit: number
): DestinationPhoto[] {
  const seenUrls = new Set<string>();
  const seenFileKeys = new Set<string>();
  const out: DestinationPhoto[] = [];

  for (const p of photos) {
    if (!p.thumbnailUrl && !p.url) continue;
    const urlKey = (p.thumbnailUrl || p.url).split("?")[0].toLowerCase();
    if (seenUrls.has(urlKey)) continue;

    const fileMatch = urlKey.match(/\/([^/?#]+\.(?:jpg|jpeg|png|webp))/i);
    const fileName = fileMatch ? fileMatch[1].toLowerCase() : urlKey;
    if (seenFileKeys.has(fileName)) continue;

    seenUrls.add(urlKey);
    seenFileKeys.add(fileName);
    out.push(p);

    if (out.length >= limit) break;
  }

  return out;
}
