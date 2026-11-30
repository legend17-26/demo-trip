# TripPlanner 2.0 – Frontend Architecture & Documentation

## 1. Overview & System Design

The TripPlanner 2.0 frontend is designed for rapid client-side interactivity, zero-dependency browser execution, and native responsiveness without client-side framework overhead. The client utilizes vanilla JavaScript ES2022, modern semantic HTML5, and responsive CSS with custom design tokens.

### Canonical Source vs. Next.js Runtime Architecture
- **Canonical Source Directory**: `/frontend` (All source editing happens here)
- **Runtime Serving Directory**: `/public` (Generated and kept synchronized by `scripts/sync-frontend.js`)
- **Automated Synchronization**: `npm run frontend:sync`, built into `npm run build` and `npm run dev`.
- **Root Directory**: Cleaned of legacy static asset duplicates.

```
TripPlanner
├── frontend/                                # CANONICAL FRONTEND SOURCE
│   ├── pages/                               # 9 HTML page views
│   │   ├── index.html, search.html, map.html, recommendations.html,
│   │   ├── chatbot.html, profile.html, planner.html, budget.html, login.html
│   ├── css/                                 # Master stylesheet & tokens
│   │   └── style.css
│   ├── js/                                  # 10 JavaScript controllers
│   │   ├── app.js, auth.js, destinations.js, planner.js, budget.js,
│   │   └── profile.js, chatbot.js, recommendations.js, map.js, ui-utils.js
│   ├── assets/                              # Media, icon, and font assets
│   │   ├── images/hero-slides/ (7 hero photos)
│   │   ├── icons/
│   │   └── fonts/
│   ├── components/                          # UI component specifications
│   └── FRONTEND_DOCUMENTATION.md            # This document
│
├── public/                                  # NEXT.JS 15 RUNTIME SERVING TARGET
│   ├── index.html, search.html, ...         # Synchronized static views
│   ├── css/style.css                        # Synchronized stylesheet
│   ├── js/*.js                              # Synchronized JS controllers
│   └── images/hero-slides/*.jpg             # Synchronized hero images
│
└── scripts/
    ├── sync-frontend.js                     # Synchronizes frontend/ -> public/
    └── test-frontend.js                     # Verifies frontend/ <-> public/ parity & E2E
```

---

## 2. Complete HTML Page Responsibilities (9 Views)

| HTML File | Canonical Location | Runtime Path | Key Responsibilities |
|---|---|---|---|
| `index.html` | `frontend/pages/index.html` | `/index.html` | Homepage, global hero slideshow, destination quick search, popular destination showcase. |
| `login.html` | `frontend/pages/login.html` | `/login.html` | User authentication portal. Handles login and registration tabs, password strength meter, redirect parameters. |
| `search.html` | `frontend/pages/search.html` | `/search.html` | Destinations discovery interface. Cascading dropdowns (Country -> Region -> City), Geoapify POI search, radius filter, category pills, photo cards, save bookmarks. |
| `planner.html` | `frontend/pages/planner.html` | `/planner.html` | Interactive trip itinerary planner. Day-by-day management, day addition/reordering, activity scheduling with time/cost slots. |
| `budget.html` | `frontend/pages/budget.html` | `/budget.html` | Financial tracking & analytics dashboard. Total budget vs. spent progress bar, categorized expense logger, currency selector, expense CRUD list. |
| `profile.html` | `frontend/pages/profile.html` | `/profile.html` | User profile & preference settings. Avatar selection, display name, travel styles, password update, saved places viewer. |
| `map.html` | `frontend/pages/map.html` | `/map.html` | Full-screen interactive geographic exploration view powered by Leaflet.js. Displays clustered attraction markers and coordinates. |
| `chatbot.html` | `frontend/pages/chatbot.html` | `/chatbot.html` | AI travel assistant chat interface. Natural language destination recommendations, itinerary prompts, interactive message history. |
| `recommendations.html` | `frontend/pages/recommendations.html` | `/recommendations.html` | AI-curated travel suggestions based on user interests, season, and travel style tags. |

---

## 3. Frontend JavaScript Controllers (10 Modules)

All frontend scripts reside in `frontend/js/` as source modules and are served to browsers from `/public/js/`:

1. **`frontend/js/app.js` (Core Application Coordinator)**
   - Initializes global UI states.
   - Updates navigation bar with logged-in user details (`GET /api/auth/me`).
   - Dispatches global toast notifications.
   - Manages hero slideshow transitions on `index.html`.

2. **`frontend/js/auth.js` (Authentication Controller)**
   - Manages tab switching between Login and Register.
   - Validates client-side inputs (password length, email syntax).
   - Submits credentials to `POST /api/auth/login` and `POST /api/auth/register`.
   - Handles post-auth redirect parsing (`?redirect=/planner.html`).
   - Implements `logout()` calling `POST /api/auth/logout`.

3. **`frontend/js/destinations.js` (Destinations & Search Controller)**
   - Populates ISO 3166 country select from `GET /api/geo/countries`.
   - Cascades administrative regions (`GET /api/geo/countries/{code}/regions`) and cities (`GET /api/geo/cities`).
   - Fetches live Geoapify attractions via `GET /api/geo/discover`.
   - Handles radius filtering (5 km to 50 km) and category selection.
   - Integrates with destination photo verification pipeline (`GET /api/geo/images`).
   - Handles bookmarking via `POST /api/saved-places`.

4. **`frontend/js/planner.js` (Trip Planner Controller)**
   - Fetches active user trips (`GET /api/trips`) or specific trip details (`GET /api/trips/{tripId}`).
   - Handles day management (`POST /api/trips/{tripId}/days`, `PUT /api/trips/{tripId}/days/reorder`).
   - Handles activity creation, editing, and deletion (`POST /api/days/{dayId}/activities`, `PATCH /api/activities/{activityId}`, `DELETE /api/activities/{activityId}`).
   - Formats localized currency and time slots.

5. **`frontend/js/budget.js` (Budget & Expense Controller)**
   - Fetches trip budget overview (`GET /api/trips/{tripId}/budget`).
   - Updates target budget cap (`PUT /api/trips/{tripId}/budget`).
   - Logs categorized expenses (`POST /api/trips/{tripId}/expenses`).
   - Updates/deletes expense items (`PATCH /api/expenses/{expenseId}`, `DELETE /api/expenses/{expenseId}`).
   - Computes category breakdowns (Accommodation, Food, Transport, Activities, Misc).

6. **`frontend/js/profile.js` (User Profile Controller)**
   - Loads user profile data (`GET /api/profile`).
   - Updates user bio, avatar, and travel style (`PATCH /api/profile`).
   - Validates and submits password change (`POST /api/auth/password-change` or profile update).
   - Lists and removes saved bookmarks (`GET /api/saved-places`, `DELETE /api/saved-places/{id}`).

7. **`frontend/js/chatbot.js` (AI Assistant Controller)**
   - Manages real-time conversational UI.
   - Renders formatted messages with markdown parsing.
   - Dispatches user queries and displays typing indicators.

8. **`frontend/js/recommendations.js` (Recommendations Controller)**
   - Fetches personalized recommendations.
   - Renders high-fidelity destination cards with tags, budget indicators, and direct planner import actions.

9. **`frontend/js/map.js` (Leaflet Map Controller)**
   - Boots Leaflet map instance centered on default or selected coordinates.
   - Plots interactive POI pins with custom icons and popup cards.
   - Syncs map bounding box with destination search filters.

10. **`frontend/js/ui-utils.js` (Shared UI Utility Library)**
    - Common DOM helper functions: `qs()`, `qsa()`, `createElement()`.
    - Notification system: `showToast(message, type, duration)`.
    - Input debounce wrapper for high-frequency search boxes.
    - Localized date and currency formatters.
    - Modal management: `openModal(id)`, `closeModal(id)`.

---

## 4. CSS Architecture (`frontend/css/style.css`)

The stylesheet is maintained at `frontend/css/style.css` and synced to `public/css/style.css`:
- Custom properties / design tokens (`--primary-color: #2563eb`, `--secondary-color: #0f172a`, etc.)
- Layout grids and responsive containers.
- Form controls, buttons, cards, modals, and toasts.
- Responsive breakpoints (`768px`, `1024px`, `1280px`).

---

## 5. Asset Management (`frontend/assets/`)

- **Hero Slideshow Images**: Located at `frontend/assets/images/hero-slides/` and synced to `public/images/hero-slides/`:
  - `alpine-lake.jpg`
  - `coastal-santorini.jpg`
  - `eiffel-landmark.jpg`
  - `fallback.jpg`
  - `kyoto-city.jpg`
  - `lush-waterfall.jpg`
  - `tropical-beach.jpg`
- **Icons**: `frontend/assets/icons/`
- **Fonts**: `frontend/assets/fonts/`

---

## 6. Frontend Synchronization Workflow

When developing frontend features:
1. Edit files directly in `frontend/pages/`, `frontend/css/`, `frontend/js/`, or `frontend/assets/`.
2. Run `npm run frontend:sync` (or execute `npm run dev` / `npm run build` which runs sync automatically).
3. `scripts/sync-frontend.js` copies any changed files to `public/` and enforces byte-for-byte parity.
4. Run `npm run test:frontend` to verify both parity and the 11 E2E user lifecycle scenarios.
