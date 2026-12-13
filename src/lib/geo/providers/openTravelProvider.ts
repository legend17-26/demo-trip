import {
  DiscoveryCategory,
  GeoDiscoverOptions,
  GeoDiscoverResult,
  GeoProvider,
  GeoReverseOptions,
  GeoSearchOptions,
  NormalizedPlace,
  PlaceKind,
  ReverseGeocodeResult,
} from "@/lib/geo/types";
import {
  buildOpenStreetMapUrl,
  calculateDistanceKm,
  geoJsonToLatLng,
  isValidCoordinate,
} from "@/lib/geo/coordinates";
import {
  isExplicitPoiOrAddressQuery,
  isValidAutocompleteCoordinate,
  normalizePlaceType,
  parseAutocompleteQuery,
  rankAutocompletePlaces,
} from "@/lib/geo/autocompleteRelevance";
import {
  getCountryByCode,
  searchCountries,
  searchGlobalCities,
  searchGlobalStates,
} from "@/lib/geo/countryDirectory";

const USER_AGENT = "TripPlannerApp/2.0 (https://tripplanner.local; contact@tripplanner.local)";

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    osm_type?: string;
    osm_id?: number;
    osm_key?: string;
    osm_value?: string;
    type?: string;
    name?: string;
    country?: string;
    countrycode?: string;
    state?: string;
    county?: string;
    city?: string;
    town?: string;
    village?: string;
    locality?: string;
    suburb?: string;
    street?: string;
    housenumber?: string;
    postcode?: string;
  };
}

interface WikiPage {
  pageid: number;
  title: string;
  extract?: string;
  thumbnail?: { source?: string };
  coordinates?: Array<{ lat: number; lon: number }>;
  categories?: Array<{ title?: string }>;
}

interface WikidataBinding {
  place?: { value?: string };
  placeLabel?: { value?: string };
  c?: { value?: string };
  img?: { value?: string };
  pop?: { value?: string };
  tLabel?: { value?: string };
}

const COMMERCIAL_OSM_KEYS = new Set(["shop", "office", "craft", "healthcare", "finance"]);
const COMMERCIAL_OSM_VALUES = new Set([
  "hotel",
  "hostel",
  "guest_house",
  "motel",
  "apartment",
  "chalet",
  "camp_site",
  "caravan_site",
  "restaurant",
  "cafe",
  "fast_food",
  "bar",
  "pub",
  "bakery",
  "food_court",
  "taxi",
  "bus_station",
  "bus_stop",
  "fuel",
  "charging_station",
  "atm",
  "bank",
  "hospital",
  "clinic",
  "pharmacy",
  "school",
  "college",
  "university",
  "police",
  "post_office",
  "supermarket",
  "convenience",
  "parking",
]);

const COMMERCIAL_NAME_REGEX =
  /\b(hotel|resort|guest\s*house|guesthouse|homestay|lodge|hostel|motel|inn|suites|apartments?|residency|cottage|villa|restaurant|cafe|coffee|bistro|bakery|kitchen|dhaba|eatery|bar|pub|taxi|cab|cabs|travels|tours\s*&\s*travels|car\s*rental|bus\s*stand|bus\s*stop|atm|bank|pharmacy|medical|hospital|clinic|high\s*school|primary\s*school|vidyalaya|gram\s*panchayat|railway\s*station|petrol|supermarket|mart|saloon|salon|spa)\b/i;

const NON_TOURIST_WIKI_TITLE_REGEX =
  /\b(high\s*school|vidyalaya|school|college|constituency|tehsil|taluk|taluka|mandal|block|subdivision|panchayat|municipality|municipal\s*council|railway\s*station|airport|hospital|list\s*of)\b|\(village\)|\(town\)/i;

function fetchWithTimeout(
  url: string,
  timeoutMs = 7000,
  extraHeaders: Record<string, string> = {}
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "application/json",
      ...extraHeaders,
    },
    signal: controller.signal,
  }).finally(() => clearTimeout(timer));
}

function roundDistanceKm(
  originLat: number,
  originLng: number,
  targetLat: number,
  targetLng: number
): number {
  return calculateDistanceKm(originLat, originLng, targetLat, targetLng);
}

function isNonTouristBusiness(feature: PhotonFeature): boolean {
  const props = feature.properties;
  if (!props) return true;
  const key = (props.osm_key || "").toLowerCase();
  const val = (props.osm_value || "").toLowerCase();
  const name = props.name || "";

  if (COMMERCIAL_OSM_KEYS.has(key)) return true;
  if (COMMERCIAL_OSM_VALUES.has(val)) return true;
  if (key === "place" && ["village", "hamlet", "suburb", "neighbourhood", "quarter"].includes(val)) {
    return true;
  }
  if (COMMERCIAL_NAME_REGEX.test(name)) return true;
  return false;
}

function classifyOsmKind(osmKey?: string, osmValue?: string, osmType?: string): PlaceKind {
  const key = (osmKey || "").toLowerCase();
  const val = (osmValue || "").toLowerCase();
  const t = (osmType || "").toLowerCase();

  if (t === "country" || val === "country") return "country";
  if (t === "state" || val === "state" || val === "province" || val === "region") return "region";
  if (t === "city" || val === "city" || val === "town") return "city";
  if (t === "village" || t === "locality" || val === "village" || val === "suburb" || val === "neighbourhood") {
    return "locality";
  }

  if (val.includes("beach") || val === "coastline" || val === "bay") return "beach";
  if (val.includes("waterfall")) return "waterfall";
  if (val === "peak" || val === "volcano" || val === "cliff" || val === "ridge" || val === "viewpoint") {
    return "mountain";
  }
  if (val === "museum" || val === "gallery") return "museum";
  if (val === "place_of_worship" || val.includes("temple") || val.includes("shrine")) return "religious";
  if (val === "zoo" || val.includes("wildlife") || val === "nature_reserve") return "wildlife";
  if (val === "theme_park" || val === "aquarium" || val === "water_park") return "family";
  if (key === "natural" || val.includes("park") || val.includes("garden") || val.includes("cave")) {
    return "nature";
  }
  if (key === "historic") return "historical";
  if (val.includes("restaurant") || val.includes("cafe") || val.includes("bar") || val.includes("bakery")) {
    return "food";
  }
  if (val.includes("hotel") || val.includes("hostel") || val.includes("resort") || val.includes("guest_house")) {
    return "lodging";
  }
  if (key === "shop" || val === "mall" || val === "marketplace" || val === "department_store" || val === "souvenir") {
    return "shopping";
  }
  if (val === "cinema" || val === "theatre" || val === "arts_centre" || val === "nightclub" || val === "stadium") {
    return "entertainment";
  }
  if (key === "tourism") return "attraction";
  return "place";
}

function classifyTouristCategory(text: string, hintKind?: PlaceKind): PlaceKind {
  const lower = text.toLowerCase();

  if (/\b(waterfall|falls|cascade|cataract)\b/.test(lower)) return "waterfall";
  if (/\b(beach|cove|bay|lagoon|coast|island|surf)\b/.test(lower)) return "beach";
  if (/\b(museum|gallery|art\s*center|science\s*center|planetarium)\b/.test(lower)) return "museum";
  if (/\b(temple|shrine|cathedral|basilica|church|mosque|synagogue|monastery|pagoda|gurudwara|sanctuary|pilgrim)\b/.test(lower)) {
    return "religious";
  }
  if (/\b(mountain|peak|summit|glacier|alpine|ridge|volcano|hill\s*station|viewpoint|overlook|cliff)\b/.test(lower)) {
    return "mountain";
  }
  if (/\b(wildlife|safari|national\s*park|sanctuary|zoo|aquarium|bird|tiger|elephant|reserve)\b/.test(lower)) {
    return "wildlife";
  }
  if (/\b(trek|hiking|trail|rafting|zip|kayak|diving|snorkel|climb|adventure|cable\s*car|canyon|cave)\b/.test(lower)) {
    return "adventure";
  }
  if (/\b(theme\s*park|amusement|aquarium|zoo|botanical\s*garden|water\s*park|observatory)\b/.test(lower)) {
    return "family";
  }
  if (/\b(fort|fortress|castle|palace|ruins|archaeological|unesco|ancient|monument|memorial|heritage|historic|tomb|citadel)\b/.test(lower)) {
    return "historical";
  }
  if (/\b(park|garden|lake|forest|valley|gorge|river|botanical|reserve|scenic)\b/.test(lower)) {
    return "nature";
  }
  return hintKind && hintKind !== "place" ? hintKind : "attraction";
}

function matchesDiscoveryCategory(place: NormalizedPlace, filter: DiscoveryCategory): boolean {
  const cat = place.category;
  if (filter === "food") return cat === "food";
  if (filter === "lodging") return cat === "lodging";
  if (filter === "shopping") return cat === "shopping";
  if (filter === "entertainment") return cat === "entertainment" || cat === "family";
  // Commercial places must never appear in general tourist attraction categories
  if (
    cat === "food" ||
    cat === "lodging" ||
    cat === "shopping" ||
    cat === "entertainment" ||
    cat === "country" ||
    cat === "region" ||
    cat === "city" ||
    cat === "locality"
  ) {
    return false;
  }

  if (filter === "all" || filter === "popular" || filter === "attraction") return true;
  if (filter === "hidden_gem") {
    return (place.popularityScore ?? 0) <= 12;
  }
  if (filter === "nature") {
    return ["nature", "beach", "mountain", "waterfall", "wildlife"].includes(cat);
  }
  if (filter === "mountain") {
    return cat === "mountain" || /\b(mountain|peak|hill|viewpoint|alpine|cliff|glacier)\b/i.test(`${place.name} ${place.description || ""}`);
  }
  if (filter === "waterfall") {
    return cat === "waterfall" || /\b(waterfall|falls|cascade)\b/i.test(`${place.name} ${place.description || ""}`);
  }
  if (filter === "adventure") {
    return cat === "adventure" || cat === "mountain" || cat === "beach" || /\b(trail|trek|cave|canyon|hike|climb|cliff|surf|rafting)\b/i.test(`${place.name} ${place.description || ""}`);
  }
  if (filter === "wildlife") {
    return cat === "wildlife" || /\b(wildlife|safari|zoo|aquarium|sanctuary|bird|national park)\b/i.test(`${place.name} ${place.description || ""}`);
  }
  if (filter === "family") {
    return cat === "family" || cat === "museum" || cat === "beach" || cat === "nature" || cat === "wildlife";
  }
  return cat === filter;
}

function buildPhotonPlace(feature: PhotonFeature): NormalizedPlace | null {
  const parsedCoords = geoJsonToLatLng(feature.geometry?.coordinates);
  const props = feature.properties;
  if (!parsedCoords || !props) return null;

  const { latitude: lat, longitude: lng } = parsedCoords;

  const city = props.city || props.town || props.village || props.locality || null;
  const name = props.name || city || props.state || props.country;
  if (!name) return null;

  const streetLine = [props.housenumber, props.street].filter(Boolean).join(" ");
  const addressParts = Array.from(
    new Set(
      [name, streetLine, props.suburb, city, props.state, props.postcode, props.country]
        .map((x) => (x || "").trim())
        .filter(Boolean)
    )
  );
  const formattedAddress = addressParts.join(", ");
  const kind = classifyOsmKind(props.osm_key, props.osm_value, props.type);
  const osmRef = `${props.osm_type || "X"}:${props.osm_id || `${lat.toFixed(4)}_${lng.toFixed(4)}`}`;

  return {
    placeId: `photon:${osmRef}`,
    provider: "opentravel",
    name,
    displayName: city && city !== name ? `${name} (${city})` : name,
    country: props.country || "",
    countryCode: (props.countrycode || "").toUpperCase(),
    region: props.state || props.county || null,
    city,
    formattedAddress,
    latitude: lat,
    longitude: lng,
    category: kind,
    subcategory: props.osm_value ? `${props.osm_key || "place"}:${props.osm_value}` : null,
    description: props.osm_value
      ? `${props.osm_value.replace(/_/g, " ")} in ${city || props.state || props.country || "Global Atlas"}`
      : formattedAddress,
    imageUrl: null,
    mapUrl: `https://www.openstreetmap.org/?mlat=${lat.toFixed(5)}&mlon=${lng.toFixed(5)}#map=15/${lat.toFixed(5)}/${lng.toFixed(5)}`,
  };
}

const DISALLOWED_WIKIDATA_IMAGE_REGEX =
  /(montage|collage|locator|location[_ -]?map|route[_ -]?map|coat[_ -]of[_ -]arms|logo|icon|flag|emblem)|\.(svg|pdf|tif|tiff|ogg|webm|mp4)(?:$|\?)/i;

function toWikimediaThumbUrl(specialFileUrl?: string): string | null {
  if (!specialFileUrl) return null;
  const trimmed = specialFileUrl.trim();
  if (!trimmed.startsWith("http")) return null;
  if (DISALLOWED_WIKIDATA_IMAGE_REGEX.test(trimmed)) return null;
  const httpsUrl = trimmed.replace(/^http:\/\//i, "https://");
  if (httpsUrl.includes("Special:FilePath")) {
    return `${httpsUrl}${httpsUrl.includes("?") ? "&" : "?"}width=900`;
  }
  return httpsUrl;
}

export class OpenTravelGeoProvider implements GeoProvider {
  readonly name = "opentravel";
  readonly cacheable = true;

  async searchPlacesAutocomplete(options: GeoSearchOptions): Promise<NormalizedPlace[]> {
    const parsed = parseAutocompleteQuery(options.query, {
      countryCode: options.countryCode,
      worldwide: options.worldwide,
    });
    const limit = Math.min(8, Math.max(1, options.limit || 8));

    const photonUrl = new URL("https://photon.komoot.io/api/");
    photonUrl.searchParams.set("q", parsed.rawQuery);
    photonUrl.searchParams.set("limit", String(Math.min(18, limit * 2)));
    photonUrl.searchParams.set("lang", "en");
    if (options.latitude !== undefined && options.longitude !== undefined) {
      photonUrl.searchParams.set("lat", String(options.latitude));
      photonUrl.searchParams.set("lon", String(options.longitude));
    }

    const fetchOpenMeteo = async (countryFilter?: string, count = 16): Promise<NormalizedPlace[]> => {
      const omUrl = new URL("https://geocoding-api.open-meteo.com/v1/search");
      omUrl.searchParams.set("name", parsed.placeQuery);
      omUrl.searchParams.set("count", String(count));
      omUrl.searchParams.set("language", "en");
      omUrl.searchParams.set("format", "json");
      if (countryFilter) {
        omUrl.searchParams.set("countryCode", countryFilter.toUpperCase());
      }

      const res = await fetchWithTimeout(omUrl.toString(), 2800);
      if (!res.ok) return [];
      const omJson = (await res.json()) as {
        results?: Array<{
          id: number;
          name: string;
          latitude: number;
          longitude: number;
          country?: string;
          country_code?: string;
          admin1?: string;
          admin2?: string;
          feature_code?: string;
          population?: number;
        }>;
      };

      const places: NormalizedPlace[] = [];
      for (const item of omJson.results || []) {
        if (!isValidAutocompleteCoordinate(item.latitude, item.longitude)) continue;
        const cc = (item.country_code || "").toUpperCase();
        const countryName = item.country || getCountryByCode(cc)?.name || "";
        if (!countryName) continue;

        const fc = (item.feature_code || "").toUpperCase();
        const pop = typeof item.population === "number" && Number.isFinite(item.population) ? item.population : null;
        const isState = fc === "ADM1";
        const isCountry = fc.startsWith("PCL");
        const isRegion = fc === "ADM2" || fc === "ADM3";
        const category: PlaceKind = isCountry
          ? "country"
          : isState || isRegion
            ? "region"
            : fc === "PPL" && (!pop || pop < 15000)
              ? "locality"
              : "city";

        const regionVal = isCountry ? null : item.admin1 || item.admin2 || null;
        const cityVal = isCountry || isState || isRegion ? null : item.name;
        const parts = Array.from(new Set([item.name, regionVal, countryName].filter(Boolean)));

        const normalized: NormalizedPlace = {
          placeId: `openmeteo:${item.id}`,
          provider: "opentravel",
          name: item.name,
          displayName: parts.join(", "),
          country: countryName,
          countryCode: cc,
          region: regionVal,
          city: cityVal,
          formattedAddress: parts.join(", "),
          latitude: item.latitude,
          longitude: item.longitude,
          category,
          subcategory: fc || null,
          featureCode: fc || null,
          population: pop,
          description: parts.join(", "),
          imageUrl: null,
          mapUrl: buildOpenStreetMapUrl(item.latitude, item.longitude, isState ? 9 : 12),
        };
        normalized.placeType = normalizePlaceType(normalized);
        places.push(normalized);
      }
      return places;
    };

    const wantsPoiOrAddress = isExplicitPoiOrAddressQuery(parsed.rawQuery);

    const requests: Array<Promise<NormalizedPlace[]>> = [
      fetchWithTimeout(photonUrl.toString(), 2800).then(async (res) => {
        if (!res.ok) return [];
        const json = (await res.json()) as { features?: PhotonFeature[] };
        const places: NormalizedPlace[] = [];
        for (const f of json.features || []) {
          const props = f.properties || {};
          const osmKey = (props.osm_key || "").toLowerCase();
          const fType = (props.type || "").toLowerCase();
          // Exclude cafes, hospitals, bike rentals, events venues, roads, houses from destination-level autocomplete
          if (
            !wantsPoiOrAddress &&
            (fType === "house" ||
              fType === "street" ||
              ["amenity", "shop", "highway", "office", "craft", "healthcare", "building", "railway", "aeroway"].includes(osmKey))
          ) {
            continue;
          }
          const p = buildPhotonPlace(f);
          if (p && isValidAutocompleteCoordinate(p.latitude, p.longitude)) {
            if (!p.country && p.countryCode) {
              p.country = getCountryByCode(p.countryCode)?.name || "";
            }
            p.placeType = normalizePlaceType(p);
            places.push(p);
          }
        }
        return places;
      }),
    ];

    if (parsed.explicitCountryCode) {
      requests.push(fetchOpenMeteo(parsed.explicitCountryCode, 16));
    } else if (!parsed.worldwide && parsed.preferredCountryCode) {
      requests.push(fetchOpenMeteo(undefined, 18));
      requests.push(fetchOpenMeteo(parsed.preferredCountryCode, 10));
    } else {
      requests.push(fetchOpenMeteo(undefined, 20));
    }

    const settled = await Promise.allSettled(requests);
    const collected: NormalizedPlace[] = [];
    for (const s of settled) {
      if (s.status === "fulfilled" && Array.isArray(s.value)) {
        collected.push(...s.value);
      }
    }

    // Fast OSM Nominatim settlement fallback if both Photon and Open-Meteo missed an exact city match
    const hasExactExternalDestination = collected.some(
      (p) =>
        (p.placeType === "city" || p.placeType === "state" || p.placeType === "country" || p.category === "city") &&
        p.name.trim().toLowerCase() === parsed.placeQuery.trim().toLowerCase()
    );
    if (!hasExactExternalDestination && !wantsPoiOrAddress) {
      try {
        const nomUrl = new URL("https://nominatim.openstreetmap.org/search");
        nomUrl.searchParams.set("q", parsed.rawQuery);
        nomUrl.searchParams.set("format", "jsonv2");
        nomUrl.searchParams.set("addressdetails", "1");
        nomUrl.searchParams.set("featuretype", "settlement");
        nomUrl.searchParams.set("limit", "6");
        if (parsed.explicitCountryCode) {
          nomUrl.searchParams.set("countrycodes", parsed.explicitCountryCode.toLowerCase());
        }
        const nomRes = await fetchWithTimeout(nomUrl.toString(), 2200);
        if (nomRes.ok) {
          const nomRows = (await nomRes.json()) as Array<{
            osm_type?: string;
            osm_id?: number;
            lat?: string;
            lon?: string;
            name?: string;
            display_name?: string;
            addresstype?: string;
            type?: string;
            importance?: number;
            address?: {
              city?: string;
              town?: string;
              village?: string;
              state?: string;
              county?: string;
              country?: string;
              country_code?: string;
            };
          }>;
          for (const row of nomRows || []) {
            const lat = Number(row.lat);
            const lng = Number(row.lon);
            if (!isValidAutocompleteCoordinate(lat, lng)) continue;
            const addr = row.address || {};
            const cc = (addr.country_code || "").toUpperCase();
            const countryName = addr.country || getCountryByCode(cc)?.name || "";
            const name = (row.name || addr.city || addr.town || addr.state || "").trim();
            if (!name || !countryName) continue;
            const addrType = (row.addresstype || row.type || "").toLowerCase();
            const isState = addrType === "state" || addrType === "province";
            const isCountry = addrType === "country";
            const regionVal = isCountry ? null : addr.state || addr.county || null;
            const parts = Array.from(new Set([name, regionVal, countryName].filter(Boolean)));
            const norm: NormalizedPlace = {
              placeId: `nominatim:${row.osm_type || "N"}:${row.osm_id || `${lat.toFixed(4)}_${lng.toFixed(4)}`}`,
              provider: "opentravel",
              name,
              displayName: parts.join(", "),
              country: countryName,
              countryCode: cc,
              region: regionVal,
              city: isCountry || isState ? null : name,
              formattedAddress: parts.join(", "),
              latitude: lat,
              longitude: lng,
              category: isCountry ? "country" : isState ? "region" : "city",
              placeType: isCountry ? "country" : isState ? "state" : "city",
              subcategory: addrType || "city",
              importance: typeof row.importance === "number" ? row.importance : 0.55,
              description: parts.join(", "),
              imageUrl: null,
              mapUrl: buildOpenStreetMapUrl(lat, lng, isState ? 9 : 12),
            };
            collected.push(norm);
          }
        }
      } catch {
        // Nominatim fallback is optional
      }
    }

    // Resilient ISO city fallback when external OpenTravel APIs time out or return 0 city matches
    const hasExactExternalCity = collected.some(
      (p) =>
        (p.placeType === "city" || p.category === "city") &&
        p.name.trim().toLowerCase() === parsed.placeQuery.trim().toLowerCase()
    );
    if (!hasExactExternalCity) {
      const isoCities = searchGlobalCities(
        parsed.placeQuery,
        parsed.explicitCountryCode || undefined,
        8
      );
      for (const ct of isoCities) {
        if (!isValidAutocompleteCoordinate(ct.latitude, ct.longitude)) continue;
        const parts = Array.from(new Set([ct.name, ct.stateName, ct.countryName].filter(Boolean)));
        collected.push({
          placeId: `iso:city:${ct.countryCode}:${ct.stateCode}:${ct.name.toLowerCase().replace(/\s+/g, "_")}`,
          provider: "opentravel",
          name: ct.name,
          displayName: parts.join(", "),
          country: ct.countryName,
          countryCode: ct.countryCode,
          region: ct.stateName || null,
          city: ct.name,
          formattedAddress: parts.join(", "),
          latitude: ct.latitude,
          longitude: ct.longitude,
          category: "city",
          placeType: "city",
          subcategory: "city",
          featureCode: "PPL",
          importance: 0.45,
          description: parts.join(", "),
          imageUrl: null,
          mapUrl: buildOpenStreetMapUrl(ct.latitude, ct.longitude, 12),
        });
      }
    }

    // Enrich with ISO 3166 states & countries from existing countryDirectory
    // (Open-Meteo only indexes populated places, omitting states like Goa, Karnataka, California, etc.)
    const isoStates = searchGlobalStates(
      parsed.placeQuery,
      parsed.explicitCountryCode || undefined,
      6
    );
    for (const st of isoStates) {
      if (st.latitude === null || st.longitude === null) continue;
      if (!isValidAutocompleteCoordinate(st.latitude, st.longitude)) continue;
      const addr = `${st.name}, ${st.countryName}`;
      collected.push({
        placeId: `iso:state:${st.countryCode}:${st.isoCode}`,
        provider: "opentravel",
        name: st.name,
        displayName: addr,
        country: st.countryName,
        countryCode: st.countryCode,
        region: st.name,
        city: null,
        formattedAddress: addr,
        latitude: st.latitude,
        longitude: st.longitude,
        category: "region",
        placeType: "state",
        subcategory: "state",
        featureCode: "ADM1",
        importance: 0.72,
        description: `${st.name}, ${st.countryName}`,
        imageUrl: null,
        mapUrl: buildOpenStreetMapUrl(st.latitude, st.longitude, 9),
      });
    }

    if (!parsed.explicitCountryCode) {
      const countryMatches = searchCountries(parsed.placeQuery).filter((c) => {
        const qLower = parsed.placeQuery.toLowerCase();
        return c.name.toLowerCase().startsWith(qLower) || c.isoCode.toLowerCase() === qLower;
      });
      for (const c of countryMatches.slice(0, 3)) {
        if (c.latitude === null || c.longitude === null) continue;
        if (!isValidAutocompleteCoordinate(c.latitude, c.longitude)) continue;
        collected.push({
          placeId: `iso:country:${c.isoCode}`,
          provider: "opentravel",
          name: c.name,
          displayName: c.name,
          country: c.name,
          countryCode: c.isoCode,
          region: null,
          city: null,
          formattedAddress: c.name,
          latitude: c.latitude,
          longitude: c.longitude,
          category: "country",
          placeType: "country",
          subcategory: "country",
          featureCode: "PCLI",
          importance: 0.85,
          description: `${c.name} (${c.isoCode})`,
          imageUrl: null,
          mapUrl: buildOpenStreetMapUrl(c.latitude, c.longitude, 5),
        });
      }
    }

    const ranked = rankAutocompletePlaces(collected, options.query, {
      countryCode: options.countryCode,
      worldwide: options.worldwide,
    });
    return ranked.slice(0, limit);
  }

  async searchPlaces(options: GeoSearchOptions): Promise<NormalizedPlace[]> {
    const parsed = parseAutocompleteQuery(options.query, {
      countryCode: options.countryCode,
      worldwide: options.worldwide,
    });
    const limit = Math.min(25, Math.max(1, options.limit || 12));
    const url = new URL("https://photon.komoot.io/api/");
    url.searchParams.set("q", parsed.rawQuery);
    url.searchParams.set("limit", String(Math.min(35, limit * 2)));
    url.searchParams.set("lang", "en");
    if (options.latitude !== undefined && options.longitude !== undefined) {
      url.searchParams.set("lat", String(options.latitude));
      url.searchParams.set("lon", String(options.longitude));
    }

    const collected: NormalizedPlace[] = [];

    try {
      const res = await fetchWithTimeout(url.toString(), 6500);
      if (res.ok) {
        const json = (await res.json()) as { features?: PhotonFeature[] };
        for (const f of json.features || []) {
          const normalized = buildPhotonPlace(f);
          if (!normalized || !isValidAutocompleteCoordinate(normalized.latitude, normalized.longitude)) continue;
          if (!normalized.country && normalized.countryCode) {
            normalized.country = getCountryByCode(normalized.countryCode)?.name || "";
          }
          normalized.placeType = normalizePlaceType(normalized);
          collected.push(normalized);
        }
      }
    } catch (err) {
      console.warn("Photon search request failed:", err);
    }

    if (collected.length < Math.min(6, limit)) {
      try {
        const omUrl = new URL("https://geocoding-api.open-meteo.com/v1/search");
        omUrl.searchParams.set("name", parsed.placeQuery);
        omUrl.searchParams.set("count", String(Math.max(limit, 16)));
        omUrl.searchParams.set("language", "en");
        omUrl.searchParams.set("format", "json");
        if (parsed.explicitCountryCode) {
          omUrl.searchParams.set("countryCode", parsed.explicitCountryCode);
        }

        const omRes = await fetchWithTimeout(omUrl.toString(), 5000);
        if (omRes.ok) {
          const omJson = (await omRes.json()) as {
            results?: Array<{
              id: number;
              name: string;
              latitude: number;
              longitude: number;
              country?: string;
              country_code?: string;
              admin1?: string;
              feature_code?: string;
              population?: number;
            }>;
          };

          for (const item of omJson.results || []) {
            if (!isValidAutocompleteCoordinate(item.latitude, item.longitude)) continue;
            const cc = (item.country_code || "").toUpperCase();
            const countryName = item.country || getCountryByCode(cc)?.name || "";
            if (!countryName) continue;
            const fc = (item.feature_code || "").toUpperCase();
            const pop = typeof item.population === "number" && Number.isFinite(item.population) ? item.population : null;
            const parts = Array.from(new Set([item.name, item.admin1, countryName].filter(Boolean)));
            const normalized: NormalizedPlace = {
              placeId: `openmeteo:${item.id}`,
              provider: "opentravel",
              name: item.name,
              displayName: parts.join(", "),
              country: countryName,
              countryCode: cc,
              region: item.admin1 || null,
              city: fc.startsWith("PCL") || fc === "ADM1" ? null : item.name,
              formattedAddress: parts.join(", "),
              latitude: item.latitude,
              longitude: item.longitude,
              category: fc.startsWith("PCL") ? "country" : fc === "ADM1" ? "region" : "city",
              subcategory: fc || null,
              featureCode: fc || null,
              population: pop,
              description: parts.join(", "),
              imageUrl: null,
              mapUrl: buildOpenStreetMapUrl(item.latitude, item.longitude, 12),
            };
            normalized.placeType = normalizePlaceType(normalized);
            collected.push(normalized);
          }
        }
      } catch (err) {
        console.warn("Open-Meteo fallback search failed:", err);
      }
    }

    // Add ISO state matches so state searches like "Goa" always resolve accurately
    const isoStates = searchGlobalStates(
      parsed.placeQuery,
      parsed.explicitCountryCode || undefined,
      4
    );
    for (const st of isoStates) {
      if (st.latitude === null || st.longitude === null) continue;
      if (!isValidAutocompleteCoordinate(st.latitude, st.longitude)) continue;
      const addr = `${st.name}, ${st.countryName}`;
      collected.push({
        placeId: `iso:state:${st.countryCode}:${st.isoCode}`,
        provider: "opentravel",
        name: st.name,
        displayName: addr,
        country: st.countryName,
        countryCode: st.countryCode,
        region: st.name,
        city: null,
        formattedAddress: addr,
        latitude: st.latitude,
        longitude: st.longitude,
        category: "region",
        placeType: "state",
        subcategory: "state",
        featureCode: "ADM1",
        importance: 0.72,
        description: addr,
        imageUrl: null,
        mapUrl: buildOpenStreetMapUrl(st.latitude, st.longitude, 9),
      });
    }

    const ranked = rankAutocompletePlaces(collected, options.query, {
      countryCode: options.countryCode,
      worldwide: options.worldwide,
    });
    return ranked.slice(0, limit);
  }

  private async queryWikidataAttractions(
    options: GeoDiscoverOptions,
    radiusKm: number
  ): Promise<NormalizedPlace[]> {
    const sparql = `SELECT ?place ?placeLabel (SAMPLE(?coord) AS ?c) (SAMPLE(?image) AS ?img) (MAX(?sitelinks) AS ?pop) (SAMPLE(?typeLabel) AS ?tLabel) WHERE {
      SERVICE wikibase:around {
        ?place wdt:P625 ?coord .
        bd:serviceParam wikibase:center "Point(${options.longitude} ${options.latitude})"^^geo:wktLiteral .
        bd:serviceParam wikibase:radius "${Math.min(50, Math.max(5, Math.round(radiusKm)))}" .
      }
      ?place wdt:P31/wdt:P279? ?type .
      VALUES ?type { wd:Q570116 wd:Q40080 wd:Q34038 wd:Q46169 wd:Q839954 wd:Q16560 wd:Q23413 wd:Q33506 wd:Q44539 wd:Q16970 wd:Q32815 wd:Q8502 wd:Q57821 wd:Q23397 wd:Q1107656 wd:Q1081138 wd:Q194195 wd:Q43501 wd:Q22698 }
      OPTIONAL { ?place wdt:P18 ?image . }
      OPTIONAL { ?place wikibase:sitelinks ?sitelinks . }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". ?place rdfs:label ?placeLabel . ?type rdfs:label ?typeLabel . }
    } GROUP BY ?place ?placeLabel ORDER BY DESC(?pop) LIMIT 35`;

    const url = "https://query.wikidata.org/sparql?format=json&query=" + encodeURIComponent(sparql);
    try {
      const res = await fetchWithTimeout(url, 6500, {
        Accept: "application/sparql-results+json",
      });
      if (!res.ok) return [];
      const json = (await res.json()) as { results?: { bindings?: WikidataBinding[] } };
      const out: NormalizedPlace[] = [];

      for (const b of json.results?.bindings || []) {
        const label = b.placeLabel?.value?.trim();
        const coordRaw = b.c?.value || "";
        const m = coordRaw.match(/Point\((-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\)/);
        if (!label || !m || /^Q\d+$/.test(label)) continue;
        if (COMMERCIAL_NAME_REGEX.test(label) || NON_TOURIST_WIKI_TITLE_REGEX.test(label)) {
          continue;
        }

        const lng = Number(m[1]);
        const lat = Number(m[2]);
        if (!isValidCoordinate(lat, lng) || (lat === 0 && lng === 0)) continue;

        const qId = b.place?.value?.split("/").pop() || `${lat}_${lng}`;
        const typeLabel = b.tLabel?.value || "landmark";
        const sitelinks = Number(b.pop?.value || 0);
        const kind = classifyTouristCategory(`${label} ${typeLabel}`, "attraction");
        const distanceKm = roundDistanceKm(options.latitude, options.longitude, lat, lng);
        if (distanceKm > radiusKm + 0.5) continue;
        const imgUrl = toWikimediaThumbUrl(b.img?.value);
        const cityOrPlace = options.placeName || null;
        const countryLabel = options.countryName || options.countryCode || "";

        out.push({
          placeId: `wikidata:${qId}`,
          provider: "opentravel",
          name: label,
          displayName: label,
          country: countryLabel,
          countryCode: (options.countryCode || "").toUpperCase(),
          region: options.regionName || null,
          city: cityOrPlace,
          formattedAddress: [label, cityOrPlace, countryLabel].filter(Boolean).join(", "),
          latitude: lat,
          longitude: lng,
          category: kind,
          subcategory: typeLabel,
          description: `${typeLabel.charAt(0).toUpperCase() + typeLabel.slice(1)} located ${distanceKm} km from ${cityOrPlace || "center"}.`,
          imageUrl: imgUrl,
          imageAttribution: imgUrl ? "Wikimedia Commons (Wikidata)" : null,
          imageLicense: imgUrl ? "CC / Open License (see Commons)" : null,
          imageSource: imgUrl ? "wikimedia-commons" : null,
          distanceKm,
          popularityScore: Number.isFinite(sitelinks) ? sitelinks : 0,
          wikidataId: qId,
          isTouristAttraction: true,
          mapUrl: `https://www.openstreetmap.org/?mlat=${lat.toFixed(5)}&mlon=${lng.toFixed(5)}#map=15/${lat.toFixed(5)}/${lng.toFixed(5)}`,
        });
      }
      return out;
    } catch {
      return [];
    }
  }

  private async queryPhotonTouristPOIs(
    options: GeoDiscoverOptions,
    radiusKm: number
  ): Promise<NormalizedPlace[]> {
    const locationContext = [options.placeName, options.countryName].filter(Boolean).join(" ");
    const cat = options.category;

    const categoryQueryPlans: Record<
      DiscoveryCategory,
      Array<{ q: string; tags: string[] }>
    > = {
      all: [
        { q: locationContext || "attraction", tags: ["tourism:attraction", "tourism:viewpoint", "tourism:museum", "historic", "natural:beach", "natural:waterfall", "leisure:park", "amenity:place_of_worship"] },
        { q: `beach ${options.placeName || ""}`.trim(), tags: ["natural:beach", "tourism:attraction"] },
      ],
      popular: [
        { q: locationContext || "landmark", tags: ["tourism:attraction", "tourism:museum", "historic", "natural:beach", "natural:waterfall", "amenity:place_of_worship"] },
      ],
      attraction: [
        { q: locationContext || "attraction", tags: ["tourism:attraction", "tourism:viewpoint", "tourism:museum", "historic"] },
      ],
      historical: [
        { q: `fort temple castle ${options.placeName || ""}`.trim(), tags: ["historic", "tourism:attraction", "amenity:place_of_worship"] },
      ],
      beach: [
        { q: `beach ${options.placeName || ""}`.trim(), tags: ["natural:beach", "tourism:attraction"] },
      ],
      nature: [
        { q: `park lake nature ${options.placeName || ""}`.trim(), tags: ["leisure:park", "leisure:nature_reserve", "natural:waterfall", "natural:peak", "natural:beach"] },
      ],
      mountain: [
        { q: `mountain hill viewpoint ${options.placeName || ""}`.trim(), tags: ["natural:peak", "tourism:viewpoint", "natural:cliff"] },
      ],
      waterfall: [
        { q: `waterfall falls ${options.placeName || ""}`.trim(), tags: ["natural:waterfall", "tourism:attraction"] },
      ],
      religious: [
        { q: `temple church shrine ${options.placeName || ""}`.trim(), tags: ["amenity:place_of_worship", "historic", "tourism:attraction"] },
      ],
      museum: [
        { q: `museum gallery ${options.placeName || ""}`.trim(), tags: ["tourism:museum", "tourism:gallery", "tourism:attraction"] },
      ],
      adventure: [
        { q: `trail peak cave viewpoint ${options.placeName || ""}`.trim(), tags: ["tourism:viewpoint", "natural:peak", "natural:cave_entrance", "natural:beach"] },
      ],
      wildlife: [
        { q: `national park wildlife zoo sanctuary ${options.placeName || ""}`.trim(), tags: ["leisure:nature_reserve", "tourism:zoo", "leisure:park"] },
      ],
      family: [
        { q: `park zoo museum ${options.placeName || ""}`.trim(), tags: ["tourism:theme_park", "tourism:zoo", "tourism:museum", "leisure:park", "natural:beach"] },
      ],
      hidden_gem: [
        { q: locationContext || "viewpoint", tags: ["tourism:viewpoint", "natural:waterfall", "natural:beach", "historic"] },
      ],
      food: [
        { q: `restaurant cafe ${options.placeName || ""}`.trim(), tags: ["amenity:restaurant", "amenity:cafe"] },
      ],
      lodging: [
        { q: `hotel resort ${options.placeName || ""}`.trim(), tags: ["tourism:hotel", "tourism:resort", "tourism:guest_house"] },
      ],
      shopping: [
        { q: `mall market shopping ${options.placeName || ""}`.trim(), tags: ["shop:mall", "amenity:marketplace", "shop:department_store"] },
      ],
      entertainment: [
        { q: `cinema theatre entertainment ${options.placeName || ""}`.trim(), tags: ["amenity:cinema", "amenity:theatre", "tourism:theme_park"] },
      ],
    };

    const plan = categoryQueryPlans[cat] || categoryQueryPlans.all;
    const isCommercialCategory =
      cat === "food" || cat === "lodging" || cat === "shopping" || cat === "entertainment";
    const maxAllowedKm = Math.min(60, Math.max(5, radiusKm * 1.15 + 0.5));
    const results: NormalizedPlace[] = [];

    await Promise.all(
      plan.map(async (step) => {
        try {
          const url = new URL("https://photon.komoot.io/api/");
          url.searchParams.set("q", step.q || "attraction");
          url.searchParams.set("lat", String(options.latitude));
          url.searchParams.set("lon", String(options.longitude));
          url.searchParams.set("limit", "20");
          url.searchParams.set("lang", "en");
          for (const tag of step.tags) {
            url.searchParams.append("osm_tag", tag);
          }

          const res = await fetchWithTimeout(url.toString(), 5500);
          if (!res.ok) return;
          const json = (await res.json()) as { features?: PhotonFeature[] };

          for (const feat of json.features || []) {
            if (!isCommercialCategory && isNonTouristBusiness(feat)) continue;
            const norm = buildPhotonPlace(feat);
            if (!norm) continue;
            if (!isValidCoordinate(norm.latitude, norm.longitude) || (norm.latitude === 0 && norm.longitude === 0)) {
              continue;
            }
            if (
              options.countryCode &&
              norm.countryCode &&
              norm.countryCode.toUpperCase() !== options.countryCode.toUpperCase()
            ) {
              continue;
            }
            const distanceKm = roundDistanceKm(
              options.latitude,
              options.longitude,
              norm.latitude,
              norm.longitude
            );
            if (distanceKm > maxAllowedKm) continue;

            norm.distanceKm = distanceKm;
            if (isCommercialCategory) {
              norm.category = cat;
              norm.isTouristAttraction = false;
            } else {
              norm.category = classifyTouristCategory(
                `${norm.name} ${norm.subcategory || ""}`,
                norm.category
              );
              norm.isTouristAttraction = true;
            }
            results.push(norm);
          }
        } catch {
          // Ignore individual Photon step timeouts
        }
      })
    );

    return results;
  }

  private async queryWikipediaTouristLandmarks(
    options: GeoDiscoverOptions,
    radiusKm: number
  ): Promise<NormalizedPlace[]> {
    try {
      const wikiUrl = new URL("https://en.wikipedia.org/w/api.php");
      wikiUrl.searchParams.set("action", "query");
      wikiUrl.searchParams.set("generator", "geosearch");
      wikiUrl.searchParams.set("ggscoord", `${options.latitude}|${options.longitude}`);
      wikiUrl.searchParams.set("ggsradius", String(Math.min(10000, Math.round(radiusKm * 1000))));
      wikiUrl.searchParams.set("ggslimit", "35");
      wikiUrl.searchParams.set("prop", "coordinates|pageimages|extracts");
      wikiUrl.searchParams.set("piprop", "thumbnail");
      wikiUrl.searchParams.set("pithumbsize", "800");
      wikiUrl.searchParams.set("exintro", "1");
      wikiUrl.searchParams.set("explaintext", "1");
      wikiUrl.searchParams.set("exsentences", "2");
      wikiUrl.searchParams.set("format", "json");

      const wikiRes = await fetchWithTimeout(wikiUrl.toString(), 6000);
      if (!wikiRes.ok) return [];
      const wikiJson = (await wikiRes.json()) as {
        query?: { pages?: Record<string, WikiPage> };
      };
      const pages = Object.values(wikiJson.query?.pages || {});
      const out: NormalizedPlace[] = [];

      for (const page of pages) {
        const coord = page.coordinates?.[0];
        if (!coord || !isValidCoordinate(coord.lat, coord.lon) || (coord.lat === 0 && coord.lon === 0)) continue;
        if (
          NON_TOURIST_WIKI_TITLE_REGEX.test(page.title) ||
          COMMERCIAL_NAME_REGEX.test(page.title)
        ) {
          continue;
        }

        const extract = (page.extract || "").trim();
        const isGenericVillageOrDistrict =
          /\b(is a village|is a panchayat|is a census town|is a railway|is a school|is a taluk)\b/i.test(
            extract
          );
        if (isGenericVillageOrDistrict) continue;

        const kind = classifyTouristCategory(`${page.title} ${extract}`, "attraction");
        const distanceKm = roundDistanceKm(
          options.latitude,
          options.longitude,
          coord.lat,
          coord.lon
        );

        const cityOrPlace = options.placeName || null;
        const countryLabel = options.countryName || options.countryCode || "";
        const img = page.thumbnail?.source || null;

        out.push({
          placeId: `wiki:${page.pageid}`,
          provider: "opentravel",
          name: page.title,
          displayName: page.title,
          country: countryLabel,
          countryCode: (options.countryCode || "").toUpperCase(),
          region: options.regionName || null,
          city: cityOrPlace,
          formattedAddress: [page.title, cityOrPlace, countryLabel].filter(Boolean).join(", "),
          latitude: coord.lat,
          longitude: coord.lon,
          category: kind,
          subcategory: "landmark",
          description: extract || `Verified landmark ${distanceKm} km from ${cityOrPlace || "center"}.`,
          imageUrl: img,
          imageAttribution: img ? "Wikipedia / Wikimedia Commons" : null,
          imageLicense: img ? "CC / Open License" : null,
          imageSource: img ? "wikipedia" : null,
          distanceKm,
          popularityScore: img ? 5 : 2,
          wikipediaUrl: `https://en.wikipedia.org/?curid=${page.pageid}`,
          isTouristAttraction: true,
          mapUrl: `https://www.openstreetmap.org/?mlat=${coord.lat.toFixed(5)}&mlon=${coord.lon.toFixed(5)}#map=15/${coord.lat.toFixed(5)}/${coord.lon.toFixed(5)}`,
        });
      }
      return out;
    } catch {
      return [];
    }
  }

  async discoverPlaces(options: GeoDiscoverOptions): Promise<GeoDiscoverResult> {
    const limit = Math.min(30, Math.max(1, options.limit || 12));
    const offset = Math.max(0, options.offset || 0);
    const radiusKm = Math.min(60, Math.max(5, Math.round((options.radiusMeters || 10000) / 1000)));
    const isCommercialCategory =
      options.category === "food" ||
      options.category === "lodging" ||
      options.category === "shopping" ||
      options.category === "entertainment";

    const [wikiDataBatch, photonBatch, wikiGeoBatch] = await Promise.all([
      isCommercialCategory
        ? Promise.resolve([])
        : this.queryWikidataAttractions(options, radiusKm),
      this.queryPhotonTouristPOIs(options, radiusKm),
      isCommercialCategory
        ? Promise.resolve([])
        : this.queryWikipediaTouristLandmarks(options, radiusKm),
    ]);

    // Merge & deduplicate by normalized name or near-identical coordinates (~150m)
    const merged: NormalizedPlace[] = [];
    const seen = new Set<string>();

    const pushCandidate = (candidate: NormalizedPlace) => {
      if (!isValidCoordinate(candidate.latitude, candidate.longitude) || (candidate.latitude === 0 && candidate.longitude === 0)) {
        return;
      }
      if (!matchesDiscoveryCategory(candidate, options.category)) return;
      if (
        options.countryCode &&
        candidate.countryCode &&
        candidate.countryCode.toUpperCase() !== options.countryCode.toUpperCase()
      ) {
        return;
      }
      const computedDist = roundDistanceKm(
        options.latitude,
        options.longitude,
        candidate.latitude,
        candidate.longitude
      );
      candidate.distanceKm = computedDist;
      if (computedDist > radiusKm) return;
      if (options.queryFilter) {
        const q = options.queryFilter.toLowerCase();
        const hay = `${candidate.name} ${candidate.description || ""} ${candidate.category}`.toLowerCase();
        if (!hay.includes(q)) return;
      }

      const normName = candidate.name.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (seen.has(normName)) {
        // Prefer keeping image / popularityScore if duplicate comes from richer source
        const existing = merged.find(
          (m) => m.name.toLowerCase().replace(/[^a-z0-9]/g, "") === normName
        );
        if (existing) {
          if (!existing.imageUrl && candidate.imageUrl) {
            existing.imageUrl = candidate.imageUrl;
            existing.imageAttribution = candidate.imageAttribution;
            existing.imageLicense = candidate.imageLicense;
            existing.imageSource = candidate.imageSource;
          }
          if ((candidate.popularityScore || 0) > (existing.popularityScore || 0)) {
            existing.popularityScore = candidate.popularityScore;
          }
        }
        return;
      }

      seen.add(normName);
      merged.push(candidate);
    };

    // Priority merge order: Wikidata typed landmarks -> Photon osm_tag tourist spots -> Filtered Wikipedia
    wikiDataBatch.forEach(pushCandidate);
    photonBatch.forEach(pushCandidate);
    wikiGeoBatch.forEach(pushCandidate);

    // Real sorting: popularity (real sitelinks + category/image richness) vs distance (real km)
    if (options.sort === "distance") {
      merged.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
    } else if (options.category === "hidden_gem") {
      merged.sort(
        (a, b) =>
          Number(Boolean(b.imageUrl)) - Number(Boolean(a.imageUrl)) ||
          (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999)
      );
    } else {
      merged.sort((a, b) => {
        const popDiff = (b.popularityScore || 0) - (a.popularityScore || 0);
        if (popDiff !== 0) return popDiff;
        const imgDiff = Number(Boolean(b.imageUrl)) - Number(Boolean(a.imageUrl));
        if (imgDiff !== 0) return imgDiff;
        return (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999);
      });
    }

    const pageSlice = merged.slice(offset, offset + limit);
    return {
      items: pageSlice,
      hasMore: offset + pageSlice.length < merged.length,
      totalEstimate: merged.length,
      provider: this.name,
    };
  }

  /**
   * Reverse geocoding fallback using Photon /reverse and OSM Nominatim /reverse.
   * Returns only provider-supplied fields without fabricating missing values.
   */
  async reverseGeocode(options: GeoReverseOptions): Promise<ReverseGeocodeResult | null> {
    if (!isValidCoordinate(options.latitude, options.longitude)) {
      throw new Error("Invalid coordinates supplied to OpenTravel reverse geocoding");
    }

    // 1. Try Photon /reverse (fast, OSM-based)
    try {
      const photonUrl = new URL("https://photon.komoot.io/reverse");
      photonUrl.searchParams.set("lat", String(options.latitude));
      photonUrl.searchParams.set("lon", String(options.longitude));
      photonUrl.searchParams.set("limit", "1");

      const res = await fetchWithTimeout(photonUrl.toString(), 5000);
      if (res.ok) {
        const json = (await res.json()) as { features?: PhotonFeature[] };
        const feature = json.features?.[0];
        const props = feature?.properties;
        if (props) {
          const parsedCoords = geoJsonToLatLng(feature?.geometry?.coordinates);
          const resolvedLat = parsedCoords?.latitude ?? options.latitude;
          const resolvedLng = parsedCoords?.longitude ?? options.longitude;

          const street = [props.housenumber, props.street].filter(Boolean).join(" ").trim() || null;
          const suburb = props.suburb || props.locality || null;
          const city = props.city || props.town || props.village || null;
          const state = props.state || props.county || null;
          const country = props.country || null;
          const countryCode = props.countrycode ? props.countrycode.toUpperCase() : null;
          const postalCode = props.postcode || null;

          const parts = Array.from(
            new Set(
              [props.name, street, suburb, city, state, postalCode, country]
                .map((x) => (x || "").trim())
                .filter(Boolean)
            )
          );
          if (parts.length > 0) {
            return {
              placeId: props.osm_id ? `photon:${props.osm_type || "X"}:${props.osm_id}` : null,
              provider: this.name,
              formattedAddress: parts.join(", "),
              street,
              suburb,
              city,
              state,
              country,
              countryCode,
              postalCode,
              latitude: resolvedLat,
              longitude: resolvedLng,
              resultType: props.type || props.osm_value || null,
              geocodingConfidence: null,
              mapUrl: buildOpenStreetMapUrl(resolvedLat, resolvedLng, 16),
            };
          }
        }
      }
    } catch {
      // Fall through to Nominatim reverse
    }

    // 2. Fallback to OpenStreetMap Nominatim /reverse
    const nomUrl = new URL("https://nominatim.openstreetmap.org/reverse");
    nomUrl.searchParams.set("format", "jsonv2");
    nomUrl.searchParams.set("lat", String(options.latitude));
    nomUrl.searchParams.set("lon", String(options.longitude));
    nomUrl.searchParams.set("addressdetails", "1");
    nomUrl.searchParams.set("accept-language", options.lang || "en");

    const nomRes = await fetchWithTimeout(nomUrl.toString(), 6000);
    if (!nomRes.ok) {
      throw new Error(`Reverse geocoding fallback returned HTTP ${nomRes.status}`);
    }

    const nomJson = (await nomRes.json()) as {
      place_id?: number;
      lat?: string;
      lon?: string;
      display_name?: string;
      addresstype?: string;
      address?: {
        house_number?: string;
        road?: string;
        suburb?: string;
        neighbourhood?: string;
        quarter?: string;
        city?: string;
        town?: string;
        village?: string;
        municipality?: string;
        state?: string;
        county?: string;
        country?: string;
        country_code?: string;
        postcode?: string;
      };
    };

    const addr = nomJson.address || {};
    const parsedLat = Number(nomJson.lat);
    const parsedLng = Number(nomJson.lon);
    const resolvedLat = isValidCoordinate(parsedLat, parsedLng) ? parsedLat : options.latitude;
    const resolvedLng = isValidCoordinate(parsedLat, parsedLng) ? parsedLng : options.longitude;

    const street = [addr.house_number, addr.road].filter(Boolean).join(" ").trim() || null;
    const suburb = addr.suburb || addr.neighbourhood || addr.quarter || null;
    const city = addr.city || addr.town || addr.village || addr.municipality || null;
    const state = addr.state || addr.county || null;
    const country = addr.country || null;
    const countryCode = addr.country_code ? addr.country_code.toUpperCase() : null;
    const postalCode = addr.postcode || null;
    const fallbackFormatted = [street, suburb, city, state, postalCode, country]
      .filter(Boolean)
      .join(", ");
    const formattedAddress = nomJson.display_name || fallbackFormatted;

    if (!formattedAddress) return null;

    return {
      placeId: nomJson.place_id ? `nominatim:${nomJson.place_id}` : null,
      provider: this.name,
      formattedAddress,
      street,
      suburb,
      city,
      state,
      country,
      countryCode,
      postalCode,
      latitude: resolvedLat,
      longitude: resolvedLng,
      resultType: nomJson.addresstype || null,
      geocodingConfidence: null,
      mapUrl: buildOpenStreetMapUrl(resolvedLat, resolvedLng, 16),
    };
  }
}
