# TripPlanner 2.0 – Image Discovery & Enrichment Architecture Audit

**Date:** November 22, 2026  
**Auditor:** Senior Full-Stack Engineer & Image Systems Specialist  
**System:** TripPlanner 2.0 Image Discovery Pipeline (`src/lib/images`, `src/lib/geo`, `js/destinations.js`)  
**Status:** **PHASE 1 COMPLETE – ARCHITECTURE AUDITED**

---

## 1. Executive Summary

In the TripPlanner Destinations explorer (`search.html`), many local and regional tourist spots (e.g., *Dr. Rajkumar Park, Anekal*, *Muthyala Maduvu, Anekal*, *VBHC Vaibhava Park, Anekal*) fail to display photographs, instead rendering a prominent gray error block reading:
> **"Photo unavailable – No verified image found for [place]"**

This audit investigated the end-to-end image enrichment architecture across backend services, external APIs, relevance heuristics, caching, and frontend DOM rendering to determine the exact root causes of missing images and formulate a robust, multi-provider remediation strategy.

---

## 2. Existing System Architecture & Implementation Files

| Component | File Path | Primary Responsibility |
| :--- | :--- | :--- |
| **Pipeline Orchestrator** | [src/lib/images/index.ts](file:///C:/Users/ADMIN/Downloads/Hustle/trip%20planner/src/lib/images/index.ts) | Coordinates provider sequence, in-memory TTL caching, and batch enrichment. |
| **Data Types & Contracts** | [src/lib/images/types.ts](file:///C:/Users/ADMIN/Downloads/Hustle/trip%20planner/src/lib/images/types.ts) | Defines `DestinationPhoto`, `DestinationImageQuery`, and `DestinationImageResult`. |
| **HTTP & Rate Limiting** | [src/lib/images/httpClient.ts](file:///C:/Users/ADMIN/Downloads/Hustle/trip%20planner/src/lib/images/httpClient.ts) | Enforces 130ms per-host rate limiting, User-Agent headers, 7s timeouts, 429 retry. |
| **Relevance & Validation** | [src/lib/images/relevance.ts](file:///C:/Users/ADMIN/Downloads/Hustle/trip%20planner/src/lib/images/relevance.ts) | Token normalization, stop words, file/MIME filtering, and destination evidence checks. |
| **Wikipedia Provider** | [src/lib/images/providers/wikipediaImageProvider.ts](file:///C:/Users/ADMIN/Downloads/Hustle/trip%20planner/src/lib/images/providers/wikipediaImageProvider.ts) | Queries MediaWiki Action API (`prop=pageimages|coordinates|extracts`). |
| **Wikimedia Commons** | [src/lib/images/providers/wikimediaCommonsProvider.ts](file:///C:/Users/ADMIN/Downloads/Hustle/trip%20planner/src/lib/images/providers/wikimediaCommonsProvider.ts) | Generator searches on Commons namespace 6 (Files) + coordinate geosearch. |
| **Openverse Provider** | [src/lib/images/providers/openverseProvider.ts](file:///C:/Users/ADMIN/Downloads/Hustle/trip%20planner/src/lib/images/providers/openverseProvider.ts) | Queries Openverse REST API v1 for CC-licensed photography. |
| **Geo API Discovery Route** | [src/app/api/geo/discover/route.ts](file:///C:/Users/ADMIN/Downloads/Hustle/trip%20planner/src/app/api/geo/discover/route.ts) | Calls `discoverGlobalPlaces()` which enriches raw places with images. |
| **Geo Images API Route** | [src/app/api/geo/images/route.ts](file:///C:/Users/ADMIN/Downloads/Hustle/trip%20planner/src/app/api/geo/images/route.ts) | Dedicated multi-photo gallery resolver for modals. |
| **Frontend Renderer** | [js/destinations.js](file:///C:/Users/ADMIN/Downloads/Hustle/trip%20planner/js/destinations.js) | Builds card DOM nodes and `buildMediaFallbackNode()` error display. |
| **Card Styling** | [search.html](file:///C:/Users/ADMIN/Downloads/Hustle/trip%20planner/search.html) | Inline CSS for `.dest-card-media` and `.dest-card-placeholder-visual`. |

---

## 3. Data Flow: How Geoapify Passes Data to Image Discovery

```
[User searches / filters in search.html]
                  │
                  ▼
         GET /api/geo/discover
                  │
                  ▼
      GeoapifyGeoProvider.discoverPlaces()
         (Returns NormalizedPlace[]:
          name, city, region, country,
          latitude, longitude, category)
                  │
                  ▼
      enrichPlacesWithPrimaryImages(places, 2)
                  │
                  ▼
      resolveDestinationImages({
        placeName: p.name,
        city: p.city,
        region: p.region,
        country: p.country,
        countryCode: p.countryCode,
        latitude: p.latitude,
        longitude: p.longitude,
        limit: 1
      })
```

### Key Observation in the Data Flow:
The `p.category` (e.g. `attraction`, `nature`, `historical`, `religious`, `beach`, `food`) and `p.subcategory` are completely **dropped** when constructing `DestinationImageQuery`! Neither the image resolver nor the providers receive category context to assist query formulation or fallback selection.

---

## 4. Root Cause Analysis: Why Image Searches Return No Verified Images

Detailed diagnostic probe scripts were executed against real-world test destinations (*Muthyala Maduvu*, *Dr. Rajkumar Park*, *VBHC Vaibhava Park*, *Om Beach*, *Jog Falls*). The results revealed six primary failure vectors:

### A. Over-Specified, Rigid Concatenated Search Queries
In [src/lib/images/providers/wikimediaCommonsProvider.ts](file:///C:/Users/ADMIN/Downloads/Hustle/trip%20planner/src/lib/images/providers/wikimediaCommonsProvider.ts#L138-L143):
```typescript
const contextParts = [query.placeName, query.city, query.country].filter(Boolean);
// gsrsearch = "Muthyala Maduvu Anekal India"
```
Wikimedia Commons search matches against file names, media descriptions, and categories. 
- Photographs on Wikimedia Commons are titled `File:Muthyalamaduvu1.jpg` and `File:Muthyalamaduvu2.jpg`.
- Their descriptions do not contain the tokens "Anekal" or "India".
- Because the query demanded all three terms (`Muthyala Maduvu Anekal India`), Commons returned **0 results**.
- When queried simply for `"Muthyala Maduvu"`, Commons immediately returns **3 verified photographs**.

### B. Lack of Alternative Spellings & Spacing Normalization
Indian and international place names frequently have joined vs. separated variants:
- `Muthyala Maduvu` vs `Muthyalamaduvu`
- `Jog Falls` vs `Joga Falls` vs `Gerusoppa Falls`
- `Dr. Rajkumar Park` vs `Rajkumar Park` vs `Dr. Rajkumar Children Park`
Currently, no alias or alternate query generation exists. If the provider query string does not match the exact title on Wikipedia/Commons, discovery yields zero hits.

### C. Overly Aggressive Provider Cooldown (Cascading Outage)
In [src/lib/images/index.ts](file:///C:/Users/ADMIN/Downloads/Hustle/trip%20planner/src/lib/images/index.ts#L16):
```typescript
const PROVIDER_COOLDOWN_MS = 2 * 60 * 1000; // 2 minutes!
// If 1 place query triggers a 429 or timeout on Commons:
providerFailureCooldowns.set(provider.name, Date.now() + PROVIDER_COOLDOWN_MS);
```
When a batch of 12 destination cards is enriched, if place #1 causes a transient network hiccup or rate limit on Wikimedia Commons, the provider is **banned for 2 full minutes for all remaining 11 cards**, instantly starving the entire page of images!

### D. Hyper-Local Entities Without Dedicated Global Articles
Certain attractions discovered by Geoapify represent local community landmarks (such as neighborhood parks or residential society grounds, e.g. *Dr. Rajkumar Park* or *VBHC Vaibhava Park* in Anekal).
- Wikipedia does not have standalone articles for these minor local parks.
- Wikimedia Commons does not have community contributions for private township parks.
- In these cases, genuine photographs simply do not exist on open Wikimedia or Openverse repositories.

### E. Openverse API Query Construction & Rate Constraints
In [src/lib/images/providers/openverseProvider.ts](file:///C:/Users/ADMIN/Downloads/Hustle/trip%20planner/src/lib/images/providers/openverseProvider.ts#L34):
- Openverse queries concatenating `placeName + city + country` frequently return 0 items because CC image tags rarely include the full hierarchical administrative hierarchy.
- Openverse requires a fallback strategy with progressive relaxation (`placeName`, `placeName + city`).

### F. Missing Pexels Provider
TripPlanner currently has zero commercial stock / CC0 provider integration. When Wikipedia and Wikimedia Commons have no coverage for a destination or its surroundings, there is no high-quality, server-side photography fallback.

---

## 5. Frontend Presentation Audit

In [js/destinations.js](file:///C:/Users/ADMIN/Downloads/Hustle/trip%20planner/js/destinations.js#L2300-L2320):
```javascript
function buildMediaFallbackNode(place) {
    const wrap = document.createElement('div');
    wrap.className = 'dest-card-placeholder-visual';
    // Renders a giant gray rectangle:
    // [Crossed-out Camera Icon]
    // "Photo unavailable"
    // "No verified image found for Dr. Rajkumar Park"
}
```

### Deficiencies in Frontend UI:
1. **Perception of System Failure:** The bold "Photo unavailable – No verified image found" communicates an error rather than an informative destination card.
2. **Missing Atmospheric Imagery:** Modern travel platforms (e.g. Airbnb, Booking.com, Google Travel) render elegant, category-tailored visual backdrops (e.g. scenic stylized nature gradients, heritage silhouettes, coastal wave patterns) with the destination title overlaid.
3. **No Badging Distinction:** Users cannot distinguish between an authentic verified photograph vs. a curated category illustration.
4. **Broken Image Recovery:** While an `onerror` handler exists in `destinations.js`, it only retries once with `?retry=1` and then dumps the same broken gray box.

---

## 6. Comprehensive Remediation Plan

```
┌─────────────────────────────────────────────────────────────────────────┐
│                          PHASED UPGRADE PLAN                            │
├─────────────────────────────────────────────────────────────────────────┤
│ Phase 2: Smart Location-Aware Query Generator                           │
│  - Multi-tier query relaxation (Exact, Alias/Normalized, Place+City,   │
│    Place+State, Exonym variants, Category context).                     │
│  - Preserve coordinates for geosearch.                                  │
├─────────────────────────────────────────────────────────────────────────┤
│ Phase 3: Multi-Provider Discovery & Pexels Integration                  │
│  - Wikimedia Commons (relaxed query tiers + geosearch)                  │
│  - Wikipedia PageImages (relaxed query tiers + extracts)                │
│  - Openverse API (relaxed query tiers)                                  │
│  - Pexels API provider (server-side, activated if PEXELS_API_KEY set)   │
│  - Shorten provider cooldown from 120s to 15s to prevent cascading     │
│    outages across cards.                                                │
├─────────────────────────────────────────────────────────────────────────┤
│ Phase 4: Relevance Scoring & Validation Heuristics                      │
│  - Multi-factor score (title match, category match, geo proximity).     │
│  - Distinguish genuine photographs from category illustrations.         │
│  - Strict license & attribution extraction.                             │
├─────────────────────────────────────────────────────────────────────────┤
│ Phase 5: Modern Frontend Card Experience                                │
│  - Lazy-loaded genuine images with shimmer placeholder.                 │
│  - Beautiful category-themed SVG/gradient illustrations for cards       │
│    without open photographs (Nature, Heritage, Beach, Food, Park, etc.) │
│  - Elegant pill badging ("Verified Photo" vs "Destination Highlight")   │
│  - Seamless onerror fallback transition.                                │
├─────────────────────────────────────────────────────────────────────────┤
│ Phase 6: In-Flight Deduplication & High-Performance Caching             │
│  - Promise-based in-flight request deduplication.                       │
│  - 30-minute positive cache, 3-minute negative cache.                   │
│  - Non-blocking parallel provider lookups.                              │
├─────────────────────────────────────────────────────────────────────────┤
│ Phase 7: Verification Across All Target Locations                       │
│  - Anekal, Gokarna, Jog Falls, Bengaluru, Mysuru, Paris, Tokyo, Kyoto.  │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 7. Next Step

Proceed directly to **Phase 2 & Phase 3**: Implement the smart query generator and provider enhancements, followed by frontend UI upgrades and comprehensive test verification.
