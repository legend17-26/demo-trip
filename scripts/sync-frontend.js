/**
 * TripPlanner 2.0 - Frontend Source to Runtime Synchronization Script
 * Path: scripts/sync-frontend.js
 *
 * Responsibilities:
 * 1. Synchronizes canonical source files from frontend/ to Next.js runtime in public/
 * 2. Mirrors:
 *    - frontend/pages/*.html                  -> public/*.html
 *    - frontend/css/*.css                     -> public/css/*.css
 *    - frontend/js/*.js                       -> public/js/*.js
 *    - frontend/assets/images/hero-slides/*   -> public/images/hero-slides/*
 * 3. Enforces byte-for-byte parity between source and runtime
 * 4. Supports --check mode for CI / pre-commit validation without writes
 */

const fs = require("fs");
const path = require("path");

const ROOT_DIR = path.join(__dirname, "..");
const FRONTEND_DIR = path.join(ROOT_DIR, "frontend");
const PUBLIC_DIR = path.join(ROOT_DIR, "public");

const isCheckOnly = process.argv.includes("--check") || process.argv.includes("--verify");

const fileMappings = [
  // HTML Pages
  { src: "pages/index.html", dest: "index.html" },
  { src: "pages/login.html", dest: "login.html" },
  { src: "pages/search.html", dest: "search.html" },
  { src: "pages/planner.html", dest: "planner.html" },
  { src: "pages/budget.html", dest: "budget.html" },
  { src: "pages/profile.html", dest: "profile.html" },
  { src: "pages/map.html", dest: "map.html" },
  { src: "pages/chatbot.html", dest: "chatbot.html" },
  { src: "pages/recommendations.html", dest: "recommendations.html" },

  // Stylesheet
  { src: "css/style.css", dest: "css/style.css" },

  // JavaScript Controllers
  { src: "js/app.js", dest: "js/app.js" },
  { src: "js/auth.js", dest: "js/auth.js" },
  { src: "js/budget.js", dest: "js/budget.js" },
  { src: "js/chatbot.js", dest: "js/chatbot.js" },
  { src: "js/destinations.js", dest: "js/destinations.js" },
  { src: "js/map.js", dest: "js/map.js" },
  { src: "js/planner.js", dest: "js/planner.js" },
  { src: "js/profile.js", dest: "js/profile.js" },
  { src: "js/recommendations.js", dest: "js/recommendations.js" },
  { src: "js/ui-utils.js", dest: "js/ui-utils.js" },

  // Hero Slides
  { src: "assets/images/hero-slides/alpine-lake.jpg", dest: "images/hero-slides/alpine-lake.jpg" },
  { src: "assets/images/hero-slides/coastal-santorini.jpg", dest: "images/hero-slides/coastal-santorini.jpg" },
  { src: "assets/images/hero-slides/eiffel-landmark.jpg", dest: "images/hero-slides/eiffel-landmark.jpg" },
  { src: "assets/images/hero-slides/fallback.jpg", dest: "images/hero-slides/fallback.jpg" },
  { src: "assets/images/hero-slides/kyoto-city.jpg", dest: "images/hero-slides/kyoto-city.jpg" },
  { src: "assets/images/hero-slides/lush-waterfall.jpg", dest: "images/hero-slides/lush-waterfall.jpg" },
  { src: "assets/images/hero-slides/tropical-beach.jpg", dest: "images/hero-slides/tropical-beach.jpg" },
];

function sync() {
  console.log(`[Frontend Sync] Mode: ${isCheckOnly ? "VERIFY ONLY" : "SYNCHRONIZE & VERIFY"}`);

  let hasDiscrepancy = false;
  let syncedCount = 0;

  for (const mapping of fileMappings) {
    const srcPath = path.join(FRONTEND_DIR, mapping.src);
    const destPath = path.join(PUBLIC_DIR, mapping.dest);

    if (!fs.existsSync(srcPath)) {
      console.error(`[Frontend Sync] Error: Source file missing: ${mapping.src}`);
      hasDiscrepancy = true;
      continue;
    }

    const srcContent = fs.readFileSync(srcPath);

    if (isCheckOnly) {
      if (!fs.existsSync(destPath)) {
        console.error(`[Frontend Sync] Missing in public: ${mapping.dest}`);
        hasDiscrepancy = true;
        continue;
      }
      const destContent = fs.readFileSync(destPath);
      if (!srcContent.equals(destContent)) {
        console.error(`[Frontend Sync] Content mismatch: ${mapping.src} !== ${mapping.dest}`);
        hasDiscrepancy = true;
        continue;
      }
    } else {
      // Ensure target directory exists
      const destDir = path.dirname(destPath);
      if (!fs.existsSync(destDir)) {
        fs.mkdirSync(destDir, { recursive: true });
      }

      // Check if update needed
      let needsCopy = true;
      if (fs.existsSync(destPath)) {
        const destContent = fs.readFileSync(destPath);
        if (srcContent.equals(destContent)) {
          needsCopy = false;
        }
      }

      if (needsCopy) {
        fs.copyFileSync(srcPath, destPath);
        syncedCount++;
      }
    }
  }

  if (hasDiscrepancy) {
    console.error(`[Frontend Sync] ✖ Parity check failed.`);
    process.exit(1);
  }

  if (isCheckOnly) {
    console.log(`[Frontend Sync] ✔ All ${fileMappings.length} runtime files in public/ match frontend/ byte-for-byte.`);
  } else {
    console.log(`[Frontend Sync] ✔ Synchronized ${syncedCount} changed file(s). All ${fileMappings.length} files in public/ are verified and in sync with frontend/.`);
  }
}

sync();
