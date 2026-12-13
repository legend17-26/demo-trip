const USER_AGENT =
  "TripPlannerApp/2.0 (https://tripplanner.local; contact@tripplanner.local)";

const hostLocks = new Map<string, Promise<void>>();
const hostLastCall = new Map<string, number>();

async function acquireHostSlot(host: string, minGapMs = 130): Promise<void> {
  const prev = hostLocks.get(host) || Promise.resolve();
  let release!: () => void;
  const next = new Promise<void>((res) => {
    release = res;
  });
  hostLocks.set(host, prev.then(() => next));

  await prev;
  const last = hostLastCall.get(host) || 0;
  const waitMs = Math.max(0, minGapMs - (Date.now() - last));
  if (waitMs > 0) {
    await new Promise((r) => setTimeout(r, waitMs));
  }
  hostLastCall.set(host, Date.now());
  release();
}

export async function fetchImageApiJson<T>(
  url: string,
  timeoutMs = 3800
): Promise<{ data: T | null; rateLimited: boolean }> {
  const host = new URL(url).hostname;

  for (let attempt = 0; attempt < 2; attempt++) {
    await acquireHostSlot(host, 120);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "application/json",
        },
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (res.status === 429) {
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 400));
          continue;
        }
        return { data: null, rateLimited: true };
      }

      if (!res.ok) {
        return { data: null, rateLimited: false };
      }

      const text = await res.text();
      if (text.startsWith("You are making too many requests")) {
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 400));
          continue;
        }
        return { data: null, rateLimited: true };
      }

      return { data: JSON.parse(text) as T, rateLimited: false };
    } catch {
      clearTimeout(timer);
      // Do not double-wait on network timeouts; fail fast so other providers can serve
      return { data: null, rateLimited: false };
    }
  }

  return { data: null, rateLimited: false };
}
