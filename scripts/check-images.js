/**
 * TripPlanner 2.0 - Safe Image URL & Local Asset Diagnostic Script
 * Path: scripts/check-images.js
 *
 * Audits all image references across frontend/pages, frontend/js, frontend/css, and public/:
 * - Checks local static image files exist, are non-empty, and have valid image signatures
 * - Checks external image URLs with bounded concurrency, timeouts, HEAD + bounded GET fallback
 * - Verifies HTTP status (200/206) and Content-Type starts with image/
 * - Flags insecure http:// image URLs and reports source files + line numbers
 */

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const CONCURRENCY = 4;
const TIMEOUT_MS = 8000;

const SCAN_DIRS = [
  path.join(ROOT, "frontend", "pages"),
  path.join(ROOT, "frontend", "js"),
  path.join(ROOT, "frontend", "css"),
];

const IGNORE_URL_PATTERNS = [
  /^https?:\/\/unpkg\.com\//i,
  /^https?:\/\/fonts\.googleapis\.com/i,
  /^https?:\/\/fonts\.gstatic\.com/i,
  /^https?:\/\/(www\.)?openstreetmap\.org/i,
  /^https?:\/\/\{s\}\.tile\.openstreetmap\.org/i,
  /^https?:\/\/tile\.openstreetmap\.org/i,
  /^https?:\/\/tripplanner\.local/i,
  /^https?:\/\/www\.w3\.org\//i,
  /^https?:\/\/api\.geoapify\.com/i,
  /^https?:\/\/overpass/i,
  /^https?:\/\/demo-trip/i,
];

function collectFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full));
    } else if (/\.(html|js|css)$/i.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

function isLikelyImageUrl(url) {
  if (IGNORE_URL_PATTERNS.some((rx) => rx.test(url))) return false;
  if (
    /images\.unsplash\.com|images\.pexels\.com|upload\.wikimedia\.org|api\.openverse\.org/i.test(
      url
    )
  ) {
    return true;
  }
  if (/\.(jpe?g|png|webp|gif|avif|svg)(\?|$)/i.test(url)) {
    return true;
  }
  return false;
}

function extractImageReferences() {
  const remoteMap = new Map(); // url -> Set<string("relPath:line")>
  const localMap = new Map(); // localRel -> Set<string("relPath:line")>

  const files = SCAN_DIRS.flatMap(collectFiles);
  const urlRegex = /https?:\/\/[^\s'"`<>)\]}]+/gi;
  const localRegex = /(?:\.{0,2}\/)?(images\/[a-zA-Z0-9_./-]+\.(?:jpe?g|png|webp|gif|svg|avif))/gi;

  for (const file of files) {
    const rel = path.relative(ROOT, file).replace(/\\/g, "/");
    const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);

    lines.forEach((line, idx) => {
      const lineNo = idx + 1;
      const loc = `${rel}:${lineNo}`;

      // External URLs
      const urlMatches = line.match(urlRegex) || [];
      for (let rawUrl of urlMatches) {
        rawUrl = rawUrl.replace(/[;,.)]+$/, "");
        if (!isLikelyImageUrl(rawUrl)) continue;
        if (!remoteMap.has(rawUrl)) remoteMap.set(rawUrl, new Set());
        remoteMap.get(rawUrl).add(loc);
      }

      // Local relative image paths
      let m;
      localRegex.lastIndex = 0;
      while ((m = localRegex.exec(line)) !== null) {
        const localPath = m[1];
        if (!localMap.has(localPath)) localMap.set(localPath, new Set());
        localMap.get(localPath).add(loc);
      }
    });
  }

  return { remoteMap, localMap };
}

function hasValidImageSignature(buf, ext) {
  if (!buf || buf.length < 4) return false;
  if (ext === ".jpg" || ext === ".jpeg") {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (ext === ".png") {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (ext === ".webp") {
    return buf.slice(0, 4).toString("ascii") === "RIFF" && buf.slice(8, 12).toString("ascii") === "WEBP";
  }
  if (ext === ".gif") {
    return buf.slice(0, 3).toString("ascii") === "GIF";
  }
  if (ext === ".svg") {
    return buf.toString("utf8", 0, Math.min(buf.length, 256)).includes("<svg");
  }
  return true;
}

function checkLocalAsset(localRel) {
  const publicPath = path.join(ROOT, "public", localRel);
  const frontendPath = path.join(ROOT, "frontend", "assets", localRel);
  const ext = path.extname(localRel).toLowerCase();

  const existsPublic = fs.existsSync(publicPath);
  const existsFrontend = fs.existsSync(frontendPath);

  if (!existsPublic || !existsFrontend) {
    return {
      ok: false,
      localRel,
      reason: !existsFrontend
        ? `Missing in frontend/assets/${localRel}`
        : `Missing in public/${localRel}`,
      sizeBytes: 0,
    };
  }

  const stat = fs.statSync(publicPath);
  const fd = fs.openSync(publicPath, "r");
  const header = Buffer.alloc(Math.min(256, stat.size));
  fs.readSync(fd, header, 0, header.length, 0);
  fs.closeSync(fd);

  const validSig = stat.size > 0 && hasValidImageSignature(header, ext);
  return {
    ok: validSig,
    localRel,
    sizeBytes: stat.size,
    reason: validSig ? "OK" : "Invalid or empty image file",
  };
}

async function fetchWithTimeout(url, options) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, {
      ...options,
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": "TripPlannerImageAudit/2.0 (+https://demo-trip-nine.vercel.app)",
        Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
        ...(options.headers || {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function checkRemoteUrl(url) {
  const isHttpOnly = url.startsWith("http://");
  const start = Date.now();

  try {
    // 1. Try lightweight HEAD first
    let res = await fetchWithTimeout(url, { method: "HEAD" });
    let contentType = (res.headers.get("content-type") || "").toLowerCase();
    let methodUsed = "HEAD";

    // 2. Fallback to bounded GET if HEAD rejected or lacks image content-type
    if (
      res.status === 403 ||
      res.status === 405 ||
      res.status === 501 ||
      (res.ok && !contentType.startsWith("image/"))
    ) {
      res = await fetchWithTimeout(url, {
        method: "GET",
        headers: { Range: "bytes=0-2048" },
      });
      contentType = (res.headers.get("content-type") || "").toLowerCase();
      methodUsed = "GET(range)";
      // Consume/cancel body safely so sockets close cleanly
      if (res.body && typeof res.body.cancel === "function") {
        await res.body.cancel().catch(() => {});
      }
    }

    const okStatus = res.status === 200 || res.status === 206;
    const isImage = contentType.startsWith("image/");
    const contentLength = Number(res.headers.get("content-length") || 0) || null;

    return {
      url,
      ok: okStatus && isImage && !isHttpOnly,
      status: res.status,
      contentType: contentType || "(none)",
      contentLength,
      methodUsed,
      isHttpOnly,
      latencyMs: Date.now() - start,
      reason: !okStatus
        ? `HTTP ${res.status}`
        : !isImage
          ? `Non-image Content-Type: ${contentType || "missing"}`
          : isHttpOnly
            ? "Insecure http:// URL (should use https://)"
            : "OK",
    };
  } catch (err) {
    return {
      url,
      ok: false,
      status: null,
      contentType: "(error)",
      contentLength: null,
      methodUsed: "HEAD/GET",
      isHttpOnly,
      latencyMs: Date.now() - start,
      reason: err?.name === "AbortError" ? `Timeout after ${TIMEOUT_MS}ms` : err?.message || "Network error",
    };
  }
}

async function runPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let nextIdx = 0;

  async function next() {
    while (nextIdx < items.length) {
      const idx = nextIdx++;
      results[idx] = await worker(items[idx], idx);
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => next());
  await Promise.all(workers);
  return results;
}

async function main() {
  const { remoteMap, localMap } = extractImageReferences();
  const localEntries = Array.from(localMap.entries());
  const remoteEntries = Array.from(remoteMap.entries());

  console.log("\n=== TripPlanner 2.0 Image URL & Asset Diagnostic Audit ===\n");
  console.log(`Found ${localEntries.length} local image reference(s) and ${remoteEntries.length} unique remote image URL(s).\n`);

  // 1. Check local assets
  console.log("1. Local Static Image Assets:");
  let localValid = 0;
  let localFailed = 0;
  const failedLocals = [];

  for (const [localRel, locations] of localEntries) {
    const res = checkLocalAsset(localRel);
    const kb = (res.sizeBytes / 1024).toFixed(1);
    if (res.ok) {
      localValid++;
      console.log(`  \x1b[32m✔ VALID\x1b[0m ${localRel} (${kb} KB)`);
    } else {
      localFailed++;
      failedLocals.push({ ...res, locations: Array.from(locations) });
      console.error(`  \x1b[31m✖ FAIL\x1b[0m  ${localRel} — ${res.reason} [${Array.from(locations).join(", ")}]`);
    }
  }

  // 2. Check remote image URLs
  console.log("\n2. External Image URLs:");
  const remoteResults = await runPool(remoteEntries, CONCURRENCY, async ([url, locations]) => {
    const res = await checkRemoteUrl(url);
    return { ...res, locations: Array.from(locations) };
  });

  let remoteValid = 0;
  let remoteFailed = 0;
  const failedRemotes = [];

  for (const r of remoteResults) {
    if (r.ok) {
      remoteValid++;
      const sizeStr = r.contentLength ? `${(r.contentLength / 1024).toFixed(0)} KB` : "chunked";
      console.log(`  \x1b[32m✔ ${r.status}\x1b[0m [${r.contentType}] ${sizeStr} (${r.latencyMs}ms) ${r.url}`);
    } else {
      remoteFailed++;
      failedRemotes.push(r);
      console.error(`  \x1b[31m✖ FAIL\x1b[0m [${r.status ?? "ERR"}] ${r.reason} — ${r.url}`);
      console.error(`         Referenced in: ${r.locations.join(", ")}`);
    }
  }

  const totalChecked = localEntries.length + remoteEntries.length;
  const totalValid = localValid + remoteValid;
  const totalFailed = localFailed + remoteFailed;

  console.log("\n=== Image Audit Summary ===");
  console.log(`Total Checked : ${totalChecked} (${localEntries.length} local, ${remoteEntries.length} external)`);
  console.log(`Valid         : ${totalValid}`);
  console.log(`Failed        : ${totalFailed}`);

  if (failedRemotes.length > 0) {
    console.log("\nFailed External URLs Detail:");
    for (const f of failedRemotes) {
      console.log(`- ${f.url} -> ${f.reason} | Files: ${f.locations.join(", ")}`);
    }
  }

  process.exit(totalFailed === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error("Image diagnostic fatal error:", err);
  process.exit(1);
});
