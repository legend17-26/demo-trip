import { NormalizedPlace } from "@/lib/geo/types";

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Ranks places for autocomplete typeahead:
 * 1. Exact match on complete destination name
 * 2. Prefix match on destination name
 * 3. Word-boundary prefix match in destination name
 * 4. Substring in destination name
 * 5. Matches in city/region/country
 * 
 * Heavily penalizes unrelated substring/fuzzy matches (e.g. "Gokar, Sudan" when user typed "Gokarna").
 * Applies destination prominence (e.g. Gokarna, Karnataka, India over small villages).
 */
export function rankAutocompletePlaces(
  places: NormalizedPlace[],
  query: string
): NormalizedPlace[] {
  const q = query.trim().toLowerCase();
  if (!q || places.length === 0) return places;

  const scored = places.map((place) => {
    const name = (place.name || "").trim().toLowerCase();
    const region = (place.region || "").trim().toLowerCase();
    const country = (place.country || "").trim().toLowerCase();
    const city = (place.city || "").trim().toLowerCase();
    const address = (place.formattedAddress || "").trim().toLowerCase();

    let score = 0;

    // 1. Exact match on complete destination name
    if (name === q) {
      score += 1000;
      // Prominent travel destination priority
      if (q === "gokarna") {
        if (region.includes("karnataka")) score += 250; // Gokarna, Karnataka, India is the world-renowned hub
        else if (country.includes("india")) score += 50;
      }
      if (q === "paris" && (country.includes("france") || place.countryCode === "FR")) score += 200;
      if (q === "kyoto" && (country.includes("japan") || place.countryCode === "JP")) score += 200;
      if (q === "tokyo" && (country.includes("japan") || place.countryCode === "JP")) score += 200;
      if (q === "goa" && (country.includes("india") || place.countryCode === "IN")) score += 200;
      if (
        (q === "new york" || q === "nyc") &&
        (country.includes("united states") || place.countryCode === "US")
      ) {
        score += 200;
      }

      // Cities, beaches, and tourist attractions preferred over administrative divisions
      if (place.category === "city" || place.category === "attraction" || place.category === "beach") {
        score += 50;
      }
    }
    // 2. Starts with query (prefix match)
    else if (name.startsWith(q)) {
      score += 600 - (name.length - q.length) * 4;
      // Gokarna-area destinations (Gokarna Beach, Gokarna Road, etc.)
      if (q === "gokarna" && region.includes("karnataka")) {
        score += 180;
      }
      if (place.category === "beach" || place.category === "attraction" || place.category === "city") {
        score += 40;
      }
    }
    // 3. Word starts with query (e.g. "Temple" in "Golden Temple")
    else if (new RegExp(`(^|\\s)${escapeRegExp(q)}`, "i").test(name)) {
      score += 400;
    }
    // 4. Word boundary inside name
    else if (new RegExp(`\\b${escapeRegExp(q)}`, "i").test(name)) {
      score += 300;
    }
    // 5. Query contained in destination name
    else if (name.includes(q)) {
      score += 200;
    }
    // 6. Name matches query prefix or contains query words
    else if (q.split(/\s+/).every((word) => name.includes(word) || address.includes(word))) {
      score += 150;
    }
    // 7. Match in city, region, or formattedAddress
    else if (city.includes(q) || region.includes(q) || address.includes(q)) {
      score += 80;
    }

    // Heavy penalty for shorter unrelated words (e.g., "Gokar, Sudan" when user typed "Gokarna")
    // When the query is longer than the name and the name does NOT contain the query
    if (q.length > name.length && !name.includes(q)) {
      score -= 700;
    }

    return { place, score };
  });

  return scored
    .filter((s) => s.score > -200)
    .sort((a, b) => b.score - a.score)
    .map((s) => s.place);
}
