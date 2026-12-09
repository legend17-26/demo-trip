/**
 * Official hotel website URL validation for OpenStreetMap tags (`website`, `contact:website`).
 *
 * Security & integrity rules:
 * - Accept only safe HTTP or HTTPS URLs with a valid public hostname.
 * - Reject javascript:, data:, vbscript:, file:, mailto:, tel:, and other unsafe schemes.
 * - Reject search-engine URLs and map links masquerading as official websites.
 * - Never construct a URL from a hotel name.
 */

const BLOCKED_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^0\.0\.0\.0$/,
  /^\[?::1\]?$/,
  /(^|\.)google\.[a-z.]+$/i,
  /(^|\.)bing\.com$/i,
  /(^|\.)duckduckgo\.com$/i,
  /(^|\.)yahoo\.com$/i,
  /(^|\.)openstreetmap\.org$/i,
  /(^|\.)wikipedia\.org$/i,
  /(^|\.)wikidata\.org$/i,
];

const UNSAFE_SCHEME_REGEX = /^[a-z][a-z0-9+.-]*:/i;

export function validateOfficialWebsiteUrl(raw?: string | null): string | null {
  if (!raw || typeof raw !== "string") return null;

  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 512) return null;

  // Disallow embedded control characters or whitespace
  if (/[\s\u0000-\u001F\u007F]/.test(trimmed)) return null;

  // Reject protocol-relative URLs
  if (trimmed.startsWith("//")) return null;

  let candidate = trimmed;
  if (UNSAFE_SCHEME_REGEX.test(candidate)) {
    const lower = candidate.toLowerCase();
    if (!lower.startsWith("https://") && !lower.startsWith("http://")) {
      return null;
    }
  } else {
    // Allow bare domains occasionally mapped in OSM (e.g. "www.hotel-example.com") only if syntactically clean
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(candidate)) {
      return null;
    }
    candidate = `https://${candidate}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null;
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!hostname || !hostname.includes(".") || hostname.startsWith(".") || hostname.endsWith(".")) {
    return null;
  }

  // Reject credentials embedded in URLs
  if (parsed.username || parsed.password) {
    return null;
  }

  // Reject local/private hosts and search engines / map portals
  if (BLOCKED_HOST_PATTERNS.some((pattern) => pattern.test(hostname))) {
    return null;
  }

  return parsed.toString();
}
