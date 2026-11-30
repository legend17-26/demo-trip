# Frontend Pages Directory (`frontend/pages/`)

## Purpose
This directory documents and maps all 9 static HTML pages that compose the TripPlanner 2.0 user interface.

## Runtime Location
In Next.js 15, static pages are served from the **`/public`** directory (e.g. `public/index.html` -> `/index.html`) and are mirrored at the repository root (`/`) with byte-for-byte parity verified by `scripts/test-frontend.js`.

## Page Catalog & Specifications
1. **`index.html`**: Homepage with responsive navigation bar, hero slider, quick search, and top destinations.
2. **`login.html`**: Authentication portal featuring tabbed login and registration forms, password strength meter, and redirect parsing.
3. **`search.html`**: Worldwide destination and attraction explorer with cascading country/region/city dropdowns, Geoapify places discovery, category filters, radius slider, verified photo gallery cards, and bookmarking.
4. **`planner.html`**: Interactive trip itinerary builder with multi-day management, day reordering, activity scheduling with time/cost slots, and budget summary.
5. **`budget.html`**: Financial management dashboard with total budget limit setting, categorized expense logging, percentage progress bar, and currency formatting.
6. **`profile.html`**: User profile management interface for bio, avatar, travel preferences, and saved destination bookmarks.
7. **`map.html`**: Full-screen interactive Leaflet map plotting attraction markers, clusters, and popup details.
8. **`chatbot.html`**: AI travel assistant conversational interface with quick prompts and itinerary suggestions.
9. **`recommendations.html`**: AI-curated destination suggestions tailored to travel style and vibe tags.
