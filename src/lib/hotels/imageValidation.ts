import { NormalizedHotel } from "@/lib/hotels/types";
import { isValidPhotographicAsset, normalizeHttpsImageUrl } from "@/lib/images/relevance";
import { DestinationPhoto } from "@/lib/images/types";

/**
 * Strict hotel-image association verifier.
 *
 * Prevents false positives such as "La Classic" (Karnataka, India) displaying a photo of
 * an unrelated event in Málaga, Spain merely because a stock/commons provider returned
 * `matchQuality: "exact"` on a partial name match.
 */

const HOTEL_NAME_STOP_WORDS = new Set([
  "the",
  "of",
  "in",
  "at",
  "and",
  "by",
  "de",
  "la",
  "le",
  "el",
  "los",
  "las",
  "hotel",
  "hotels",
  "resort",
  "resorts",
  "inn",
  "lodge",
  "motel",
  "hostel",
  "suites",
  "suite",
  "guest",
  "house",
  "guesthouse",
  "apartment",
  "apartments",
  "palace",
  "grand",
  "royal",
  "new",
  "stay",
  "stays",
]);

const UNRELATED_SUBJECT_REGEX =
  /\b(race|racing|rally|cycling|cyclist|bicycle|marathon|triathlon|concert|festival|parade|award|ceremony|gala|championship|tournament|football|soccer|basketball|tennis|cricket|golf\s+tournament|car\s+show|motor\s+show|vintage\s+car|classic\s+car|automotive|actor|actress|singer|musician|politician|portrait|selfie|wedding|protest|demonstration|conference|seminar|symposium|expo|trade\s+fair|band|orchestra|film\s+festival)\b/i;

const LODGING_CONTEXT_REGEX =
  /\b(hotel|resort|inn|lodge|hostel|motel|guest\s*house|guesthouse|suites?|ryokan|accommodation|hospitality|lobby|facade|exterior|building|courtyard|pool|rooms?|stay|palace\s+hotel)\b/i;

const KNOWN_CONFLICTING_COUNTRIES: Array<{ name: string; regex: RegExp }> = [
  { name: "spain", regex: /\b(spain|espana|españa|malaga|málaga|madrid|barcelona|sevilla|seville|valencia|andalusia|andalucía)\b/i },
  { name: "france", regex: /\b(france|paris|lyon|marseille|nice|bordeaux|toulouse)\b/i },
  { name: "india", regex: /\b(india|karnataka|bengaluru|bangalore|mumbai|delhi|goa|chennai|hyderabad|kolkata|kerala|maharashtra|tamil\s+nadu|attibele|hosur)\b/i },
  { name: "united states", regex: /\b(united\s+states|usa|california|new\s+york|texas|florida|chicago|las\s+vegas|miami|los\s+angeles)\b/i },
  { name: "united kingdom", regex: /\b(united\s+kingdom|england|scotland|wales|london|manchester|edinburgh|birmingham)\b/i },
  { name: "japan", regex: /\b(japan|tokyo|kyoto|osaka|hokkaido|yokohama|nagoya)\b/i },
  { name: "italy", regex: /\b(italy|italia|rome|roma|milan|milano|venice|venezia|florence|firenze|naples)\b/i },
  { name: "germany", regex: /\b(germany|deutschland|berlin|munich|münchen|frankfurt|hamburg)\b/i },
  { name: "australia", regex: /\b(australia|sydney|melbourne|brisbane|perth)\b/i },
  { name: "canada", regex: /\b(canada|toronto|vancouver|montreal|calgary)\b/i },
  { name: "united arab emirates", regex: /\b(united\s+arab\s+emirates|uae|dubai|abu\s+dhabi)\b/i },
  { name: "thailand", regex: /\b(thailand|bangkok|phuket|chiang\s+mai|pattaya)\b/i },
  { name: "indonesia", regex: /\b(indonesia|bali|jakarta|ubud|yogyakarta)\b/i },
  { name: "mexico", regex: /\b(mexico|méxico|cancun|cancún|guadalajara)\b/i },
  { name: "brazil", regex: /\b(brazil|brasil|rio\s+de\s+janeiro|sao\s+paulo|são\s+paulo)\b/i },
];

function normalizeAscii(raw?: string | null): string {
  if (!raw) return "";
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function tokenize(raw?: string | null): string[] {
  return normalizeAscii(raw)
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

function getDistinctiveHotelTokens(hotelName: string): string[] {
  return tokenize(hotelName).filter((t) => t.length >= 3 && !HOTEL_NAME_STOP_WORDS.has(t));
}

function detectMentionedCountries(text: string): string[] {
  const hits: string[] = [];
  for (const entry of KNOWN_CONFLICTING_COUNTRIES) {
    if (entry.regex.test(text)) {
      hits.push(entry.name);
    }
  }
  return hits;
}

export interface HotelImageVerificationResult {
  accepted: boolean;
  reason: string;
}

/**
 * Verifies whether an external photo returned by the image discovery pipeline
 * is genuinely associated with the specific hotel property (not an unrelated
 * event, person, city, or similarly named entity in another country).
 */
export function verifyHotelImageAssociation(
  hotel: Pick<NormalizedHotel, "name" | "category" | "address" | "wikipedia" | "wikidata">,
  photo: DestinationPhoto,
  searchContext: { placeName?: string; countryName?: string; countryCode?: string } = {}
): HotelImageVerificationResult {
  const safeThumbUrl = normalizeHttpsImageUrl(photo?.thumbnailUrl);
  if (!photo || !safeThumbUrl) {
    return { accepted: false, reason: "Invalid, insecure, or broken image URL" };
  }
  if (!isValidPhotographicAsset({ title: photo.caption || "", url: safeThumbUrl, width: photo.width, height: photo.height })) {
    return { accepted: false, reason: "Image is a disallowed map, logo, montage, or non-photographic asset" };
  }

  // Build candidate metadata text (exclude photo.title because providers overwrite photo.title with query.placeName!)
  const candidateMeta = [photo.caption, photo.sourceUrl, photo.url]
    .filter(Boolean)
    .join(" ");
  const normalizedMeta = normalizeAscii(candidateMeta);

  if (!normalizedMeta || normalizedMeta.length < 4) {
    return { accepted: false, reason: "Candidate image has no verifiable metadata" };
  }

  // 1. Reject unrelated events, races, portraits, festivals, etc.
  if (UNRELATED_SUBJECT_REGEX.test(normalizedMeta)) {
    return { accepted: false, reason: "Image metadata indicates an unrelated event, vehicle, or person" };
  }

  // 2. Determine expected geographic location for the hotel
  const expectedCountryRaw = normalizeAscii(hotel.address?.country || searchContext.countryName || "");
  const expectedGeoTokens = Array.from(
    new Set([
      ...tokenize(hotel.address?.city),
      ...tokenize(hotel.address?.suburb),
      ...tokenize(hotel.address?.state),
      ...tokenize(hotel.address?.country),
      ...tokenize(searchContext.placeName),
      ...tokenize(searchContext.countryName),
    ].filter((t) => t.length >= 3 && !HOTEL_NAME_STOP_WORDS.has(t)))
  );

  // 3. Reject conflicting country/foreign-city mentions (e.g., Málaga / Spain for a hotel in India)
  if (expectedCountryRaw) {
    const mentionedCountries = detectMentionedCountries(normalizedMeta);
    const conflicting = mentionedCountries.filter((c) => !expectedCountryRaw.includes(c) && !c.includes(expectedCountryRaw));
    if (conflicting.length > 0) {
      return {
        accepted: false,
        reason: `Image references conflicting location (${conflicting.join(", ")}) vs expected (${expectedCountryRaw})`,
      };
    }
  }

  // 4. Require authentic hotel name match in candidate metadata (never rely on overwritten photo.title)
  const fullHotelNorm = normalizeAscii(hotel.name);
  const distinctiveTokens = getDistinctiveHotelTokens(hotel.name);
  if (distinctiveTokens.length === 0) {
    return { accepted: false, reason: "Hotel name is too generic for safe external image matching" };
  }

  const hasExactFullName = fullHotelNorm.length >= 5 && normalizedMeta.includes(fullHotelNorm);
  const allDistinctiveMatched = distinctiveTokens.every((tok) => normalizedMeta.includes(tok));
  if (!hasExactFullName && !allDistinctiveMatched) {
    return { accepted: false, reason: "Candidate metadata does not contain the hotel name" };
  }

  // 5. If hotel has an explicit OSM wikipedia tag and candidate comes from that exact Wikipedia article, accept
  if (hotel.wikipedia && photo.source === "wikipedia") {
    const wikiSlug = normalizeAscii(hotel.wikipedia.replace(/^[a-z]{2}:/i, "").replace(/_/g, " "));
    if (wikiSlug.length >= 4 && normalizedMeta.includes(wikiSlug)) {
      return { accepted: true, reason: "Matched explicit OSM wikipedia tag" };
    }
  }

  // 6. Require geographic co-occurrence (hotel name alone is NEVER sufficient proof)
  const hasGeoEvidence =
    expectedGeoTokens.length > 0 &&
    expectedGeoTokens.some((geoTok) => normalizedMeta.includes(geoTok));
  if (!hasGeoEvidence) {
    return {
      accepted: false,
      reason: "Candidate metadata lacks geographic evidence tying the photo to this hotel's location",
    };
  }

  // 7. Require lodging/building context so similarly named streets, events, or landmarks in the same region are rejected
  if (!LODGING_CONTEXT_REGEX.test(normalizedMeta)) {
    return {
      accepted: false,
      reason: "Candidate metadata lacks hotel/accommodation context",
    };
  }

  // 8. Require strong relevance score when scored
  if (typeof photo.relevanceScore === "number" && photo.relevanceScore < 65) {
    return { accepted: false, reason: `Relevance score too low (${photo.relevanceScore})` };
  }

  return { accepted: true, reason: "Verified hotel name, location, and accommodation context" };
}
