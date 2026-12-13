import { GeoTtlCache } from "@/lib/geo/cache";
import { NormalizedPlace } from "@/lib/geo/types";
import { OpenverseProvider } from "@/lib/images/providers/openverseProvider";
import { PexelsProvider } from "@/lib/images/providers/pexelsProvider";
import { WikimediaCommonsProvider } from "@/lib/images/providers/wikimediaCommonsProvider";
import { WikipediaImageProvider } from "@/lib/images/providers/wikipediaImageProvider";
import { deduplicatePhotos } from "@/lib/images/relevance";
import {
  DestinationImageProvider,
  DestinationImageQuery,
  DestinationImageResult,
  DestinationPhoto,
} from "@/lib/images/types";

const IMAGE_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes for valid results
const EMPTY_CACHE_TTL_MS = 3 * 60 * 1000;  // 3 minutes for empty results
const PROVIDER_COOLDOWN_MS = 15 * 1000;    // 15 seconds cooldown on transient rate limit

const destinationImageCache = new GeoTtlCache<DestinationImageResult>(800, IMAGE_CACHE_TTL_MS);
const inFlightRequests = new Map<string, Promise<DestinationImageResult>>();
const providerFailureCooldowns = new Map<string, number>();

function createProviders(): DestinationImageProvider[] {
  const list: DestinationImageProvider[] = [
    new WikimediaCommonsProvider(),
    new WikipediaImageProvider(),
    new OpenverseProvider(),
  ];

  const pexels = new PexelsProvider();
  if (pexels.isConfigured) {
    list.push(pexels);
  }

  return list;
}

const providers = createProviders();

function isProviderInCooldown(name: string): boolean {
  const until = providerFailureCooldowns.get(name);
  if (!until) return false;
  if (Date.now() > until) {
    providerFailureCooldowns.delete(name);
    return false;
  }
  return true;
}

function buildCacheKey(query: DestinationImageQuery, limit: number): string {
  return [
    query.placeName.trim().toLowerCase(),
    (query.city || "").trim().toLowerCase(),
    (query.region || "").trim().toLowerCase(),
    (query.country || "").trim().toLowerCase(),
    (query.countryCode || "").trim().toLowerCase(),
    (query.category || "").trim().toLowerCase(),
    typeof query.latitude === "number" ? query.latitude.toFixed(2) : "",
    typeof query.longitude === "number" ? query.longitude.toFixed(2) : "",
    String(limit),
  ].join("|");
}

/**
 * Fetches verified, attributed photographs for a destination.
 * Implements in-flight request deduplication, fast parallel primary lookups,
 * and graceful fallback chain across Wikimedia Commons, Wikipedia, Openverse, and Pexels.
 */
export async function resolveDestinationImages(
  query: DestinationImageQuery
): Promise<DestinationImageResult> {
  const limit = Math.min(12, Math.max(1, query.limit || 8));
  const key = buildCacheKey(query, limit);

  // 1. Check in-memory cache
  const cachedHit = destinationImageCache.get(key);
  if (cachedHit) {
    return { ...cachedHit, cached: true };
  }

  // 2. Prevent duplicate simultaneous in-flight requests for identical destinations
  const ongoing = inFlightRequests.get(key);
  if (ongoing) {
    return await ongoing;
  }

  const task = (async (): Promise<DestinationImageResult> => {
    const collected: DestinationPhoto[] = [];
    const providersUsed: string[] = [];

    // Parallel fast lookup for primary encyclopedic providers (Commons + Wikipedia)
    const primaryProviders = providers.slice(0, 2);
    const secondaryProviders = providers.slice(2);

    const primaryResults = await Promise.allSettled(
      primaryProviders.map(async (provider) => {
        if (isProviderInCooldown(provider.name)) return [];
        try {
          const batch = await provider.fetchImages(query, limit);
          providersUsed.push(provider.name);
          return batch;
        } catch (err) {
          console.warn(`[Images] Primary provider "${provider.name}" failed for "${query.placeName}":`, (err as Error).message);
          providerFailureCooldowns.set(provider.name, Date.now() + PROVIDER_COOLDOWN_MS);
          return [];
        }
      })
    );

    for (const res of primaryResults) {
      if (res.status === "fulfilled" && res.value.length > 0) {
        collected.push(...res.value);
      }
    }

    let deduped = deduplicatePhotos(collected, limit);

    // If more photos needed, query secondary providers within a bounded 3.5s budget
    if (deduped.length < limit && secondaryProviders.length > 0) {
      const secondaryDeadline = Date.now() + 3500;
      for (const provider of secondaryProviders) {
        if (isProviderInCooldown(provider.name)) continue;
        const remainingMs = secondaryDeadline - Date.now();
        if (remainingMs <= 300) break;

        try {
          const batch = await Promise.race([
            provider.fetchImages(query, limit - deduped.length),
            new Promise<DestinationPhoto[]>((resolve) => setTimeout(() => resolve([]), remainingMs)),
          ]);
          providersUsed.push(provider.name);
          if (batch.length > 0) {
            collected.push(...batch);
            deduped = deduplicatePhotos(collected, limit);
            if (deduped.length >= limit) break;
          }
        } catch (err) {
          console.warn(`[Images] Secondary provider "${provider.name}" failed for "${query.placeName}":`, (err as Error).message);
          providerFailureCooldowns.set(provider.name, Date.now() + PROVIDER_COOLDOWN_MS);
        }
      }
    }

    // Sort gallery photos by relevance score
    const gallery = deduplicatePhotos(collected, limit).sort(
      (a, b) => (b.relevanceScore || 0) - (a.relevanceScore || 0)
    );

    const result: DestinationImageResult = {
      query: { ...query, limit },
      primaryImage: gallery[0] || null,
      gallery,
      providersUsed: Array.from(new Set(providersUsed)),
      cached: false,
    };

    destinationImageCache.set(
      key,
      result,
      gallery.length > 0 ? IMAGE_CACHE_TTL_MS : EMPTY_CACHE_TTL_MS
    );

    return result;
  })();

  inFlightRequests.set(key, task);
  try {
    return await task;
  } finally {
    inFlightRequests.delete(key);
  }
}

/**
 * Enriches an array of geographic search/discovery places with verified primary photographs
 * in bounded parallel batches, preventing duplicate URLs across distinct destinations.
 */
export async function enrichPlacesWithPrimaryImages(
  places: NormalizedPlace[],
  maxConcurrency = 3
): Promise<NormalizedPlace[]> {
  if (!places || places.length === 0) return [];

  const usedUrls = new Set<string>();
  const enriched = [...places];

  // Record existing verified URLs first to prevent duplicates across cards
  for (const p of enriched) {
    if (p.imageUrl) {
      usedUrls.add(p.imageUrl.split("?")[0].toLowerCase());
    }
  }

  const pendingIndices = enriched
    .map((p, idx) => ({ p, idx }))
    .filter(({ p }) => !p.imageUrl);

  for (let i = 0; i < pendingIndices.length; i += maxConcurrency) {
    const chunk = pendingIndices.slice(i, i + maxConcurrency);
    await Promise.all(
      chunk.map(async ({ p, idx }) => {
        try {
          const imgRes = await resolveDestinationImages({
            placeName: p.name,
            city: p.city,
            region: p.region,
            country: p.country,
            countryCode: p.countryCode,
            category: p.category,
            subcategory: p.subcategory,
            latitude: p.latitude,
            longitude: p.longitude,
            limit: 1,
          });

          const uniquePhoto = imgRes.gallery.find(
            (photo) => !usedUrls.has(photo.thumbnailUrl.split("?")[0].toLowerCase())
          );

          if (uniquePhoto) {
            usedUrls.add(uniquePhoto.thumbnailUrl.split("?")[0].toLowerCase());
            enriched[idx] = {
              ...p,
              imageUrl: uniquePhoto.thumbnailUrl,
              imageAttribution: uniquePhoto.attribution,
              imageLicense: uniquePhoto.license,
              imageSource: uniquePhoto.source,
              imageSourceUrl: uniquePhoto.sourceUrl,
            };
          }
        } catch (err) {
          console.warn(`[Images] Failed to enrich place "${p.name}":`, (err as Error).message);
        }
      })
    );
  }

  return enriched;
}
