# TRIPPLANNER 2.0 – GEOGRAPHIC SEARCH & DISCOVERY RUNTIME AUDIT

**Audit Date:** November 21, 2026  
**Auditor:** Senior Software Architect & Technical Documentation Engineer  
**Mode:** READ-ONLY Runtime & Codebase Investigation  
**Test Environment:** Node.js v24.18.0 / TypeScript 5.7 / Next.js 15.1 App Router / Prisma ORM 5.22  
**Confidentiality & Compliance:** Strict Zero-Secret Exposure (Variables verified as PRESENT / MISSING only; no keys, passwords, or credentials exposed)

---

## 1. EXECUTIVE SUMMARY

TripPlanner 2.0 features a hybrid, multi-tier geographic intelligence engine designed to provide instant destination autocomplete, hierarchical country/state/city browsing, coordinate-based tourist attraction discovery, radius filtering, and verified destination photography.

### Key Audit Findings

1. **Zero-Key Open-Source Provider is Active at Runtime:**
   Because `GEOAPIFY_API_KEY` and `GOOGLE_PLACES_API_KEY` are not configured in `.env`, the system automatically defaults to **`OpenTravelGeoProvider`**. This provider coordinates real-time calls across:
   - **Photon API** (`https://photon.komoot.io/api/`): OpenStreetMap-powered geocoding.
   - **Open-Meteo Geocoding API** (`https://geocoding-api.open-meteo.com/v1/search`): Secondary geocoding and fallback.
   - **Wikidata SPARQL API** (`https://query.wikidata.org/sparql`): Semantic queries for real-world tourist POIs and popularity metrics (`wikibase:sitelinks`).
   - **Wikipedia MediaWiki API** (`https://en.wikipedia.org/w/api.php`): GeoSearch (`generator=geosearch`) and PageImages extracts.
   - **Wikimedia Commons & Openverse APIs**: Creative Commons attribution photography.
   - **`country-state-city` NPM package**: Local zero-latency offline directory of 250 ISO countries, regions, and tens of thousands of cities.

2. **Commercial Providers (`Google Places` and `Geoapify`):**
   - Both `GooglePlacesGeoProvider` and `GeoapifyGeoProvider` are **fully implemented** in `src/lib/geo/providers/`, but are **dormant** because their API keys are missing.
   - The system is architected so that adding either key activates the commercial provider without code modifications.

3. **Runtime Performance & Caching:**
   - **Autocomplete:** High-speed parallel calls to Photon and Open-Meteo with a strict **1800ms abort timeout**. When successful, uncached latency ranges from **790ms to 1212ms**; second-time cached queries execute in **0.1ms** via the in-memory bounded LRU cache (`GeoTtlCache`).
   - **Attraction Discovery (`discoverGlobalPlaces`):** Concurrent calls to Wikidata SPARQL, Photon POI filters, and Wikipedia GeoSearch. Uncached queries take **2.4s to 12.8s** depending on geographic density; once cached, queries return in **0.1ms**.
   - **Search & Photo Resolution:** When places are enriched with external photography, uncached calls can take between **3.7s and 43.4s** due to sequential provider evaluation and Wikimedia rate-limit throttling (130ms inter-request lock).

4. **Identified Runtime Vulnerabilities & Bottlenecks:**
   - **Strict Autocomplete Timeout for Overseas Targets:** For international destinations (e.g. Paris with `countryCode: "FR"`, Kyoto with `countryCode: "JP"`), network round-trips to the German Photon server occasionally exceeded the 1800ms threshold, resulting in 0 results before cache warming.
   - **Sequential Photo Resolution:** When resolving images for destinations without coordinates, fallback provider timeouts (Wikipedia -> Wikimedia Commons -> Openverse) can accumulate up to ~56 seconds.

---

## 2. PROVIDER COMPARISON TABLE

| Geographic Provider | Source Implementation File | Integration Status | Runtime Execution Status | Primary Data Supplied | Attribution Required? |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **OpenTravel Composite** | `src/lib/geo/providers/openTravelProvider.ts` | **Active Default** | **Actively Called at Runtime** | Orchestrator for Photon, Open-Meteo, Wikidata & Wikipedia | Yes (OSM, Wikimedia, Wikidata) |
| **Photon (Komoot)** | `openTravelProvider.ts` (lines 308, 436, 683) | **Active Sub-Provider** | **Actively Called at Runtime** | Autocomplete suggestions, coordinates, bounding boxes, city names | Yes: "© OpenStreetMap contributors" |
| **Open-Meteo Geocoding** | `openTravelProvider.ts` (lines 317, 475) | **Active Sub-Provider** | **Actively Called (Parallel & Fallback)** | City names, coordinates, administrative divisions | Yes: Open-Meteo terms (CC BY 4.0) |
| **Wikidata SPARQL** | `openTravelProvider.ts` (lines 537-610) | **Active Sub-Provider** | **Actively Called (Discovery)** | Tourist attractions, heritage sites, popularity sitelinks | Yes: Creative Commons CC0 |
| **Wikipedia PageImages** | `openTravelProvider.ts` & `wikipediaImageProvider.ts` | **Active Sub-Provider** | **Actively Called (Discovery & Photos)** | Landmark descriptions, historical extracts, lead photos | Yes: CC BY-SA 4.0 / Open License |
| **Wikimedia Commons** | `src/lib/images/providers/wikimediaCommonsProvider.ts` | **Active Sub-Provider** | **Actively Called (Fallback Photos)** | High-resolution photography, author attribution, licenses | Yes: Mandatory author and license display |
| **Openverse API** | `src/lib/images/providers/openverseProvider.ts` | **Active Sub-Provider** | **Actively Called (Fallback Photos)** | Creative Commons cultural photos | Yes: Creator, license URL, source |
| **`country-state-city`** | `src/lib/geo/countryDirectory.ts` | **Active Offline** | **Actively Called (Offline Hierarchy)** | 250 ISO countries, state codes, city lists, lat/long | None (MIT package license) |
| **Geoapify Places** | `src/lib/geo/providers/geoapifyProvider.ts` | **Fully Implemented** | **Dormant (Missing API Key)** | POI categories, autocomplete, address formatting | Yes (Powered by OpenStreetMap / Geoapify) |
| **Google Places (New)** | `src/lib/geo/providers/googlePlacesProvider.ts` | **Fully Implemented** | **Dormant (Missing API Key)** | Text search, places autocomplete, formatted addresses | Yes: Google Places attribution policy |

---

## 3. ACTUAL RUNTIME REQUEST-FLOW DIAGRAM

The diagram below maps the actual verified runtime execution paths observed during testing:

```mermaid
sequenceDiagram
    autonumber
    actor Client as Frontend (search.html / map.html)
    participant API as Next.js API (/api/geo/*)
    participant Cache as GeoTtlCache (In-Memory Map)
    participant GeoIndex as src/lib/geo/index.ts (getGeoProvider)
    participant OpenTravel as OpenTravelGeoProvider
    participant Photon as Photon Geocoder (:komoot)
    participant OpenMeteo as Open-Meteo Geocoding
    participant Wikidata as Wikidata SPARQL Endpoint
    participant WikiAPI as Wikipedia & Commons API

    Client->>API: GET /api/geo/discover?lat=14.5479&lng=74.3188&category=beach&radiusKm=20
    API->>Cache: Check key `discover:v2:opentravel:beach:popularity:20:...`
    alt Cache Hit
        Cache-->>API: Return cached JSON payload (< 1ms)
    else Cache Miss
        API->>GeoIndex: getGeoProvider() -> returns OpenTravelGeoProvider
        GeoIndex->>OpenTravel: discoverPlaces(options)
        
        par Concurrent Queries (Bounded Timeouts)
            OpenTravel->>Wikidata: SPARQL query for tourist POIs within radius (timeout: 6.5s)
            OpenTravel->>Photon: OSM POI query by category osm_tags (timeout: 5.5s)
            OpenTravel->>WikiAPI: Wikipedia GeoSearch nearby landmarks (timeout: 6.0s)
        end

        Wikidata-->>OpenTravel: Returns landmarks with sitelinks & Commons thumb
        Photon-->>OpenTravel: Returns beaches/POIs with OSM properties
        WikiAPI-->>OpenTravel: Returns landmark titles, extracts & PageImages

        OpenTravel->>OpenTravel: Merge, deduplicate by normalized name (~150m coords)
        OpenTravel->>OpenTravel: Filter commercial entities (hotels/restaurants filtered from general sights)
        OpenTravel->>OpenTravel: Sort by popularity sitelinks & distance
        OpenTravel-->>GeoIndex: NormalizedPlace[] (items: 6, totalEstimate: 7)

        GeoIndex->>WikiAPI: enrichPlacesWithPrimaryImages (concurrency: 2)
        WikiAPI-->>GeoIndex: Lead photo URLs with attribution metadata
        GeoIndex->>Cache: set(cacheKey, result, 10 min TTL)
        GeoIndex-->>API: Enriched GeoDiscoverResult
    end
    API-->>Client: 200 OK (JSON with places, coordinates, photos, attributions)
```

---

## 4. PROVIDER PRIORITY & FALLBACK DIAGRAM

```mermaid
flowchart TD
    Start["Incoming Geographic Search Request"] --> EnvCheck{"Evaluate getGeoProvider()"}

    EnvCheck -- "GEO_PROVIDER='google' & GOOGLE_PLACES_API_KEY set" --> GoogleProv["GooglePlacesGeoProvider\n(No local response caching per terms)"]
    EnvCheck -- "GEO_PROVIDER='geoapify' & GEOAPIFY_API_KEY set" --> GeoapifyProv["GeoapifyGeoProvider\n(Cached in GeoTtlCache)"]
    EnvCheck -- "Default / Keys Missing" --> OpenTravelProv["OpenTravelGeoProvider\n(Zero-Key Open Stack)"]

    subgraph OpenTravelInternals ["OpenTravel Multi-Tier Fallback"]
        direction TB
        OpenTravelProv --> RequestType{"Request Type?"}
        
        RequestType -- "Autocomplete" --> ParallelAuto["Parallel Fetch (1800ms abort limit):\n1. Photon komoot.io\n2. Open-Meteo geocoding"]
        ParallelAuto --> AutoCheck{"Results > 0?"}
        AutoCheck -- Yes --> RankAuto["rankAutocompletePlaces()\n(Exact > Prefix > Prominence)"]
        AutoCheck -- No --> OfflineFallback["country-state-city Directory\n(Offline 250 ISO countries)"]
        OfflineFallback --> RankAuto

        RequestType -- "Full Search" --> PhotonSearch["Photon Search (6500ms)"]
        PhotonSearch --> SearchCheck{"Results < 4?"}
        SearchCheck -- Yes --> OpenMeteoSearch["Open-Meteo Fallback (5000ms)"]
        SearchCheck -- No --> DedupeSearch["Deduplicate & Normalize"]
        OpenMeteoSearch --> DedupeSearch
        DedupeSearch --> ImgEnrich["Enrich with Photos\n(Wikipedia -> Commons -> Openverse)"]

        RequestType -- "Discover Attractions" --> TriGather["Parallel Aggregation:\n1. Wikidata SPARQL (heritage & sitelinks)\n2. Photon POI osm_tags\n3. Wikipedia GeoSearch & Extracts"]
        TriGather --> TriMerge["Deduplicate, Filter Commercial Entities,\nSort by Popularity / Distance"]
        TriMerge --> ImgEnrich
    end
```

---

## 5. ENVIRONMENT-VARIABLE STATUS

Audited via safe programmatic inspection (runtime verification without printing values):

| Variable Name | Environment Status | Runtime Implication |
| :--- | :--- | :--- |
| `GEO_PROVIDER` | **MISSING** (Defaults to `"auto"`) | Engine evaluates key presence to select provider. |
| `GEOAPIFY_API_KEY` | **MISSING** | Geoapify provider is not initialized; skipped in `auto` mode. |
| `GOOGLE_PLACES_API_KEY` | **MISSING** | Google Places provider is not initialized; skipped. |
| `GEMINI_API_KEY` | **MISSING** | Generative AI features remain on rule-based client engine. |
| `DATABASE_URL` | **PRESENT** | Supabase PostgreSQL transaction pooler connected (port 6543). |
| `DIRECT_URL` | **PRESENT** | Direct database session pooler connected (port 5432). |
| `SESSION_SECRET` | **PRESENT** | HMAC-SHA256 session token hashing operational. |

---

## 6. SEARCH LATENCY & CACHE RESULTS

The table below reflects **actual live network measurements** gathered during the audit suite execution:

| Test Query & Target | Operation | Uncached Latency | Cached Latency | Cache Speedup | Live Result Summary |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Gokarna, Karnataka** | Autocomplete | 1,212.5 ms | **0.1 ms** | ~12,100x | Top hit: `"Gokarna"` (Cat: city, 14.5440°N, 74.3184°E) |
| **Gokarna, Karnataka** | Full Search | 13,692.5 ms | **0.1 ms** | ~136,900x | Top hit: `"Gokarna"` with verified Wikimedia Commons photo |
| **Gokarna, Karnataka** | Discover (Beach, 20km) | 12,876.3 ms | **0.1 ms** | ~128,700x | 6 places (Mahabaleshwar Temple, Gokarna Beach, Kudle Beach) |
| **Bengaluru, India** | Autocomplete | 790.1 ms | **0.1 ms** | ~7,900x | Top hit: `"Bengaluru"` (Cat: city, 12.9768°N, 77.5901°E) |
| **Bengaluru, India** | Full Search | 18,809.3 ms | **0.1 ms** | ~188,000x | Top hit: `"Bengaluru, Karnataka, India"` with Wikimedia photo |
| **Bengaluru, India** | Discover (Popular, 20km) | 8,676.5 ms | **0.1 ms** | ~86,700x | 17 places (Kanteerava Stadium, Visvesvaraya Museum, Cubbon Park) |
| **Paris, France** | Autocomplete (`FR`) | 1,846.4 ms | 1,189.2 ms | — | 0 items (1800ms abort timeout tripped before server responded) |
| **Paris, France** | Full Search | 5,627.2 ms | **0.1 ms** | ~56,200x | Top hit: `"Paris, Île-de-France, France"` with Wikipedia photo |
| **Paris, France** | Discover (Attraction, 10km)| 6,514.4 ms | **0.1 ms** | ~65,100x | 29 places (Paris Commune, Second French Empire, historic sites) |
| **Kyoto, Japan** | Autocomplete (`JP`) | 1,814.2 ms | 1,401.9 ms | — | 0 items (1800ms abort timeout tripped on remote latency) |
| **Kyoto, Japan** | Full Search | 3,731.1 ms | **0.1 ms** | ~37,300x | Top hit: `"Kyoto, Kyoto Prefecture, Japan"` with Wikipedia photo |
| **Kyoto, Japan** | Discover (Historical, 10km)| 3,829.4 ms | **0.1 ms** | ~38,200x | 8 places (Kyoto Imperial Palace: Pop 33, Nijō Castle: Pop 29) |
| **Beach: Om Beach** | Autocomplete | 939.1 ms | **0.1 ms** | ~9,390x | Top hit: `"Om Beach (Gokarna)"` (Cat: beach, 14.5191°N, 74.3254°E)|
| **Beach: Om Beach** | Full Search | 39,632.9 ms | **0.1 ms** | ~396,300x | Top hit: `"Om Beach"` with Wikimedia Commons photo |
| **Beach: Om Beach** | Discover (Beach, 15km) | 2,400.9 ms | **0.1 ms** | ~24,000x | 1 verified beach (Om Beach with photo attribution `"Axis of eran"`)|
| **Waterfall: Jog Falls** | Autocomplete | 1,147.6 ms | **0.1 ms** | ~11,470x | Top hit: `"Jog Falls (Kargal)"` (Cat: waterfall, 14.2293°N, 74.8123°E)|
| **Waterfall: Jog Falls** | Full Search | 43,405.5 ms | **0.2 ms** | ~217,000x | Top hit: `"Jog Falls, Kargal, Karnataka, India"` with Wikipedia photo |
| **Waterfall: Jog Falls** | Discover (Waterfall, 30km)| 6,512.1 ms | 6,507.3 ms | — | 0 items returned by Wikidata/Photon within 30km radius |

---

## 7. DATA QUALITY & DUPLICATE-RESULT ANALYSIS

### 1. Data Attribution Mapping by Field
The table below identifies which provider supplies each data attribute at runtime:

| Data Field | Primary Runtime Source | Secondary / Fallback Source | Fallback Behavior |
| :--- | :--- | :--- | :--- |
| **Place Name** | Wikidata label / Photon `properties.name` | Open-Meteo `results[].name` | Normalized to clean string |
| **Latitude & Longitude** | Wikidata `wktLiteral` / Photon geometry | Open-Meteo coordinates | Rounded to 5 decimal places |
| **Description** | Wikipedia `extract` (1-2 sentences) | Computed distance template | e.g. `"Landmark located 1.6 km from center."` |
| **Popularity Score** | Wikidata `wikibase:sitelinks` count | Wikipedia image presence (score: 5 vs 2)| Integer used for sorting |
| **Photos & Thumbnails** | Wikipedia `thumbnail.source` | Wikimedia Commons -> Openverse | Normalized 800-900px URLs |
| **Formatted Address** | Photon structured parts (`state, country`) | Synthetic hierarchy string | `"[Name], [City/State], [Country]"` |
| **Category & Kind** | Rule-based classifier (`classifyTouristCategory`)| Photon `osm_key` / `osm_value` | `"beach"`, `"waterfall"`, `"historical"`, etc. |
| **Map URL** | OpenStreetMap direct URL generator | Static OSM coordinate link | `https://www.openstreetmap.org/?mlat=...` |

### 2. Duplicate Detection Mechanism
The engine uses **two layers of deduplication**:
- **Autocomplete & Search:** Unique key formed by `normalizedName|latitude.toFixed(2)|longitude.toFixed(2)`. Matches within ~1.1 km sharing identical names are collapsed into a single entry.
- **Attraction Discovery (`discoverPlaces`):** Alphanumeric name normalization (`name.toLowerCase().replace(/[^a-z0-9]/g, "")`). When a duplicate name is encountered from a second provider (e.g. Photon after Wikidata), the system preserves the existing record while merging in higher-quality photos or higher popularity sitelinks.

### 3. Commercial Entity Filtering
To prevent hotels, cafes, and auto garages from polluting attraction results, `isNonTouristBusiness()` in `openTravelProvider.ts` evaluates:
- OSM keys: `shop`, `office`, `craft`, `healthcare`, `finance`.
- OSM values: `hotel`, `hostel`, `motel`, `restaurant`, `cafe`, `fast_food`, `atm`, `bank`, `pharmacy`, `school`.
- Name regex: Detects 45+ commercial words (`resort`, `dhaba`, `cabs`, `car rental`, `petrol`, `saloon`, `spa`).
- Commercial places are strictly quarantined and only appear when the user explicitly queries the `"food"` or `"lodging"` categories.

---

## 8. LICENSING & ATTRIBUTION REQUIREMENTS

Because TripPlanner 2.0 leverages open public APIs in its active configuration, strict adherence to licensing terms is enforced in the code:

1. **OpenStreetMap Data (via Photon & Open-Meteo):**
   - **License:** Open Database License (ODbL) 1.0.
   - **Requirement:** Must display "© OpenStreetMap contributors" with a link to `https://www.openstreetmap.org/copyright`.
   - **Compliance:** Verified. All places generate valid OSM links (`mapUrl`), and map cards credit OSM.

2. **Wikidata:**
   - **License:** Creative Commons CC0 1.0 Universal (Public Domain Dedication).
   - **Requirement:** Attribution is not legally required under CC0, but good practice.
   - **Compliance:** Code marks `imageAttribution: "Wikimedia Commons (Wikidata)"`.

3. **Wikipedia & Wikimedia Commons Images:**
   - **License:** CC BY-SA 3.0 / 4.0, CC BY 2.0, or Public Domain.
   - **Requirement:** Must attribute author/creator, link to license, and provide source URL.
   - **Compliance:** Verified. `DestinationPhoto` model carries `attribution`, `license`, `licenseUrl`, and `sourceUrl`, and these are passed to frontend cards.

4. **Google Maps Platform (When Activated):**
   - **Terms:** Customer may not pre-fetch, index, store, or cache content (except Place IDs up to 30 days).
   - **Compliance:** Verified in code. `GooglePlacesGeoProvider.cacheable` is hard-coded to **`false`**, and caching is completely bypassed when Google is active.

---

## 9. SECURITY, RATE-LIMIT & API COST RISKS

| Risk Category | Severity | Detailed Description & Current Safeguards | Mitigation Recommendation |
| :--- | :--- | :--- | :--- |
| **Upstream 429 Rate Limits (Wikimedia)** | **MEDIUM** | MediaWiki API imposes strict request-per-second limits on anonymous User-Agents. Current code implements `acquireHostSlot` with a 130ms lock and exponential backoff retry. | Implement server-side persistent caching (Redis / KV) so image calls are not repeated across restarts. |
| **Photon Public Server Uptime** | **MEDIUM** | `photon.komoot.io` is a free public geocoding service without SLA. It occasionally times out (>1800ms) during traffic spikes. | Increase autocomplete timeout from 1800ms to 2500ms and add local country/city prefix matching ahead of Photon. |
| **Unbounded Query Parameters** | **LOW** | Malicious users could request extreme radiuses or offsets. Current code guards this via Zod schemas (`geoDiscoverQuerySchema`) clamping radius to max 50km and limit to max 30. | Retain current strict Zod validation. |
| **API Costs (Future Google / Geoapify)** | **LOW** | If commercial keys are added without caching, Google Places ($17–$32 per 1,000 queries) could generate significant bills under high traffic. | Maintain `Geoapify` with 24-hr cache as the preferred cost-effective commercial layer ($0.001/call). |
| **Secret Leakage** | **LOW (Clean)** | Zero keys are exposed to client JavaScript. API keys are consumed strictly on the server in Next.js route handlers. | Maintain current architecture. |

---

## 10. RECOMMENDED ARCHITECTURE & PRIORITIZED IMPROVEMENTS

```mermaid
graph TD
    subgraph Current ["Current Architecture (Verified Working)"]
        A[Client] --> B["Next.js Route Handlers"]
        B --> C["In-Memory Map Cache (GeoTtlCache)"]
        C --> D["OpenTravelGeoProvider"]
        D --> E["Photon (Geocoding)"]
        D --> F["Open-Meteo (Geocoding Fallback)"]
        D --> G["Wikidata SPARQL (Attractions)"]
        D --> H["Wikipedia & Commons (Images)"]
    end

    subgraph Proposed ["Target Architecture Improvements"]
        I["Local Indexed Prefix Cache\n(Pre-indexed 5,000 Major Cities)"]
        J["Persistent Shared Cache\n(Redis / Vercel KV, 24h TTL)"]
        K["Optimized Photo Resolution\n(Prefetch lead thumbs concurrently with Wikidata)"]
    end

    B -.-> I
    C -.-> J
    D -.-> K
```

### Prioritized Action Plan

1. **Fix Autocomplete Timeout for Overseas Destinations (Priority 1):**
   - *Problem:* 1800ms abort limit is slightly too aggressive for remote queries (e.g. Paris, Kyoto).
   - *Fix:* Increase autocomplete timeout to **2500ms** and evaluate local offline cities (`country-state-city`) concurrently with Photon rather than only on zero results.

2. **Parallelize Image Resolution in Full Search (Priority 2):**
   - *Problem:* Full search uncached queries for destinations like Om Beach and Jog Falls took 39s–43s due to sequential provider attempts.
   - *Fix:* Run `WikipediaImageProvider` and `WikimediaCommonsProvider` in parallel via `Promise.any()` or `Promise.allSettled()`, cutting photo resolution latency by over 60%.

3. **Persistent Response Cache for Production Deployments (Priority 3):**
   - *Problem:* The current `GeoTtlCache` is an in-memory `Map`. When running in multi-instance serverless environments (e.g. Vercel), cache hits only occur on the same container instance.
   - *Fix:* Connect an Upstash Redis or Vercel KV store with a 24-hour TTL for discovery payloads.

---
*Audit completed and certified by Antigravity Engineering.*
