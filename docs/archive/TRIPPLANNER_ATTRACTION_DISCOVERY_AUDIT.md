# TripPlanner 2.0 – Worldwide Tourist Attraction Discovery Audit & Architecture Plan

**Phase 1 Deliverable (Pre-Modification Audit)**  
**Date:** 2026-11-11

---

## 1. Detailed Root-Cause Diagnosis

Inspection and live API probes across `src/lib/geo/`, `src/lib/images/`, `src/app/api/geo/`, `public/search.html`, and `public/js/destinations.js` identified five root causes explaining why commercial businesses appeared and tourist attractions were omitted or lacked photographs:

1. **Unfiltered Photon String Search Injects Hotels, Restaurants & Taxis (`src/lib/geo/providers/openTravelProvider.ts`):**
   - `discoverPlaces()` supplemented Wikipedia results using free-text Photon queries (`"tourist attraction Gokarna"`, `"landmark Gokarna"`, `"museum"`, `"restaurant"`, `"hotel"`) **without passing Photon `osm_tag` tourist filters** and **without excluding commercial `osm_key`/`osm_value` categories** (`tourism=hotel/hostel/guest_house/motel`, `amenity=restaurant/cafe/taxi/fuel/bank/hospital/school`, `shop=*`).
   - Photon matches substrings indiscriminately, so lodges named after attractions (e.g., *"Om Beach Resort"*, *"Gokarna Guest House"*) and local transport/businesses outranked actual beaches, temples, and monuments.

2. **Small Wikipedia Geosearch Radius & Administrative Noise (`openTravelProvider.ts`):**
   - Live probe around Gokarna (`14.5479, 74.3188`, `radius=10km`) returned **11** Wikipedia articles—8 of which were nearby gram-panchayat villages or schools (*Torke*, *Devarbhavi*, *Adigon*, *Anandashram High School*). Because `openTravelProvider.ts` lacked an administrative/school exclusion gate and used only `10km`, distant landmarks such as **Mirjan Fort** (~20km SE) were missed while village/school articles slipped into attraction lists.

3. **Lack of Structured Attraction & Popularity Sources (Wikidata SPARQL + Tagged Photon Queries):**
   - Public Overpass (`overpass-api.de`) timed out (`504` / `37.4s`) under multi-tag regex scans across 25km and is unsuitable for interactive autocomplete/discovery latencies.
   - By contrast, live probes verified two fast, structured, free datasets:
     - **Wikidata SPARQL (`query.wikidata.org/sparql`)** returned typed attractions around Gokarna (**Mahabaleshwar Temple**, **Mirjan Fort**) complete with `wikibase:sitelinks` (real non-fabricated popularity score) and `wdt:P18` Wikimedia Commons photographs.
     - **Photon `osm_tag`-filtered queries** returned **Om Beach**, **Kudle Beach**, **Half Moon Beach**, **Paradise Beach**, and **Gokarna Beach** in **459ms** with exact `[natural:beach]` coordinates and zero hotels or restaurants.

4. **"Photo Unavailable" Inflation From Non-Attraction Results & Strict Token Gaps (`src/lib/images/`):**
   - Non-tourist entries (villages, guest houses, schools, bus stands) naturally lack verified photography, inflating `"Photo unavailable"` counts.
   - Real attractions such as coastal beaches (e.g., *Kudle Beach*, *Half Moon Beach*) often lack standalone Wikipedia articles yet appear in **Wikimedia Commons**, **Wikidata P18**, or **Openverse** when queried with explicit geographic context (`"Om Beach Gokarna India"`).
   - Additionally, search card image lookups only checked exact `limit: 1` article titles instead of tapping Wikimedia Commons attraction photos (`3–8` verified gallery photos per attraction).

5. **Limited Discovery Filters, Missing Attraction Detail View & Uncalculated Distances (`public/js/destinations.js`, `public/search.html`):**
   - Current discovery tabs only offered 8 coarse scopes (`all`, `popular`, `attraction`, `nature`, `beach`, `historical`, `food`, `lodging`) and omitted key tourist facets (*Mountains*, *Waterfalls*, *Religious Places*, *Museums*, *Adventure*, *Wildlife*, *Family Attractions*, *Hidden Gems*).
   - Results lacked real Haversine distance calculation (`distanceKm`), real popularity sorting (`popularityScore`), search-within-area filtering, and a dedicated **Attraction Detail Modal** combining multi-photo gallery, description, coordinates, map pin preview, nearby attractions, and **Assign to Itinerary Day** actions.

---

## 2. Multi-Phase Engineering Plan (Phases 1–9)

1. **Attraction Ranking, Classification & Commercial Filtering (`src/lib/geo/`):**
   - Add explicit exclusion lists for non-tourist OSM categories (`hotel`, `guest_house`, `hostel`, `motel`, `restaurant`, `cafe`, `fast_food`, `bar`, `taxi`, `bus_station`, `fuel`, `atm`, `bank`, `school`, `hospital`, `supermarket`) in all tourist attraction categories (`all`, `popular`, `historical`, `beach`, `nature`, `mountain`, `waterfall`, `religious`, `museum`, `adventure`, `wildlife`, `family`, `hidden_gem`), isolating dining & lodging strictly to explicit optional `food` / `lodging` channels.
   - Integrate **Wikidata SPARQL + Photon `osm_tag` attraction queries + filtered Wikipedia Geosearch** in `OpenTravelGeoProvider.discoverPlaces()`.
   - Calculate true Haversine `distanceKm` relative to the queried destination coordinates and support `sort=popularity | distance` (backed by real `wikibase:sitelinks` & attraction tier priority—zero fabricated star ratings).
2. **Enhanced Attraction Image Matching (`src/lib/images/`):**
   - Carry Wikidata `P18` direct Commons file URLs cleanly when available AND improve Wikimedia Commons / Wikipedia queries for named attractions + city + region + country so galleries return **3–8 verified photos** with full attribution & license metadata, keeping strict relevance protection for obscure villages (`Torke`).
3. **API Upgrades (`src/app/api/geo/discover`, `src/lib/validation/geoSchemas.ts`):**
   - Expand discovery categories to all 12 tourist categories + optional `food`/`lodging`, `radiusKm` (`1–50km`), within-area keyword filtering `q`, and `sort` (`popularity | distance`), returning `distanceKm` & `popularityScore`.
4. **Premium Explorer, Detail View & Multi-Day Itinerary Assignment (`public/search.html`, `public/js/destinations.js`, `public/planner.html`, `public/js/planner.js`, `public/map.html`, `public/js/map.js`):**
   - Render large attraction photography, category badges, distance badges (only when computed), photo counts, `Add to Trip`, `Save`, `Map`, and `View Photos`.
   - Clicking any attraction opens a rich **Attraction Detail Modal** with interactive photo gallery, description, coordinates, category, nearby attractions, mini Leaflet map pin, and direct **Assign to Trip Day** workflow.
5. **Strict Preservation & Verification (Phases 8–9):**
   - Zero changes to `prisma/schema.prisma`, DB migrations, auth/session routes, budget, or expense logic.
   - Verify all 7 continent benchmarks + small villages, `npx tsc --noEmit`, `npx next build`, `npm run test:geo`, `npm run test:frontend`, and all existing backend regression suites.
