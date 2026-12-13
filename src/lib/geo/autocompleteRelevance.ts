import { calculateDistanceKm, isValidCoordinate } from "@/lib/geo/coordinates";
import { findCountryByNameOrAlias, getCountryByCode } from "@/lib/geo/countryDirectory";
import { NormalizedPlace, PlaceTypeLabel } from "@/lib/geo/types";

export const DEFAULT_PREFERRED_COUNTRY_CODE = "IN";

export interface ParsedAutocompleteQuery {
  rawQuery: string;
  placeQuery: string;
  qualifierTokens: string[];
  explicitCountryCode: string | null;
  explicitCountryName: string | null;
  preferredCountryCode: string | null;
  worldwide: boolean;
  scope: "country" | "worldwide" | "default_in";
}

export interface AutocompleteRankingOptions {
  countryCode?: string;
  worldwide?: boolean;
  defaultCountryCode?: string;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function normalizeGeoText(raw?: string | null): string {
  return (raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isValidAutocompleteCoordinate(lat: unknown, lng: unknown): boolean {
  if (!isValidCoordinate(lat, lng)) return false;
  const latNum = Number(lat);
  const lngNum = Number(lng);
  return !(latNum === 0 && lngNum === 0);
}

/**
 * Parses an autocomplete query to detect explicit country qualifiers (e.g.
 * "Goa, Philippines", "Paris, France", "London, United Kingdom", "Tokyo, Japan",
 * "Mumbai, India") vs. default India-preferred or worldwide mode.
 */
export function parseAutocompleteQuery(
  rawQuery: string,
  options: AutocompleteRankingOptions = {}
): ParsedAutocompleteQuery {
  const cleanedRaw = (rawQuery || "").trim();
  const worldwide = Boolean(options.worldwide);
  const defaultCountry = (options.defaultCountryCode || DEFAULT_PREFERRED_COUNTRY_CODE).toUpperCase();

  let explicitCountryCode: string | null = null;
  let explicitCountryName: string | null = null;
  let placeQuery = cleanedRaw;
  let qualifierTokens: string[] = [];

  if (options.countryCode) {
    const resolved = getCountryByCode(options.countryCode);
    explicitCountryCode = (resolved?.isoCode || options.countryCode).toUpperCase();
    explicitCountryName = resolved?.name || explicitCountryCode;
  }

  const segments = cleanedRaw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (segments.length >= 2) {
    const lastSeg = segments[segments.length - 1];
    const matchedCountry = findCountryByNameOrAlias(lastSeg);
    if (matchedCountry) {
      explicitCountryCode = matchedCountry.isoCode;
      explicitCountryName = matchedCountry.name;
      placeQuery = segments[0];
      qualifierTokens = segments.slice(1, -1).map(normalizeGeoText).filter(Boolean);
    } else {
      placeQuery = segments[0];
      qualifierTokens = segments.slice(1).map(normalizeGeoText).filter(Boolean);
    }
  } else if (segments.length === 1) {
    // Check trailing country name in space-separated queries like "Goa Philippines" or "Paris France"
    const words = segments[0].split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
      for (let tailLen = Math.min(3, words.length - 1); tailLen >= 1; tailLen--) {
        const tailPhrase = words.slice(words.length - tailLen).join(" ");
        // Avoid matching short 2-letter words like "in" as India in space-separated text
        if (tailLen === 1 && tailPhrase.length <= 2) continue;
        const matched = findCountryByNameOrAlias(tailPhrase);
        if (matched) {
          explicitCountryCode = matched.isoCode;
          explicitCountryName = matched.name;
          placeQuery = words.slice(0, words.length - tailLen).join(" ").trim();
          break;
        }
      }
    }
  }

  let preferredCountryCode: string | null = null;
  let scope: "country" | "worldwide" | "default_in" = "default_in";

  if (explicitCountryCode) {
    preferredCountryCode = explicitCountryCode;
    scope = "country";
  } else if (worldwide) {
    preferredCountryCode = null;
    scope = "worldwide";
  } else {
    preferredCountryCode = defaultCountry;
    scope = "default_in";
  }

  return {
    rawQuery: cleanedRaw,
    placeQuery: placeQuery || cleanedRaw,
    qualifierTokens,
    explicitCountryCode,
    explicitCountryName,
    preferredCountryCode,
    worldwide,
    scope,
  };
}

/**
 * Classifies a normalized place into a clean, consistent autocomplete placeType.
 */
export function normalizePlaceType(place: NormalizedPlace): PlaceTypeLabel {
  if (place.placeType) return place.placeType;

  const fc = (place.featureCode || "").toUpperCase();
  const sub = (place.subcategory || "").toLowerCase();

  if (place.category === "country" || fc.startsWith("PCL") || sub === "country") {
    return "country";
  }
  if (
    fc === "ADM1" ||
    sub === "state" ||
    sub === "province" ||
    sub === "place:state"
  ) {
    return "state";
  }
  if (
    fc === "ADM2" ||
    fc === "ADM3" ||
    place.category === "region" ||
    sub === "county" ||
    sub === "region" ||
    sub === "district" ||
    sub === "boundary:administrative"
  ) {
    return "region";
  }
  if (
    place.category === "city" ||
    fc === "PPLC" ||
    fc === "PPLA" ||
    fc === "PPLA2" ||
    fc === "PPLA3" ||
    fc === "PPL" ||
    sub === "city" ||
    sub === "town"
  ) {
    if (
      fc === "PPL" &&
      typeof place.population === "number" &&
      place.population > 0 &&
      place.population < 15000
    ) {
      return "locality";
    }
    return "city";
  }
  if (place.category === "locality" || sub.includes("village") || sub.includes("suburb") || sub.includes("hamlet")) {
    return "locality";
  }
  if (
    ["attraction", "historical", "beach", "nature", "mountain", "waterfall", "religious", "museum", "wildlife", "family"].includes(
      place.category
    )
  ) {
    return "attraction";
  }
  return "place";
}

const EXPLICIT_POI_OR_ADDRESS_REGEX =
  /\b(\d{1,5}|road|rd|street|st|avenue|ave|lane|ln|highway|hwy|marg|boulevard|blvd|cross|sector|phase|palace|temple|shrine|church|mosque|beach|fort|castle|museum|gallery|park|garden|falls|waterfall|zoo|aquarium|lake|hill|hills|peak|mountain|airport|station|hotel|resort|hostel|inn|lodge|mall|market|cafe|restaurant|hospital|university|college)\b/i;

const NON_DESTINATION_SUBCATEGORY_REGEX =
  /^(amenity|shop|highway|office|craft|healthcare|building|railway|aeroway|public_transport|finance|landuse|man_made|barrier|emergency|power):|^(street|postcode|building|amenity|house|other)$/i;

export function isExplicitPoiOrAddressQuery(rawQuery: string): boolean {
  const q = (rawQuery || "").trim();
  if (!q) return false;
  return EXPLICIT_POI_OR_ADDRESS_REGEX.test(q);
}

export function isNonDestinationInfrastructure(place: NormalizedPlace): boolean {
  const fc = (place.featureCode || "").toUpperCase();
  if (fc && NON_DESTINATION_FEATURE_CODES.has(fc)) return true;

  const sub = (place.subcategory || "").toLowerCase().trim();
  if (sub && NON_DESTINATION_SUBCATEGORY_REGEX.test(sub)) {
    // Allow boundary/place administrative entries even if subcategory is generic
    const pType = normalizePlaceType(place);
    if (pType === "country" || pType === "state" || pType === "region" || pType === "city") {
      return false;
    }
    return true;
  }

  return false;
}

function getPlaceRichnessScore(place: NormalizedPlace): number {
  let score = 0;
  const pType = normalizePlaceType(place);
  if (pType === "country") score += 45;
  else if (pType === "state") score += 42;
  else if (pType === "city") score += 35;
  else if (pType === "region") score += 28;
  else if (pType === "attraction") score += 22;

  if (place.provider === "geoapify") score += 25;
  // Prefer live geocoded city-center coordinates over coarse ISO directory fallback entries
  if (place.placeId?.startsWith("iso:")) score -= 18;
  if (place.placeId?.startsWith("openmeteo:")) score += 14;
  if (place.placeId?.startsWith("photon:") && place.subcategory === "place:city") score += 16;
  if (place.country) score += 10;
  if (place.countryCode) score += 8;
  if (place.region) score += 8;
  if (place.city) score += 6;
  if (typeof place.population === "number" && place.population > 0) {
    score += Math.min(40, Math.log10(place.population + 1) * 6);
  }
  if (typeof place.importance === "number" && place.importance > 0) {
    score += place.importance * 25;
  }
  return score;
}

/**
 * Removes duplicate locations across providers (e.g., Geoapify + Open-Meteo + Photon + ISO directory)
 * using normalized name + administrative hierarchy + coordinate proximity.
 */
export function deduplicateAutocompletePlaces(places: NormalizedPlace[]): NormalizedPlace[] {
  const unique: NormalizedPlace[] = [];

  for (const candidate of places) {
    if (!candidate || !candidate.name?.trim()) continue;
    if (!isValidAutocompleteCoordinate(candidate.latitude, candidate.longitude)) continue;

    const candName = normalizeGeoText(candidate.name);
    const candCountry = (candidate.countryCode || normalizeGeoText(candidate.country)).toUpperCase();
    const candRegion = normalizeGeoText(candidate.region);
    const candType = normalizePlaceType(candidate);

    const existingIdx = unique.findIndex((existing) => {
      if (existing.placeId && candidate.placeId && existing.placeId === candidate.placeId) {
        return true;
      }

      const exName = normalizeGeoText(existing.name);
      const exCountry = (existing.countryCode || normalizeGeoText(existing.country)).toUpperCase();
      if (exName !== candName || exCountry !== candCountry) return false;

      const exRegion = normalizeGeoText(existing.region);
      const exType = normalizePlaceType(existing);

      // Exact same name + country + state/region (or state matched against same state)
      if (exRegion && candRegion && exRegion === candRegion && exType === candType) {
        return true;
      }
      if ((exType === "state" || candType === "state") && exType === candType) {
        return true;
      }
      // Collapse city vs local_authority / region duplicate with identical name in same state
      if (
        exRegion &&
        candRegion &&
        exRegion === candRegion &&
        (exType === "city" || exType === "region" || exType === "place") &&
        (candType === "city" || candType === "region" || candType === "place")
      ) {
        const distSameState = calculateDistanceKm(
          existing.latitude,
          existing.longitude,
          candidate.latitude,
          candidate.longitude
        );
        if (distSameState <= 40) return true;
      }

      // Close geographic coordinates for identical name in same country (within 35 km)
      const distKm = calculateDistanceKm(
        existing.latitude,
        existing.longitude,
        candidate.latitude,
        candidate.longitude
      );
      return distKm <= 35;
    });

    if (existingIdx === -1) {
      unique.push({ ...candidate, placeType: candType });
    } else if (getPlaceRichnessScore(candidate) > getPlaceRichnessScore(unique[existingIdx])) {
      unique[existingIdx] = { ...candidate, placeType: candType };
    }
  }

  return unique;
}

const NON_DESTINATION_FEATURE_CODES = new Set([
  "AIRP",
  "AIRH",
  "AIRF",
  "AIRB",
  "HLL",
  "HLLS",
  "MT",
  "RSTN",
  "BUSSTP",
  "PRK",
  "AMUS",
  "HTL",
  "SCH",
  "HSP",
  "PPLQ",
  "PPLX",
]);

function isConsistentAdministrativePlace(place: NormalizedPlace): boolean {
  if (!place || !place.name || !place.name.trim()) return false;
  if (!isValidAutocompleteCoordinate(place.latitude, place.longitude)) return false;

  const pType = normalizePlaceType(place);
  // Reject non-country results missing country information completely
  if (pType !== "country" && !place.country?.trim() && !place.countryCode?.trim()) {
    return false;
  }
  // Reject raw ISO codes leaked as country name (e.g., Open-Meteo "NC" with no country name)
  if (place.country && /^[A-Z]{2}$/.test(place.country.trim()) && !getCountryByCode(place.country.trim())) {
    return false;
  }
  return true;
}

function getAdministrativeHierarchyScore(place: NormalizedPlace, isExactNameMatch: boolean): number {
  const pType = normalizePlaceType(place);
  const fc = (place.featureCode || "").toUpperCase();
  let score = 0;

  // Feature-code and administrative hierarchy priority
  if (pType === "country" && isExactNameMatch) {
    score += 250;
  } else if (pType === "state") {
    score += 240;
  } else if (fc === "PPLC") {
    // National capital (Paris, London, Tokyo, New Delhi, etc.)
    score += 245;
  } else if (fc === "PPLA") {
    // First-order administrative capital (Mumbai, Bengaluru, Panaji, etc.)
    score += 185;
  } else if (fc === "PPLA2" || fc === "PPLA3") {
    score += 125;
  } else if (pType === "city") {
    score += 90;
  } else if (pType === "region") {
    score += 110;
  } else if (pType === "attraction") {
    score += 45;
  } else if (pType === "locality") {
    score -= 40;
  }

  // Real geographic prominence via population (logarithmic scale — no hardcoded city lists!)
  if (typeof place.population === "number" && Number.isFinite(place.population) && place.population > 0) {
    score += Math.log10(place.population + 1) * 52;
    if (place.population < 5000 && pType !== "state" && pType !== "country") {
      score -= 90;
    }
  } else if (fc === "PPL" || pType === "locality") {
    // Unknown/zero-population minor settlement (e.g., Goa village in Rajasthan or Goa, Botswana)
    score -= 110;
  }

  // Geoapify / Nominatim importance score when available (0..1)
  if (typeof place.importance === "number" && Number.isFinite(place.importance) && place.importance > 0) {
    score += Math.min(1, place.importance) * 230;
  }

  // Penalize non-destination infrastructure (e.g., Tokyo Heliport, Tokyo Hill)
  if (fc && NON_DESTINATION_FEATURE_CODES.has(fc)) {
    score -= 220;
  }

  return score;
}

/**
 * Ranks and filters autocomplete destinations using:
 * 1. Explicit country parsing & enforcement ("Goa, Philippines", "Paris, France")
 * 2. Default India preference when no country is specified (unless worldwide=true)
 * 3. Exact & prefix normalized name matching
 * 4. Administrative hierarchy (Country / State / Capital / City / Locality) & real population/importance prominence
 * 5. Deduplication and strict coordinate/metadata validation
 */
export function rankAutocompletePlaces(
  places: NormalizedPlace[],
  query: string,
  options: AutocompleteRankingOptions = {}
): NormalizedPlace[] {
  const parsed = parseAutocompleteQuery(query, options);
  const qNorm = normalizeGeoText(parsed.placeQuery);
  const rawNorm = normalizeGeoText(parsed.rawQuery);
  if (!qNorm || places.length === 0) return [];

  const wantsPoiOrAddress = isExplicitPoiOrAddressQuery(parsed.rawQuery);

  const validAndUnique = deduplicateAutocompletePlaces(
    places.filter((p) => {
      if (!isConsistentAdministrativePlace(p)) return false;
      if (!wantsPoiOrAddress && isNonDestinationInfrastructure(p)) return false;
      return true;
    })
  );
  if (validAndUnique.length === 0) return [];

  const scored = validAndUnique.map((place) => {
    const nameNorm = normalizeGeoText(place.name);
    const regionNorm = normalizeGeoText(place.region);
    const countryNorm = normalizeGeoText(place.country);
    const cityNorm = normalizeGeoText(place.city);
    const addressNorm = normalizeGeoText(place.formattedAddress);
    const placeCc = (place.countryCode || "").toUpperCase();
    const pType = normalizePlaceType(place);

    let score = 0;
    let isExactName = false;
    let isDirectNameMatch = false;
    let isCityInsideSearchedState = false;

    // 1. Primary text match against normalized place query
    if (nameNorm === qNorm) {
      score += 1000;
      isExactName = true;
      isDirectNameMatch = true;
      // Slight tie-breaker for exact accent/diacritic match (e.g. "Goa" over "Goá")
      if (place.name.trim().toLowerCase() === parsed.placeQuery.trim().toLowerCase()) {
        score += 25;
      }
    } else if (pType === "state" && regionNorm === qNorm) {
      score += 960;
      isExactName = true;
      isDirectNameMatch = true;
    } else if (nameNorm.startsWith(qNorm)) {
      const extraChars = nameNorm.length - qNorm.length;
      const nextChar = nameNorm.charAt(qNorm.length);
      const isWholeWordPrefix = nextChar === " " || nextChar === "";
      // Whole-word prefix (e.g. "Mysuru District") scores much higher than unrelated longer words
      score += (isWholeWordPrefix ? 680 : 540) - Math.min(200, extraChars * 8);
      isDirectNameMatch = true;
    } else if (new RegExp(`(^|\\s)${escapeRegExp(qNorm)}(\\s|$)`, "i").test(nameNorm)) {
      score += 420;
      isDirectNameMatch = true;
    } else if (new RegExp(`\\b${escapeRegExp(qNorm)}`, "i").test(nameNorm)) {
      score += 290;
      isDirectNameMatch = true;
    } else if (
      regionNorm === qNorm &&
      (pType === "city" || pType === "locality")
    ) {
      // Major cities inside a searched state (e.g. Panaji / Margao inside Goa, India)
      score += 560;
      isCityInsideSearchedState = true;
    } else if (
      qNorm.length >= 4 &&
      nameNorm.includes(qNorm)
    ) {
      score += 180;
      isDirectNameMatch = true;
    } else if (
      qNorm.split(" ").length > 1 &&
      qNorm.split(" ").every((w) => nameNorm.includes(w) || addressNorm.includes(w))
    ) {
      score += 180;
      isDirectNameMatch = true;
    } else if (wantsPoiOrAddress && (cityNorm.includes(qNorm) || regionNorm.includes(qNorm) || addressNorm.includes(qNorm))) {
      score += 80;
    } else {
      // Unrelated place name (e.g. "Tirumala" on a street mentioning "Mysuru", or "Genoa" for "Goa")
      score -= 850;
    }

    // Penalize unrelated shorter names that don't contain the query
    if (qNorm.length > nameNorm.length && !nameNorm.includes(qNorm) && !regionNorm.includes(qNorm)) {
      score -= 700;
    }

    // Penalize generic POIs/attractions/venues when the user searched a city/state/country name
    if (!wantsPoiOrAddress && (pType === "attraction" || pType === "place")) {
      score -= 420;
    }

    // 2. Additional qualifier tokens (e.g. state in "Panaji, Goa, India")
    if (parsed.qualifierTokens.length > 0) {
      for (const tok of parsed.qualifierTokens) {
        if (regionNorm.includes(tok) || cityNorm.includes(tok) || addressNorm.includes(tok)) {
          score += 240;
        } else {
          score -= 180;
        }
      }
    }

    // 3. Administrative hierarchy & real geographic prominence
    score += getAdministrativeHierarchyScore(place, isExactName);

    // 4. Country enforcement vs default India preference vs worldwide mode
    if (parsed.explicitCountryCode) {
      if (placeCc === parsed.explicitCountryCode || (parsed.explicitCountryName && countryNorm === normalizeGeoText(parsed.explicitCountryName))) {
        score += 650;
      } else {
        score -= 950;
      }
    } else if (!parsed.worldwide && parsed.preferredCountryCode) {
      if (placeCc === parsed.preferredCountryCode) {
        // Prefer India for ambiguous searches without overriding world capitals with massive prominence
        // when no major Indian city/state matches.
        if (pType === "state" || pType === "country") {
          score += 340;
        } else if (
          (typeof place.population === "number" && place.population >= 15000) ||
          place.featureCode === "PPLC" ||
          place.featureCode === "PPLA" ||
          place.featureCode === "PPLA2"
        ) {
          score += 260;
        } else {
          // Small Indian village/hamlet gets only a modest preference so it never beats a state or major hub
          score += 60;
        }
      }
    }

    // Also reward exact full-query match on formattedAddress
    if (rawNorm && addressNorm === rawNorm) {
      score += 80;
    }

    return {
      place: {
        ...place,
        placeType: pType,
        country: place.country || getCountryByCode(placeCc)?.name || placeCc,
      },
      score,
      isExactName,
      isDirectNameMatch,
      isCityInsideSearchedState,
      pType,
      matchesExplicitCountry: Boolean(
        parsed.explicitCountryCode &&
          (placeCc === parsed.explicitCountryCode ||
            (parsed.explicitCountryName && countryNorm === normalizeGeoText(parsed.explicitCountryName)))
      ),
    };
  });

  // If the user explicitly asked for a country (e.g., "Goa, Philippines"), filter strictly to that country when matches exist
  let filtered = scored.filter((s) => s.score > 0);
  if (parsed.explicitCountryCode) {
    const inRequestedCountry = filtered.filter((s) => s.matchesExplicitCountry);
    if (inRequestedCountry.length > 0) {
      filtered = inRequestedCountry;
    }
  }

  // When a strong destination-level match (country/state/city/region) exists and the user did NOT ask for a POI/address,
  // exclude unrelated POIs/attractions and non-matching place names so city-level autocomplete stays clean and accurate.
  const hasStrongDestination = filtered.some(
    (s) =>
      s.isDirectNameMatch &&
      (s.pType === "country" || s.pType === "state" || s.pType === "city" || s.pType === "region")
  );
  if (!wantsPoiOrAddress && hasStrongDestination) {
    filtered = filtered.filter(
      (s) =>
        (s.isDirectNameMatch || s.isCityInsideSearchedState) &&
        s.pType !== "attraction" &&
        s.pType !== "place"
    );
  }

  return filtered.sort((a, b) => b.score - a.score).map((s) => s.place);
}
