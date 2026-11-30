# Frontend JavaScript Controllers (`frontend/js/`)

## Purpose
This directory documents all 10 client-side JavaScript controllers that drive browser interactions, DOM updates, event handling, and API communication in TripPlanner 2.0.

## Runtime Location
All scripts execute directly in the browser from **`/public/js/`** and are mirrored at root **`/js/`**.

## Controller Catalog & Mappings
1. **`app.js`**: Application lifecycle manager, global navbar auth state sync (`/api/auth/me`), notification toasts, and homepage hero slideshow.
2. **`auth.js`**: Client authentication manager handling login, registration, validation, cookie session handling, and logout.
3. **`destinations.js`**: Search and attractions explorer controller, cascading country/region/city selects, Geoapify API caller, category filters, radius slider, and image display.
4. **`planner.js`**: Trip itinerary planner controller managing trips, days, reordering, activity scheduling, and modal forms.
5. **`budget.js`**: Budget dashboard controller handling total caps, expense logging, categorization, and progress bar calculations.
6. **`profile.js`**: Profile page controller managing avatar, bio, travel preferences, password updates, and saved destination bookmarks.
7. **`chatbot.js`**: AI travel assistant controller handling conversational prompt dispatch and chat message rendering.
8. **`recommendations.js`**: Recommendations controller rendering personalized destination cards with direct planner import.
9. **`map.js`**: Leaflet map controller managing tile layers, geolocation, pin clustering, and info popups.
10. **`ui-utils.js`**: Common DOM utility functions: `qs()`, `qsa()`, `showToast()`, `debounce()`, date/currency formatters, and modal dialog handlers.
