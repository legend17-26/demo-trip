import { Country, State, City, ICountry, IState, ICity } from "country-state-city";

export interface CountrySummary {
  isoCode: string;
  alpha3: string | null;
  name: string;
  flag: string;
  currency: string;
  phonecode: string;
  latitude: number | null;
  longitude: number | null;
  timezone: string | null;
  aliases: string[];
  hasStates: boolean;
}

export interface StateSummary {
  isoCode: string;
  countryCode: string;
  name: string;
  latitude: number | null;
  longitude: number | null;
}

export interface CitySummary {
  name: string;
  countryCode: string;
  countryName: string;
  stateCode: string;
  stateName: string | null;
  latitude: number;
  longitude: number;
}

// Common ISO 3166 alpha-3 codes and international exonyms/endonyms/aliases
const COUNTRY_ALIASES_AND_ALPHA3: Record<string, { alpha3: string; aliases: string[] }> = {
  AE: { alpha3: "ARE", aliases: ["UAE", "Emirates", "Al Emarat"] },
  AT: { alpha3: "AUT", aliases: ["Oesterreich", "Österreich"] },
  AU: { alpha3: "AUS", aliases: ["Oz", "Down Under"] },
  BE: { alpha3: "BEL", aliases: ["Belgie", "Belgique"] },
  BR: { alpha3: "BRA", aliases: ["Brasil"] },
  CA: { alpha3: "CAN", aliases: ["Great White North"] },
  CH: { alpha3: "CHE", aliases: ["Schweiz", "Suisse", "Svizzera", "Confoederatio Helvetica"] },
  CN: { alpha3: "CHN", aliases: ["PRC", "Zhongguo"] },
  CZ: { alpha3: "CZE", aliases: ["Czechia", "Česko"] },
  DE: { alpha3: "DEU", aliases: ["Deutschland", "Alemania", "Allemagne"] },
  DK: { alpha3: "DNK", aliases: ["Danmark"] },
  EG: { alpha3: "EGY", aliases: ["Misr"] },
  ES: { alpha3: "ESP", aliases: ["Espana", "España"] },
  FR: { alpha3: "FRA", aliases: ["Republique Francaise"] },
  GB: { alpha3: "GBR", aliases: ["UK", "United Kingdom", "Britain", "Great Britain", "England", "Scotland", "Wales"] },
  GR: { alpha3: "GRC", aliases: ["Hellas", "Ellada"] },
  HR: { alpha3: "HRV", aliases: ["Hrvatska"] },
  ID: { alpha3: "IDN", aliases: ["Nusantara"] },
  IE: { alpha3: "IRL", aliases: ["Eire", "Éire"] },
  IN: { alpha3: "IND", aliases: ["Bharat", "Hindustan"] },
  IS: { alpha3: "ISL", aliases: ["Island"] },
  IT: { alpha3: "ITA", aliases: ["Italia"] },
  JP: { alpha3: "JPN", aliases: ["Nippon", "Nihon"] },
  KR: { alpha3: "KOR", aliases: ["South Korea", "ROK", "Hanguk", "Republic of Korea"] },
  KP: { alpha3: "PRK", aliases: ["North Korea", "DPRK"] },
  MA: { alpha3: "MAR", aliases: ["Al Maghrib", "Maroc"] },
  MX: { alpha3: "MEX", aliases: ["Estados Unidos Mexicanos"] },
  MY: { alpha3: "MYS", aliases: ["Malaya"] },
  NL: { alpha3: "NLD", aliases: ["Holland", "Nederland"] },
  NO: { alpha3: "NOR", aliases: ["Norge"] },
  NZ: { alpha3: "NZL", aliases: ["Aotearoa"] },
  OM: { alpha3: "OMN", aliases: ["Sultanate of Oman"] },
  PE: { alpha3: "PER", aliases: ["República del Perú"] },
  PH: { alpha3: "PHL", aliases: ["Pilipinas"] },
  PL: { alpha3: "POL", aliases: ["Polska"] },
  PT: { alpha3: "PRT", aliases: ["República Portuguesa"] },
  QA: { alpha3: "QAT", aliases: ["Dawlat Qatar"] },
  RU: { alpha3: "RUS", aliases: ["Russian Federation", "Rossiya"] },
  SA: { alpha3: "SAU", aliases: ["KSA", "Kingdom of Saudi Arabia"] },
  SE: { alpha3: "SWE", aliases: ["Sverige"] },
  SG: { alpha3: "SGP", aliases: ["Singapura"] },
  TH: { alpha3: "THA", aliases: ["Siam", "Prathet Thai"] },
  TR: { alpha3: "TUR", aliases: ["Turkiye", "Türkiye"] },
  TW: { alpha3: "TWN", aliases: ["Republic of China", "Formosa"] },
  TZ: { alpha3: "TZA", aliases: ["United Republic of Tanzania"] },
  US: { alpha3: "USA", aliases: ["America", "U.S.", "U.S.A.", "United States of America"] },
  VN: { alpha3: "VNM", aliases: ["Viet Nam"] },
  ZA: { alpha3: "ZAF", aliases: ["RSA", "Mzansi"] },
};

let cachedCountries: CountrySummary[] | null = null;

function toNullableCoord(raw?: string): number | null {
  if (!raw) return null;
  const num = Number(raw);
  return Number.isFinite(num) ? num : null;
}

export function getAllCountriesList(): CountrySummary[] {
  if (cachedCountries) return cachedCountries;

  const all = Country.getAllCountries();
  cachedCountries = all
    .map((c: ICountry) => {
      const extra = COUNTRY_ALIASES_AND_ALPHA3[c.isoCode];
      const statesCount = State.getStatesOfCountry(c.isoCode).length;
      return {
        isoCode: c.isoCode,
        alpha3: extra?.alpha3 || null,
        name: c.name,
        flag: c.flag || "",
        currency: c.currency || "USD",
        phonecode: c.phonecode || "",
        latitude: toNullableCoord(c.latitude),
        longitude: toNullableCoord(c.longitude),
        timezone: c.timezones?.[0]?.zoneName || null,
        aliases: extra ? [extra.alpha3, ...extra.aliases] : [],
        hasStates: statesCount > 0,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  return cachedCountries;
}

export function searchCountries(query?: string): CountrySummary[] {
  const countries = getAllCountriesList();
  const clean = (query || "").trim().toLowerCase();
  if (!clean) return countries;

  return countries.filter((c) => {
    if (c.name.toLowerCase().includes(clean)) return true;
    if (c.isoCode.toLowerCase() === clean) return true;
    if (c.alpha3 && c.alpha3.toLowerCase().includes(clean)) return true;
    return c.aliases.some((alias) => alias.toLowerCase().includes(clean));
  });
}

export function getCountryByCode(countryCode: string): CountrySummary | null {
  const upper = countryCode.trim().toUpperCase();
  const all = getAllCountriesList();
  return (
    all.find((c) => c.isoCode === upper || c.alpha3 === upper) || null
  );
}

/**
 * Resolves the ISO 4217 currency code from an ISO 3166-1 country code (preferred)
 * or country name/alias using the full 250-country directory.
 */
export function resolveCurrencyForCountry(input: {
  countryCode?: string | null;
  countryName?: string | null;
}): { currency: string; countryCode: string; countryName: string } | null {
  const code = (input.countryCode || "").trim().toUpperCase();
  if (code) {
    const byCode = getCountryByCode(code);
    if (byCode && /^[A-Z]{3}$/.test(byCode.currency)) {
      return {
        currency: byCode.currency,
        countryCode: byCode.isoCode,
        countryName: byCode.name,
      };
    }
  }

  const rawName = (input.countryName || "").trim().toLowerCase();
  if (!rawName) return null;

  const all = getAllCountriesList();
  const segments = rawName.split(",").map((s) => s.trim()).filter(Boolean).reverse();
  for (const seg of segments) {
    const hit = all.find(
      (c) =>
        c.name.toLowerCase() === seg ||
        c.isoCode.toLowerCase() === seg ||
        (c.alpha3 && c.alpha3.toLowerCase() === seg) ||
        c.aliases.some((a) => a.toLowerCase() === seg)
    );
    if (hit && /^[A-Z]{3}$/.test(hit.currency)) {
      return {
        currency: hit.currency,
        countryCode: hit.isoCode,
        countryName: hit.name,
      };
    }
  }

  return null;
}

export function getStatesForCountry(countryCode: string, search?: string): StateSummary[] {
  const country = getCountryByCode(countryCode);
  if (!country) return [];

  const states = State.getStatesOfCountry(country.isoCode).map((s: IState) => ({
    isoCode: s.isoCode,
    countryCode: s.countryCode,
    name: s.name,
    latitude: toNullableCoord(s.latitude ?? undefined),
    longitude: toNullableCoord(s.longitude ?? undefined),
  }));

  const clean = (search || "").trim().toLowerCase();
  const filtered = clean
    ? states.filter(
        (s) =>
          s.name.toLowerCase().includes(clean) ||
          s.isoCode.toLowerCase() === clean
      )
    : states;

  return filtered.sort((a, b) => a.name.localeCompare(b.name));
}

export function getCitiesForHierarchy(opts: {
  countryCode: string;
  stateCode?: string;
  search?: string;
  page?: number;
  limit?: number;
}): {
  items: CitySummary[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
} {
  const country = getCountryByCode(opts.countryCode);
  if (!country) {
    return { items: [], total: 0, page: 1, limit: 50, hasMore: false };
  }

  const page = Math.max(1, opts.page || 1);
  const limit = Math.min(100, Math.max(1, opts.limit || 50));
  const states = State.getStatesOfCountry(country.isoCode);
  const stateNameByCode = new Map(states.map((s) => [s.isoCode, s.name]));

  let rawCities: ICity[] = [];
  if (opts.stateCode) {
    rawCities = City.getCitiesOfState(country.isoCode, opts.stateCode.trim().toUpperCase()) || [];
  } else {
    rawCities = City.getCitiesOfCountry(country.isoCode) || [];
  }

  const clean = (opts.search || "").trim().toLowerCase();
  const mapped: CitySummary[] = [];
  for (const city of rawCities) {
    const lat = toNullableCoord(city.latitude ?? undefined);
    const lng = toNullableCoord(city.longitude ?? undefined);
    if (lat === null || lng === null) continue;
    if (clean && !city.name.toLowerCase().includes(clean)) continue;

    mapped.push({
      name: city.name,
      countryCode: country.isoCode,
      countryName: country.name,
      stateCode: city.stateCode,
      stateName: stateNameByCode.get(city.stateCode) || city.stateCode || null,
      latitude: lat,
      longitude: lng,
    });
  }

  mapped.sort((a, b) => a.name.localeCompare(b.name));
  const total = mapped.length;
  const start = (page - 1) * limit;
  const items = mapped.slice(start, start + limit);

  return {
    items,
    total,
    page,
    limit,
    hasMore: start + items.length < total,
  };
}

export interface GlobalStateMatch extends StateSummary {
  countryName: string;
}

let cachedAllStates: GlobalStateMatch[] | null = null;

function normalizeFold(raw?: string | null): string {
  return (raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function findCountryByNameOrAlias(rawText?: string | null): CountrySummary | null {
  const clean = normalizeFold(rawText);
  if (!clean || clean.length < 2) return null;

  const countries = getAllCountriesList();
  for (const c of countries) {
    if (normalizeFold(c.name) === clean) return c;
    if (c.isoCode.toLowerCase() === clean) return c;
    if (c.alpha3 && c.alpha3.toLowerCase() === clean) return c;
    if (c.aliases.some((a) => normalizeFold(a) === clean)) return c;
  }
  return null;
}

export function getAllStatesDirectory(): GlobalStateMatch[] {
  if (cachedAllStates) return cachedAllStates;

  const countryNameByCode = new Map(getAllCountriesList().map((c) => [c.isoCode, c.name]));
  cachedAllStates = State.getAllStates()
    .map((s: IState) => ({
      isoCode: s.isoCode,
      countryCode: s.countryCode,
      countryName: countryNameByCode.get(s.countryCode) || s.countryCode,
      name: s.name,
      latitude: toNullableCoord(s.latitude ?? undefined),
      longitude: toNullableCoord(s.longitude ?? undefined),
    }))
    .filter((s) => s.latitude !== null && s.longitude !== null);

  return cachedAllStates;
}

export function searchGlobalStates(
  query: string,
  countryCode?: string,
  limit = 6
): GlobalStateMatch[] {
  const clean = normalizeFold(query);
  if (!clean || clean.length < 2) return [];

  const targetCc = countryCode ? countryCode.trim().toUpperCase() : null;
  const allStates = getAllStatesDirectory();
  const exact: GlobalStateMatch[] = [];
  const prefix: GlobalStateMatch[] = [];

  for (const s of allStates) {
    if (targetCc && s.countryCode !== targetCc) continue;
    const normName = normalizeFold(s.name);
    if (normName === clean) {
      exact.push(s);
    } else if (
      normName.startsWith(clean) &&
      !/\b(borough of|district of|municipality of|county of)\b/i.test(normName)
    ) {
      prefix.push(s);
    }
  }

  return [...exact, ...prefix].slice(0, limit);
}

export function searchGlobalCities(
  query: string,
  countryCode?: string,
  limit = 8
): CitySummary[] {
  const clean = normalizeFold(query);
  if (!clean || clean.length < 2) return [];

  const targetCc = countryCode ? countryCode.trim().toUpperCase() : null;
  const countryNameByCode = new Map(getAllCountriesList().map((c) => [c.isoCode, c.name]));
  const stateNameByKey = new Map(
    getAllStatesDirectory().map((s) => [`${s.countryCode}:${s.isoCode}`, s.name])
  );

  const rawCities: ICity[] = targetCc
    ? City.getCitiesOfCountry(targetCc) || []
    : City.getAllCities();

  const exact: CitySummary[] = [];
  const prefix: CitySummary[] = [];

  for (const city of rawCities) {
    const normName = normalizeFold(city.name);
    const isExact = normName === clean;
    const isPrefix = !isExact && exact.length < limit && normName.startsWith(clean);
    if (!isExact && !isPrefix) continue;

    const lat = toNullableCoord(city.latitude ?? undefined);
    const lng = toNullableCoord(city.longitude ?? undefined);
    if (lat === null || lng === null || (lat === 0 && lng === 0)) continue;

    const cc = city.countryCode.toUpperCase();
    const summary: CitySummary = {
      name: city.name,
      countryCode: cc,
      countryName: countryNameByCode.get(cc) || cc,
      stateCode: city.stateCode,
      stateName: stateNameByKey.get(`${cc}:${city.stateCode}`) || null,
      latitude: lat,
      longitude: lng,
    };

    if (isExact) {
      exact.push(summary);
      if (exact.length >= limit * 2) break;
    } else if (prefix.length < limit) {
      prefix.push(summary);
    }
  }

  return [...exact, ...prefix].slice(0, limit);
}
