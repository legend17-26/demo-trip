import { DestinationImageQuery } from "@/lib/images/types";

// Common honorific prefixes to strip for relaxed matching
const HONORIFIC_PREFIXES = /^(?:dr\.?|doctor|shri|sri|saint|st\.?|prof\.?|professor|lord|sir)\s+/i;

// Common landmark suffixes
const COMMON_SUFFIXES = /\b(?:park|falls|waterfall|beach|temple|monument|fort|palace|museum|garden|lake|sanctuary|reserve|bridge|tower|viewpoint|hills|caves)\b/gi;

// Known exonym and alternate place name mappings
const KNOWN_PLACE_ALIASES: Record<string, string[]> = {
  "muthyala maduvu": ["muthyalamaduvu", "muthyalamaduvu falls", "pearl valley anekal"],
  "muthyalamaduvu": ["muthyala maduvu", "pearl valley"],
  "jog falls": ["joga falls", "gerosoppa falls", "gerusoppe falls"],
  "om beach": ["om beach gokarna"],
  "kudle beach": ["kudle beach gokarna"],
  "fushimi inari": ["fushimi inari-taisha", "fushimi inari shrine"],
  "eiffel tower": ["tour eiffel"],
  "hallstatt": ["hallstatt austria", "hallstatter see"],
  "machu picchu": ["machu pikchu"],
  "lalbagh": ["lalbagh botanical garden", "lal bagh"],
  "lalbagh botanical garden": ["lalbagh", "lal bagh"],
  "cubbon park": ["sri chamarjendra park"],
};

export interface SmartImageQueryPlan {
  primary: string;
  aliases: string[];
  contextQueries: string[];
  allTiers: string[];
}

export function generateSmartImageQueries(query: DestinationImageQuery): SmartImageQueryPlan {
  const sanitize = (s?: string | null) => {
    if (!s) return null;
    const t = s.trim();
    if (t.toLowerCase() === "null" || t.toLowerCase() === "undefined" || t.length === 0) return null;
    return t;
  };

  const cleanName = query.placeName.trim();
  const lowerName = cleanName.toLowerCase();
  const cleanCity = sanitize(query.city);
  const cleanRegion = sanitize(query.district || query.region);
  const cleanCountry = sanitize(query.country);
  const aliases: string[] = [];

  // 1. Check dictionary of known aliases
  for (const [key, knownList] of Object.entries(KNOWN_PLACE_ALIASES)) {
    if (lowerName === key || lowerName.includes(key)) {
      aliases.push(...knownList);
    }
  }

  // 2. Strip honorific prefixes ("Dr. Rajkumar Park" -> "Rajkumar Park")
  const strippedPrefix = cleanName.replace(HONORIFIC_PREFIXES, "").trim();
  if (strippedPrefix.length >= 3 && strippedPrefix.toLowerCase() !== lowerName) {
    aliases.push(strippedPrefix);
  }

  // 3. De-spacing compound names ("Muthyala Maduvu" -> "Muthyalamaduvu")
  const words = cleanName.split(/\s+/);
  if (words.length === 2 && words[0].length >= 3 && words[1].length >= 3) {
    aliases.push(words.join(""));
  }

  // 4. Base name without generic suffix ("Om Beach" -> "Om")
  const baseWithoutSuffix = cleanName.replace(COMMON_SUFFIXES, "").trim();
  if (baseWithoutSuffix.length >= 4 && baseWithoutSuffix.toLowerCase() !== lowerName) {
    if (cleanCity) {
      aliases.push(`${baseWithoutSuffix} ${cleanCity}`);
    }
  }

  // 5. Contextual queries (Place + City, Place + District/Region, Place + Country)
  const contextQueries: string[] = [];

  if (cleanCity && cleanCity.toLowerCase() !== lowerName) {
    contextQueries.push(`${cleanName} ${cleanCity}`);
  }

  if (cleanRegion && cleanRegion.toLowerCase() !== lowerName) {
    contextQueries.push(`${cleanName} ${cleanRegion}`);
  }

  if (cleanCountry && cleanCountry.toLowerCase() !== lowerName) {
    contextQueries.push(`${cleanName} ${cleanCountry}`);
  }

  if (query.category && query.category !== "all" && query.category !== "popular") {
    const catClean = query.category.replace(/_/g, " ");
    if (!lowerName.includes(catClean)) {
      contextQueries.push(`${cleanName} ${catClean}`);
    }
  }

  // Deduplicate and order tiers from most specific to broadest
  const seen = new Set<string>();
  const allTiers: string[] = [];

  const addQuery = (q: string | null | undefined) => {
    if (!q) return;
    const trimmed = q.trim();
    const key = trimmed.toLowerCase();
    if (key.length >= 2 && !seen.has(key)) {
      seen.add(key);
      allTiers.push(trimmed);
    }
  };

  if (cleanCountry && cleanCountry.toLowerCase() !== lowerName) {
    addQuery(`${cleanName} ${cleanCountry}`);
  } else if (lowerName === "goa" && !cleanRegion) {
    addQuery("Goa India");
  }
  addQuery(cleanName);
  aliases.forEach(addQuery);
  contextQueries.forEach(addQuery);

  return {
    primary: cleanName,
    aliases: Array.from(new Set(aliases)),
    contextQueries: Array.from(new Set(contextQueries)),
    allTiers,
  };
}
