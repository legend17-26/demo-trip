# TRIPPLANNER 2.0: FULL-STACK CODEBASE AUDIT & ENTERPRISE ARCHITECTURE SPECIFICATION
**Document ID:** TP2-ARCH-001  
**Phase:** Phase 1 – Forensic Codebase Audit & Full-Stack System Architecture Planning  
**Target Path:** `c:\Users\ADMIN\Downloads\Hustle\trip planner`  
**Classification:** Engineering Specification & Technical Master Blueprint  

---

## 1. EXECUTIVE SUMMARY & AUDIT COMPARISON

### 1.1 Executive Overview
TripPlanner is envisioned as an autonomous, AI-driven, global travel intelligence platform capable of searching, budgeting, mapping, and planning itineraries for **any searchable location worldwide** (cities, regional hubs, and tourist territories).

A comprehensive architectural and forensic audit was conducted across the provided baseline codebase located at `c:\Users\ADMIN\Downloads\Hustle\trip planner`, comparing the actual file system against the provided *Technical Audit & Handover Specification (Baseline Project Audit)* document.

### 1.2 Discrepancies Between Baseline Audit PDF and Actual Codebase
The supplied Technical Audit PDF presented an idealized inventory of the frontend templates, but forensic inspection of the physical repository revealed critical deviations, unexpected backend assets, structural path corruptions, and runtime blockers:

| Dimension | Documented in Technical Audit PDF | Discovered in Physical Codebase | Impact / Architectural Assessment |
| :--- | :--- | :--- | :--- |
| **Backend Presence** | Described as completely missing / non-existent. | A `backend/` directory exists with `package.json`, `server.js`, `.env`, and `node_modules`. | Express 5.2.1 and `@supabase/supabase-js` 2.110.7 are installed. A minimal server listens on port 5000 with `/api/health` and a `/api/trips` stub connected to a Supabase instance (`https://pmhumiuvhgfvestpwgmn.supabase.co`). |
| **Planner Script (`planner.js`)** | Cataloged as `js/planner.js` (missing/mock). | `js/planner.js` **does not exist** in `js/`. Instead, a duplicate Leaflet map script is erroneously placed at `js/js/js/planner.js` (135 lines). | **Critical Blocker:** `planner.html` fails with `404 Not Found` for `js/planner.js`. Form submission (`generateItinerary`) and interest toggles (`toggleInterest`) throw fatal `ReferenceError` crashes. |
| **Profile Script (`profile.js`)** | Cataloged as `js/profile.js`. | Missing in root `js/`. Misplaced at `js/js/profile.js`. | **Critical Bug:** `profile.html` loads `<script src="js/profile.js">`, yielding HTTP 404 in standard serving environments. Profile form updates do not execute. |
| **Directory Corruption (`js/js/...`)** | Documented as a clean single `js/*.js` directory. | Recursive nested directories exist: `js/js/` containing `chatbot.js`, `map.js`, `profile.js`, and `js/js/js/` containing `planner.js`. | Code duplication and version drifting. `js/js/chatbot.js` and `js/js/map.js` contain alternate DOM hook IDs that do not match the current HTML markup. |
| **Chatbot HTML Validation** | Documented as complete UI. | `chatbot.html` lines 217–222 contain an invalid nested `<button>` element inside `<button class="suggestion-card">`. | Violates HTML5 standard; produces DOM rendering anomalies and double event dispatching in Chromium/WebKit engines. |
| **Destination Linking Contract** | Described as smooth routing to AI planner. | `js/destinations.js` targets an element `#planner-destination` that exists on neither `search.html` nor `planner.html` (which uses `#dest-input`). | Navigation query parameter `?dest=...` is never parsed or consumed by `planner.html`. |
| **Security & Auth Posture** | Described as "localStorage credentials". | `js/auth.js` writes cleartext passwords (`tp_registered_password`) to browser `localStorage`. | Severe vulnerability; no password hashing (Argon2/bcrypt), no session management, no cryptographic tokens, no server-side route guards. |

---

## 2. FORENSIC AUDIT OF EXISTING CODEBASE

### 2.1 File-by-File Inventory & Integrity Analysis

#### 1. `index.html` (Landing View)
- **Status:** Complete UI / Layout.
- **Linked Script:** `js/app.js`.
- **DOM Hooks & Elements:**
  - Hero Input: `#destination-search` (placeholder: "Where do you want to go? (e.g., Goa, Paris, Dubai)").
  - Search CTA: `button.btn-search` invoking `handleSearch()`.
  - Feature Shortcuts: AI Itinerary Planner (`planner.html`), Budget Calculator (`budget.html`), Deals & Bookings (`recommendations.html`), Interactive Maps (`map.html`).
  - Trending Cards: Static cards for Agra, Dubai, Paris with hardcoded price strings (`$499 - $899`, `$899 - $1,500`, `$1,200 - $2,400`).
- **Deficiencies:** The search bar redirects to `search.html?query=...`, but `search.html` does not consume query parameters from the URL. Hardcoded trending cards have static prices that do not reflect seasonal, dynamic, or multi-currency rates.

#### 2. `search.html` (Destination Discovery)
- **Status:** Functional UI with rigid, client-only mock data.
- **Linked Script:** `js/destinations.js` (212 lines).
- **DOM Hooks & Elements:**
  - Search Input: `#destination-search-bar` with floating `#search-autocomplete-box`.
  - Regional Tabs Container: `#region-tabs-row`.
  - Grid Container: `#destinations-cards-grid`.
- **Underlying Logic:**
  - `WORLD_DESTINATIONS`: Hardcoded dictionary of 32 cities across 5 macro-regions (Americas, Europe, Asia-Pacific, Africa, Middle East).
  - Autocomplete filters solely against the 32 static items in memory.
- **Deficiencies:** Incapable of discovering any destination outside the 32 hardcoded entries. URL search parameters passed from `index.html` (`?query=...`) are ignored on page load. Clicking a destination card attempts to set `#planner-destination`, which does not exist in `planner.html`.

#### 3. `planner.html` (AI Itinerary Planner)
- **Status:** UI Scaffold Present; **JavaScript Layer Completely Broken (404)**.
- **Linked Script:** `<script src="js/planner.js"></script>` (File missing at path; `js/js/js/planner.js` contains misplaced Leaflet map code).
- **DOM Hooks & Elements:**
  - Form: `#itineraryForm` with `onsubmit="generateItinerary(event)"`.
  - Form Fields: `#dest-input` (Destination), `#days-input` (min 1, max 14, default 3), `#budget-input` (options: `budget`, `moderate`, `luxury`), `#type-input` (options: `Solo`, `Family`, `Couple`, `Friends`).
  - Interest Chips: 6 clickable chips with `onclick="toggleInterest(this)"` (Foodie Exploration, Thrill Adventure, High Street Retail, Eco Nature, Historic Sites, Beach Relaxation).
  - Output Panel: `#output-canvas` hosting placeholder `#canvas-placeholder`.
- **Deficiencies:** Total execution failure upon form submission (`generateItinerary is not defined`). No timeline rendering, no loader state, no backend API communication, and no AI generation logic.

#### 4. `budget.html` (Real-Time Expense Calculator)
- **Status:** Client-side UI & Dynamic SVG Math Functional; No Backend or Persistence.
- **Linked Script:** `js/budget.js` (119 lines).
- **DOM Hooks & Elements:**
  - Limit Input: `#input-limit` (default $3,000) triggering `calculateFinancials()`.
  - Category Inputs: `#exp-hotel` ($850), `#exp-flight` ($620), `#exp-food` ($400), `#exp-transport` ($180), `#exp-shopping` ($350), `#exp-extra` ($150).
  - Metrics Targets: `#val-total`, `#val-spent`, `#val-remaining`, `#remaining-container`.
  - Chart Canvas: Dynamic SVG `#pie-svg` (`viewBox="0 0 42 42"`), with SVG circles utilizing mathematical `stroke-dasharray` and `stroke-dashoffset` based on formula $C = 2\pi r \approx 100$ ($r = 15.91549$).
  - Legend Container: `#chart-legend`.
- **Deficiencies:** Completely decoupled from the AI Planner and Destinations views. Hardcoded to US Dollars (`$`); cannot handle international currencies (EUR, JPY, GBP, INR, AED). Overdraft logic switches CSS styling but cannot record historical line items, actual receipts, or multi-traveler cost allocations.

#### 5. `recommendations.html` (Hotels & Flights Marketplace)
- **Status:** UI Functional with In-Memory Mock Data.
- **Linked Script:** `js/recommendations.js` (150 lines).
- **DOM Hooks & Elements:**
  - Channel Switcher Tabs: `#tab-hotels` and `#tab-flights` invoking `switchMarketplaceChannel('hotels' | 'flights')`.
  - Mounting Viewport: `#marketplace-cards-viewport`.
  - Booking Trigger: `triggerMockBookingFulfillment(assetId, assetName)` invoking browser `alert()`.
- **Underlying Logic:**
  - Hardcoded `MARKETPLACE_DEALS_DATABASE` with 3 mock hotels (Goa, Dubai, Paris) and 3 mock flights (BOM→GOI, LHR→DXB, JFK→CDG).
- **Deficiencies:** Static, non-searchable catalog. Selecting a destination in `search.html` or `planner.html` does not filter deals. Deals cannot be booked, dates cannot be changed, and prices are arbitrary figures disconnected from real live flight/hotel GDS/OTA aggregators.

#### 6. `map.html` (Interactive Travel Map)
- **Status:** Client-side Leaflet UI Functional with Mock Bengaluru Coordinates.
- **Linked Script:** Leaflet 1.9.4 CDN + `js/map.js` (145 lines).
- **DOM Hooks & Elements:**
  - Search Form: `onsubmit="handleMapSearchFocus(event)"` with input `#map-search-query`.
  - Filter Buttons: `#layer-all`, `#layer-tourism`, `#layer-lodging`, `#layer-dining` invoking `toggleMapLayerFilter(key)`.
  - Canvas Container: `#map-rendering-canvas`.
  - Sidebar Feed: `#discovered-places-feed`.
  - Geolocation CTA: `button.floating-location-widget` invoking `geolocateClientDevice()`.
- **Underlying Logic:**
  - Hardcoded array `LOCATION_POINTS_DATABASE` with 5 points in Bengaluru, India (`lat: 12.9716, lng: 77.5946`).
  - `handleMapSearchFocus` merely executes a browser `alert()` and pans back to Bengaluru coordinates.
- **Deficiencies:** Zero global geocoding capability. Searching "Tokyo" or "Paris" alerts and resets view to Bengaluru. No OpenStreetMap Nominatim or Mapbox geocoding integration. Filter points cannot be dynamically loaded for searched destinations.

#### 7. `chatbot.html` (AI Concierge Chatbot)
- **Status:** Client-Side Substring Mock Responder; Broken HTML Markup.
- **Linked Script:** `js/chatbot.js` (88 lines).
- **DOM Hooks & Elements:**
  - Suggestion Cards: Invoking `triggerSuggestedChat(title, prompt)` for Goa, Dubai, Paris, Japan.
  - Chat Feed: `#chat-stream-viewport` rendering `.message-row` with `.assistant-mode` and `.user-mode` bubbles.
  - Input Form: `#chat-input-form` with `#chat-message-field` triggering `handleUserMessageSubmit(event)`.
- **Underlying Logic:**
  - Substring pattern match over `AI_TRAVEL_KNOWLEDGE_BASE` dictionary.
- **Deficiencies:**
  - Nested `<button>` in line 217 creates invalid DOM tree.
  - Completely simulated responses with no conversational context memory, session persistence, or connection to real LLM models (e.g., Gemini 1.5/2.0 Flash/Pro). Queries like "What is the weather in Rome tomorrow?" fail back to a generic fallback string.

#### 8. `profile.html` (User Profile & Preferences)
- **Status:** UI Functional; Script 404 Blocker.
- **Linked Script:** `<script src="js/profile.js"></script>` (Misplaced at `js/js/profile.js`).
- **DOM Hooks & Elements:**
  - Profile Avatar & Header: `#profile-avatar`, `#card-display-name`, `#card-display-username`, `#nav-user-greeting`.
  - Stats Row: Hardcoded static values (`#stat-trips` = 4, `#stat-budget` = $1,240, `#stat-countries` = 3).
  - Preference Form: `#profile-settings-form` invoking `saveProfileChanges(event)` with fields `#profile-name`, `#profile-username`, `#profile-email`, `#profile-pace`.
- **Deficiencies:** 404 script loading failure prevents `loadUserProfileData()` from executing. Statistics are hardcoded in the HTML markup and never computed from saved itineraries or budget entries.

#### 9. `login.html` (Dual-Mode Authentication)
- **Status:** Client-side CSS Slider Functional; Insecure LocalStorage Auth.
- **Linked Script:** `js/auth.js` (88 lines).
- **DOM Hooks & Elements:**
  - Card Slider: `#auth-card-frame` with class toggle `.container-signup-active`.
  - Tab Switchers: `#trigger-login` and `#trigger-signup` invoking `setAuthViewMode('login' | 'signup')`.
  - Login Form: `#login-form` triggering `executeUserLogin(event)` with `#login-email` and `#login-password`.
  - Signup Form: `#signup-form` triggering `executeUserRegistration(event)` with `#signup-name`, `#signup-email`, `#signup-password`.
- **Deficiencies:**
  - Unsalted plain-text passwords stored directly in client `localStorage`.
  - Authentication bypassable by manually setting `localStorage.setItem('tp_session_active', 'true')` in browser DevTools.
  - No server-side session cookies, JWT issuance, password hashing, or token verification.

#### 10. `backend/server.js` (Existing Node.js Backend)
- **Status:** Minimal Express 5.2.1 Stub.
- **Dependencies:** `express`, `cors`, `dotenv`, `@supabase/supabase-js`.
- **Routes:**
  - `GET /api/health` -> Returns JSON `{ status: 'TripPlanner Backend with Supabase Online!' }`.
  - `GET /api/trips` -> Queries Supabase table `trips` (`supabase.from('trips').select('*')`).
- **Deficiencies:** No route controllers, no authentication middleware, no input validation, no error middleware, and no endpoints for destinations, itineraries, chat, or budget calculations.

---

## 3. FEATURE IMPLEMENTATION STATUS MATRIX

```
+---------------------------------------------------------------------------------------------------------+
|                                    TRIPPLANNER FEATURE AUDIT MATRIX                                     |
+------------------------------+--------------------+-----------------------+-----------------------------+
| Feature Domain               | Current State      | Physical File/Asset   | Gap / Missing Implementation|
+------------------------------+--------------------+-----------------------+-----------------------------+
| Top Navigation & Routing     | Partial (HTML)     | All 9 HTML files      | Missing global auth state;  |
|                              |                    |                       | no active user avatar badge |
| Global Destination Search    | Partial (Mock)     | js/destinations.js    | Limited to 32 hardcoded     |
|                              |                    | search.html           | cities; no real geocoding   |
| AI Itinerary Planner         | UI Only (Broken)   | planner.html          | Script 404; no LLM engine;  |
|                              |                    | js/js/js/planner.js   | no timeline DOM generation  |
| Real-time Budget Engine      | Partial (Client)   | budget.html           | Fixed to USD; no dynamic FX;|
|                              |                    | js/budget.js          | no backend DB sync          |
| Deals & Marketplace Feed     | UI Only (Mock)     | recommendations.html  | 6 hardcoded items; no real  |
|                              |                    | js/recommendations.js | GDS/OTA booking integration |
| Interactive Geospatial Map   | Partial (Leaflet)  | map.html, js/map.js   | Locked to Bengaluru mock POI|
|                              |                    |                       | No global forward geocoding |
| AI Travel Concierge          | Partial (Client)   | chatbot.html          | Hardcoded keywords; no LLM; |
|                              |                    | js/chatbot.js         | syntax error in HTML markup |
| User Profile & Preferences   | UI Only (Broken)   | profile.html          | Script 404; hardcoded stats;|
|                              |                    | js/js/profile.js      | no trip history linking     |
| Authentication & Security    | Insecure (Mock)    | login.html            | Plain-text passwords in     |
|                              |                    | js/auth.js            | localStorage; zero backend  |
| Relational Persistence Layer | Stubbed (Supabase) | backend/server.js     | Only 1 empty table queried; |
|                              |                    | backend/.env          | no migrations or schemas    |
+------------------------------+--------------------+-----------------------+-----------------------------+
```

---

## 4. RECOMMENDED PRODUCTION TECHNOLOGY STACK

To transform TripPlanner into an enterprise-grade, worldwide travel planning platform while preserving 100% of existing HTML DOM contracts, CSS tokens, and page flows, the following technology stack is selected based on performance, type safety, AI streaming, and geospatial capabilities:

```mermaid
graph TD
    subgraph Client ["Frontend Architecture (Next.js 15 App Router + React 19)"]
        UI[Preserved DOM Structure & Modern UI Components]
        TW[Tailwind CSS + CSS Variables Bridge]
        FM[Framer Motion Animations]
        RQ[TanStack React Query v5 - Server State Cache]
        LeafletLib[Leaflet.js / React-Leaflet + MapLibre GL]
    end

    subgraph Server ["Server Architecture (Node.js LTS / Next.js Route Handlers)"]
        AuthMid[JWT / Secure HttpOnly Cookie Middleware]
        ValMid[Zod Schema Validation Middleware]
        AIEngine[AI Itinerary & Concierge Service - Google Gemini 1.5 Pro/Flash]
        GeoEngine[Geospatial Engine - Nominatim + Overpass POI API]
        BudgetEngine[Global Dynamic Cost Estimation Engine + Live FX Rates]
        MarketEngine[Amadeus / SerpApi Travel Aggregator Service]
    end

    subgraph Persistence ["Persistence & External Services Layer"]
        Postgres[(PostgreSQL 16 via Supabase / Prisma ORM)]
        RedisCache[(Redis - In-Memory Geocoding & FX Cache)]
        LLM[Google Gemini Generative AI API]
        ExternalAPIs[ExchangeRate-API / OpenWeather / OpenStreetMap]
    end

    Client -->|Encrypted HTTPS / WSS| Server
    Server --> Persistence
```

### 4.1 Detailed Justification of Core Technologies

#### 1. Frontend Framework: Next.js 15 (App Router) + TypeScript
- **Why it fits:** Provides seamless server-side rendering (SSR) for destination SEO, instant static generation for curated city guides, and native API Route Handlers. Enables streaming responses via Server-Sent Events (SSE) for both the AI Itinerary Planner and the AI Concierge Chatbot.
- **DOM Continuity:** Existing HTML structures and IDs (`#dest-input`, `#input-limit`, `#pie-svg`) map directly into React JSX components without breaking legacy DOM signatures or styling contracts.

#### 2. Styling System: Tailwind CSS + CSS Variable Bridge (`css/style.css`)
- **Why it fits:** The existing `css/style.css` defines excellent global CSS custom properties (`--primary: #2563eb`, `--accent: #f97316`, `--shadow-md`, `--transition-smooth`). Tailwind CSS can ingest these tokens directly into `tailwind.config.js`, enabling modern utility classes alongside untouched legacy class names (`.hero-content`, `.deal-card`, `.msg-bubble`).

#### 3. Database & ORM: PostgreSQL 16 + Prisma ORM
- **Why it fits:** Travel planning is fundamentally relational: Users own Trips; Trips have multiple Days; Days contain ordered Activities; Trips link to BudgetEstimates and ExpenseRecords. PostgreSQL provides robust ACID transactions, foreign key cascading, JSONB indexing for flexible AI output blobs, and PostGIS compatibility for radius queries (e.g., finding hotels within 5 km of an attraction). Prisma ORM delivers end-to-end TypeScript type inference.

#### 4. Authentication: Jose / Iron-Session / Supabase Auth with Argon2 Hashing
- **Why it fits:** Eliminates the hazardous plain-text `localStorage` pattern in `js/auth.js`. Passwords are encrypted server-side with Argon2id. Sessions are issued as tamper-proof, signed, `HttpOnly`, `SameSite=Strict` JWT cookies, completely preventing XSS-based token theft.

#### 5. AI Application Engine: Google Gemini API (via `@google/genai` SDK)
- **Why it fits:** Offers state-of-the-art reasoning, exceptional speed, and native support for JSON schema-constrained structured output (`responseSchema`). This guarantees that AI-generated daily schedules, activities, and budget items strictly conform to TypeScript interfaces without unpredictable markdown formatting breaks.

#### 6. Geospatial Mapping & Geocoding: Leaflet.js + OpenStreetMap Nominatim & Overpass API
- **Why it fits:** Preserves the existing Leaflet 1.9.4 integration in `map.html`. Global worldwide geocoding is powered by OpenStreetMap Nominatim (with an automatic Mapbox Geocoding fallback). Dynamic Points of Interest (tourism, lodging, dining) are retrieved via the Overpass API based on the destination's bounding box.

---

## 5. RELATIONAL DATABASE ARCHITECTURE

### 5.1 Entity-Relationship (ER) Schema Overview
The relational schema models the entire lifecycle of a global traveler: account management, custom itinerary generation, granular activity planning, dynamic budget calculations, expense auditing, and conversational chat memory.

```mermaid
erDiagram
    USERS ||--o{ TRIPS : creates
    USERS ||--o{ CHAT_SESSIONS : owns
    USERS ||--o{ EXPENSES : logs
    USERS ||--o{ USER_PREFERENCES : configures
    TRIPS ||--|{ TRIP_DAYS : contains
    TRIP_DAYS ||--|{ ACTIVITIES : schedules
    TRIPS ||--o| BUDGET_ESTIMATES : calculates
    TRIPS ||--o{ SAVED_PLACES : bookmarks
    CHAT_SESSIONS ||--|{ CHAT_MESSAGES : records
    DESTINATIONS ||--o{ TRIPS : targets
    DESTINATIONS ||--o{ HOTELS : features
    DESTINATIONS ||--o{ FLIGHTS : connects

    USERS {
        uuid id PK
        string email UK
        string password_hash
        string full_name
        string username UK
        string avatar_url
        enum role
        datetime created_at
        datetime updated_at
    }

    DESTINATIONS {
        uuid id PK
        string name UK
        string country
        string region
        string iata_code
        decimal latitude
        decimal longitude
        jsonb bounding_box
        string currency_code
        decimal cost_of_living_index
        string image_url
        datetime created_at
    }

    TRIPS {
        uuid id PK
        uuid user_id FK
        uuid destination_id FK
        string destination_name
        int duration_days
        enum budget_tier
        enum travel_dynamic
        date start_date
        date end_date
        enum status
        datetime created_at
    }

    TRIP_DAYS {
        uuid id PK
        uuid trip_id FK
        int day_number
        string day_title
        string theme_summary
    }

    ACTIVITIES {
        uuid id PK
        uuid trip_day_id FK
        string time_slot
        string title
        text description
        string location_name
        decimal latitude
        decimal longitude
        decimal estimated_cost
        string currency
        enum category
    }

    BUDGET_ESTIMATES {
        uuid id PK
        uuid trip_id FK
        decimal total_budget
        decimal accommodation_est
        decimal flights_est
        decimal food_est
        decimal transport_est
        decimal activities_est
        decimal shopping_est
        decimal extra_buffer_est
        string currency_code
        decimal exchange_rate_to_usd
    }

    EXPENSES {
        uuid id PK
        uuid trip_id FK
        uuid user_id FK
        decimal amount
        string currency_code
        enum category
        string description
        date expense_date
        datetime created_at
    }

    CHAT_SESSIONS {
        uuid id PK
        uuid user_id FK
        string session_title
        datetime created_at
    }

    CHAT_MESSAGES {
        uuid id PK
        uuid session_id FK
        enum sender_role
        text message_content
        jsonb metadata
        datetime created_at
    }
```

### 5.2 Complete PostgreSQL DDL Schema Specification

```sql
-- =========================================================================
-- TRIPPLANNER 2.0 PRODUCTION DATABASE DDL (PostgreSQL 16)
-- =========================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Custom Domain Enums
CREATE TYPE user_role AS ENUM ('USER', 'ADMIN', 'MODERATOR');
CREATE TYPE budget_tier_type AS ENUM ('budget', 'moderate', 'luxury');
CREATE TYPE travel_dynamic_type AS ENUM ('Solo', 'Family', 'Couple', 'Friends');
CREATE TYPE travel_pace_type AS ENUM ('relaxed', 'moderate', 'packed');
CREATE TYPE trip_status_type AS ENUM ('DRAFT', 'ACTIVE', 'COMPLETED', 'CANCELLED');
CREATE TYPE expense_category_type AS ENUM ('hotel', 'flight', 'food', 'transport', 'shopping', 'extra');
CREATE TYPE chat_sender_type AS ENUM ('user', 'assistant', 'system');
CREATE TYPE poi_category_type AS ENUM ('tourism', 'lodging', 'dining', 'sight', 'transit');

-- 1. Users Table
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    username VARCHAR(100) NOT NULL UNIQUE,
    avatar_url TEXT DEFAULT '✈️',
    role user_role DEFAULT 'USER',
    is_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_username ON users(username);

-- 2. User Profiles & Preferences Table
CREATE TABLE user_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    preferred_currency VARCHAR(3) DEFAULT 'USD',
    preferred_pace travel_pace_type DEFAULT 'moderate',
    selected_interests TEXT[] DEFAULT '{}',
    home_airport_code VARCHAR(3) DEFAULT 'JFK',
    notifications_enabled BOOLEAN DEFAULT TRUE,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 3. Normalized Destinations Directory Table
CREATE TABLE destinations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(200) NOT NULL,
    normalized_name VARCHAR(200) NOT NULL,
    city VARCHAR(100) NOT NULL,
    country VARCHAR(100) NOT NULL,
    macro_region VARCHAR(50) NOT NULL, -- 'Americas', 'Europe', 'Asia-Pacific', etc.
    iata_code VARCHAR(3),
    latitude NUMERIC(10, 7) NOT NULL,
    longitude NUMERIC(10, 7) NOT NULL,
    bounding_box JSONB, -- [south, north, west, east]
    currency_code VARCHAR(3) DEFAULT 'USD',
    cost_of_living_index NUMERIC(5, 2) DEFAULT 100.00, -- Base 100 = NYC
    is_popular BOOLEAN DEFAULT FALSE,
    image_url TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_dest_name_country UNIQUE (city, country)
);
CREATE INDEX idx_dest_normalized_name ON destinations(normalized_name);
CREATE INDEX idx_dest_macro_region ON destinations(macro_region);

-- 4. Trips Master Table
CREATE TABLE trips (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    destination_id UUID REFERENCES destinations(id) ON DELETE SET NULL,
    destination_name VARCHAR(200) NOT NULL,
    duration_days INT NOT NULL CHECK (duration_days BETWEEN 1 AND 30),
    budget_tier budget_tier_type NOT NULL DEFAULT 'moderate',
    travel_dynamic travel_dynamic_type NOT NULL DEFAULT 'Solo',
    target_interests TEXT[] DEFAULT '{}',
    start_date DATE,
    end_date DATE,
    status trip_status_type DEFAULT 'ACTIVE',
    raw_ai_plan JSONB, -- Raw structured backup of the generated plan
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_trips_user_id ON trips(user_id);
CREATE INDEX idx_trips_destination_id ON trips(destination_id);

-- 5. Trip Daily Schedules
CREATE TABLE trip_days (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    day_number INT NOT NULL,
    day_title VARCHAR(200) NOT NULL,
    theme_summary TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_trip_day UNIQUE (trip_id, day_number)
);
CREATE INDEX idx_trip_days_trip_id ON trip_days(trip_id);

-- 6. Daily Activities Table
CREATE TABLE activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_day_id UUID NOT NULL REFERENCES trip_days(id) ON DELETE CASCADE,
    time_slot VARCHAR(50) NOT NULL, -- e.g., '09:00 AM - 11:30 AM'
    title VARCHAR(200) NOT NULL,
    description TEXT,
    location_name VARCHAR(200),
    latitude NUMERIC(10, 7),
    longitude NUMERIC(10, 7),
    estimated_cost NUMERIC(10, 2) DEFAULT 0.00,
    currency VARCHAR(3) DEFAULT 'USD',
    category poi_category_type DEFAULT 'sight',
    sort_order INT DEFAULT 0
);
CREATE INDEX idx_activities_trip_day ON activities(trip_day_id);

-- 7. Budget Estimates Table
CREATE TABLE budget_estimates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_id UUID NOT NULL UNIQUE REFERENCES trips(id) ON DELETE CASCADE,
    total_budget NUMERIC(12, 2) NOT NULL,
    accommodation_est NUMERIC(12, 2) NOT NULL,
    flights_est NUMERIC(12, 2) NOT NULL,
    food_est NUMERIC(12, 2) NOT NULL,
    transport_est NUMERIC(12, 2) NOT NULL,
    shopping_est NUMERIC(12, 2) NOT NULL,
    extra_buffer_est NUMERIC(12, 2) NOT NULL,
    currency_code VARCHAR(3) DEFAULT 'USD',
    exchange_rate_to_usd NUMERIC(10, 6) DEFAULT 1.000000,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 8. Actual Expense Ledger Records Table
CREATE TABLE expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    amount NUMERIC(12, 2) NOT NULL,
    currency_code VARCHAR(3) DEFAULT 'USD',
    category expense_category_type NOT NULL,
    description VARCHAR(255) NOT NULL,
    receipt_url TEXT,
    expense_date DATE DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_expenses_trip_user ON expenses(trip_id, user_id);

-- 9. Saved Points of Interest (POI) & Bookmarks Table
CREATE TABLE saved_places (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    destination_id UUID REFERENCES destinations(id) ON DELETE SET NULL,
    name VARCHAR(200) NOT NULL,
    category poi_category_type NOT NULL,
    latitude NUMERIC(10, 7) NOT NULL,
    longitude NUMERIC(10, 7) NOT NULL,
    description TEXT,
    address TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_saved_places_user ON saved_places(user_id);

-- 10. AI Chat Conversations Table
CREATE TABLE chat_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE, -- Nullable for anonymous guests
    session_title VARCHAR(150) DEFAULT 'Travel Planning Conversation',
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_chat_sessions_user ON chat_sessions(user_id);

-- 11. AI Chat Messages Table
CREATE TABLE chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
    sender_role chat_sender_type NOT NULL,
    message_content TEXT NOT NULL,
    metadata JSONB, -- Coordinates, suggested chips, or deal recommendations
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_chat_messages_session ON chat_messages(session_id, created_at ASC);
```

---

## 6. END-TO-END REST & SERVER-SIDE API ARCHITECTURE

All API endpoints follow RESTful conventions, employ strict Zod input validation, authenticate via signed `HttpOnly` JWT cookies, and return standard JSON error structures (`{ success: false, error: { code, message, details } }`).

### 6.1 Authentication Endpoints (`/api/auth`)

#### `POST /api/auth/register`
- **Purpose:** Registers a new user account, hashes password via Argon2id, creates default `user_preferences`, and issues a secure auth session.
- **Request Payload:**
```json
{
  "name": "Alex Mercer",
  "email": "alex@example.com",
  "password": "SecurePassword123!"
}
```
- **Response (201 Created):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "c7a8e2b1-9f3d-4c5e-8b1a-2d3e4f5a6b7c",
      "email": "alex@example.com",
      "fullName": "Alex Mercer",
      "username": "alex_mercer",
      "avatarUrl": "✈️"
    }
  }
}
```

#### `POST /api/auth/login`
- **Purpose:** Verifies email and password, writes encrypted JWT cookie, returns authenticated user object.
- **Request Payload:**
```json
{
  "email": "alex@example.com",
  "password": "SecurePassword123!"
}
```
- **Response (200 OK):** Sets cookie `tp_auth_token=<jwt>; HttpOnly; Secure; SameSite=Strict; Path=/`.

#### `POST /api/auth/logout` & `GET /api/auth/me`
- **Purpose:** Invalidates session cookie / returns currently authenticated user profile.

---

### 6.2 Destination Endpoints (`/api/destinations`)

#### `GET /api/destinations/search?q={query}&region={region}`
- **Purpose:** Global autocomplete and search across cities and countries worldwide. Queries local database cache first; falls back to OpenStreetMap Nominatim Geocoding API if unknown.
- **Response (200 OK):**
```json
{
  "success": true,
  "count": 2,
  "data": [
    {
      "id": "d1a2b3c4-0000-0000-0000-000000000001",
      "name": "Tokyo, Japan",
      "city": "Tokyo",
      "country": "Japan",
      "macroRegion": "Asia-Pacific",
      "iataCode": "HND",
      "coordinates": { "lat": 35.6762, "lng": 139.6503 },
      "currencyCode": "JPY",
      "isPopular": true
    }
  ]
}
```

#### `GET /api/destinations/:id/details`
- **Purpose:** Returns comprehensive destination intelligence: weather, currency exchange, cost-of-living multiplier, and popular attractions.

---

### 6.3 AI Itinerary Planner Endpoints (`/api/itinerary`)

#### `POST /api/itinerary/generate` (Supports Server-Sent Events / SSE Streaming)
- **Purpose:** Communicates server-side with Google Gemini 1.5 Pro to generate a comprehensive, day-by-day travel itinerary with exact times, activities, estimated costs, and geocoordinates.
- **Request Payload:**
```json
{
  "destination": "Kyoto, Japan",
  "durationDays": 4,
  "budgetTier": "moderate",
  "travelDynamic": "Couple",
  "interests": ["Foodie Exploration", "Historic Sites", "Eco Nature"],
  "currency": "USD"
}
```
- **Response (200 OK - Structured JSON):**
```json
{
  "success": true,
  "data": {
    "tripId": "f9a1b2c3-4d5e-6f7a-8b9c-0d1e2f3a4b5c",
    "destination": "Kyoto, Japan",
    "durationDays": 4,
    "budgetTier": "moderate",
    "currency": "USD",
    "estimatedTotalCost": 1280.00,
    "days": [
      {
        "dayNumber": 1,
        "title": "Ancient Temples & Bamboo Groves",
        "theme": "Historical & Natural Immersion",
        "timeline": [
          {
            "timeSlot": "08:30 AM - 11:00 AM",
            "title": "Arashiyama Bamboo Grove & Tenryu-ji Temple",
            "description": "Walk through towering emerald bamboo paths and explore the UNESCO World Heritage Zen garden.",
            "locationName": "Arashiyama, Ukyo Ward, Kyoto",
            "coordinates": { "lat": 35.0170, "lng": 135.6713 },
            "estimatedCost": 15.00,
            "category": "tourism"
          },
          {
            "timeSlot": "12:00 PM - 01:30 PM",
            "title": "Traditional Kaiseki Lunch at Arashiyama Yoshimura",
            "description": "Handmade buckwheat soba noodles with scenic river views.",
            "locationName": "Togetsukyo Bridge, Kyoto",
            "coordinates": { "lat": 35.0125, "lng": 135.6776 },
            "estimatedCost": 35.00,
            "category": "dining"
          }
        ]
      }
    ]
  }
}
```

---

### 6.4 Budget & Multi-Currency Endpoints (`/api/budget`)

#### `POST /api/budget/calculate`
- **Purpose:** Executes global dynamic cost calculation based on destination cost-of-living indices, duration, traveler dynamic, and comfort tier.
- **Request Payload:**
```json
{
  "destination": "Paris, France",
  "durationDays": 5,
  "travelersCount": 2,
  "budgetTier": "moderate",
  "targetCurrency": "EUR"
}
```
- **Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "targetCurrency": "EUR",
    "exchangeRateToUSD": 0.92,
    "isRealTimePricing": false,
    "pricingDisclaimer": "Calculated via Global Destination Index & Purchasing Power Parity (PPP). Actual flight and lodging rates vary by season.",
    "breakdown": {
      "accommodation": { "min": 600, "expected": 750, "max": 950 },
      "flight": { "min": 500, "expected": 680, "max": 900 },
      "food": { "min": 350, "expected": 450, "max": 600 },
      "transport": { "min": 100, "expected": 150, "max": 220 },
      "shopping": { "min": 150, "expected": 250, "max": 400 },
      "extra": { "min": 80, "expected": 120, "max": 200 }
    },
    "summary": {
      "totalEstimatedMin": 1780,
      "totalEstimatedExpected": 2400,
      "totalEstimatedMax": 3270
    }
  }
}
```

#### `GET /api/budget/currencies` & `POST /api/budget/expenses`
- **Purpose:** Fetches live foreign exchange rates / Logs actual expense transactions to the persistent ledger.

---

### 6.5 Geospatial & Places Endpoints (`/api/map`)

#### `GET /api/map/places?lat={lat}&lng={lng}&radius={meters}&category={category}`
- **Purpose:** Queries live OpenStreetMap Overpass POI nodes within radius for sightseeing, lodging, or dining around any coordinate worldwide.

---

### 6.6 AI Travel Concierge Endpoints (`/api/chatbot`)

#### `POST /api/chatbot/message`
- **Purpose:** Submits user travel inquiries to Google Gemini with conversation history memory and system prompts enforcing actionable, structured travel guidance.

---

## 7. WORLDWIDE DESTINATION SEARCH & GEOCODING STRATEGY

### 7.1 Multi-Tier Search & Geocoding Pipeline
To fulfill the requirement that **a user can search ANY destination in the world** without relying on a static 32-city array:

```mermaid
flowchart TD
    UserQuery[User Types Query: 'Kyoto, Japan' or 'Interlaken'] --> Debounce[Client Debounce 300ms]
    Debounce --> LocalCache{In Local Postgres DB?}
    LocalCache -->|Yes| ReturnResults[Return Stored Destination & Coordinates]
    LocalCache -->|No| NominatimGeocode[Call OpenStreetMap Nominatim Geocoding API]
    NominatimGeocode --> GeocodeCheck{Valid Location Returned?}
    GeocodeCheck -->|Yes| Normalize[Extract City, Country, Lat, Lng, BoundingBox]
    Normalize --> FetchCountryInfo[Enrich with Currency & PPP Cost Index]
    FetchCountryInfo --> SaveDB[(Store New Destination in PostgreSQL)]
    SaveDB --> ReturnResults
    GeocodeCheck -->|No| MapboxFallback[Fallback to Mapbox Geocoding API]
    MapboxFallback --> ReturnResults
```

### 7.2 Automatic Destination Enrichment Algorithm
When a user searches for an uncataloged destination (e.g., "Reykjavik, Iceland" or "Cusco, Peru"):
1. **Geocoding:** `https://nominatim.openstreetmap.org/search?q={query}&format=json&addressdetails=1` returns bounding box, coordinates, country code, and address components.
2. **Currency Mapping:** Resolves ISO 3166-1 alpha-2 country code to local currency (e.g., `IS` -> `ISK`, `PE` -> `PEN`, `CH` -> `CHF`).
3. **Purchasing Power Parity (PPP) Cost Index:** Links to country-level Cost of Living Index dataset ($I_{COL}$, base 100 = New York City).
4. **Permanent Caching:** The new destination record is committed to PostgreSQL so subsequent searches hit the local index in under 15ms.

---

## 8. GLOBAL BUDGET PLANNING & MULTI-CURRENCY CALCULATION ENGINE

### 8.1 The Algorithmic Formula
The budget engine must not depend on static numbers. It calculates destination-specific costs dynamically using the following formula:

$$\text{Cost}_{\text{category}} = \text{BaseRate}_{\text{category}} \times \left(\frac{I_{COL}}{100}\right) \times M_{\text{tier}} \times M_{\text{dynamic}} \times \text{Duration} \times \text{FX}$$

Where:
- $\text{BaseRate}_{\text{category}}$: Global baseline daily cost in USD (e.g., Food = \$45/day, Transport = \$18/day, Moderate Hotel = \$110/night).
- $I_{COL}$: Cost of Living Index of the destination country/city ($I_{COL} \approx 135$ for Zurich, $45$ for Bali, $28$ for Goa, $100$ for NYC).
- $M_{\text{tier}}$: Comfort Tier Multiplier:
  - $\text{Budget} = 0.55$
  - $\text{Moderate} = 1.00$
  - $\text{Luxury} = 2.65$
- $M_{\text{dynamic}}$: Travel Group Dynamic Multiplier:
  - $\text{Solo} = 1.0$ (bears full lodging burden)
  - $\text{Couple} = 1.65$ (shared lodging efficiency)
  - $\text{Family (4)} = 2.90$ (suite lodging, higher grocery/ticket ratio)
  - $\text{Friends (3)} = 2.25$ (split accommodation)
- $\text{Duration}$: Number of days.
- $\text{FX}$: Real-time foreign exchange multiplier from open exchange rate service ($1.0$ for USD, $0.92$ for EUR, $83.5$ for INR, $155.2$ for JPY).

### 8.2 Distinguishing Provider Prices vs. Algorithmic Estimates
To ensure user trust and transparency:
- **Badge A: "Verified Partner Rate"** (Green badge) – Used when live GDS/OTA API data (e.g., Amadeus) confirms exact room/seat availability.
- **Badge B: "Estimated Market Range"** (Amber badge with tooltip) – Used when pricing is computed via the algorithmic budget engine, displaying both min and max expected boundaries:
  > *"Estimated based on seasonal trends and local purchasing power parity. Exact rates may fluctuate."*

---

## 9. EXTERNAL API INTEGRATION ARCHITECTURE

```
+---------------------------------------------------------------------------------------------------------+
|                                    EXTERNAL API INTEGRATIONS BLUEPRINT                                  |
+---------------------+-------------------------------+---------------------------------------------------+
| Service Domain      | Primary Provider & Endpoint   | Purpose & Fallback Strategy                       |
+---------------------+-------------------------------+---------------------------------------------------+
| Large Language Model| Google Gemini 1.5 Pro / Flash | Server-side structured itinerary generation and   |
| (AI)                | @google/genai SDK             | concierge dialog; fallback to Gemini 1.5 Flash.   |
| Geospatial Geocoding| OpenStreetMap Nominatim API   | Global city/hub search; fallback to Mapbox        |
|                     | /search?q={query}             | Geocoding v5 if Nominatim rate limit is reached.  |
| Points of Interest  | Overpass API / OpenStreetMap  | Live retrieval of museums, dining, and hotels by  |
| (POI Maps)          | /api/interpreter              | latitude/longitude bounding box.                  |
| Vector Map Tiles    | OpenStreetMap Standard Tiles  | Leaflet vector tile rendering; cached client-side |
|                     | tile.openstreetmap.org        | via standard HTTP browser cache headers.          |
| Foreign Exchange    | Open Exchange Rates /         | Real-time currency conversions across 160+ world  |
| Rates (FX)          | ExchangeRate-API (v6)         | currencies; cached in Redis for 12 hours.         |
| Weather Forecasts   | OpenWeatherMap One Call 3.0   | 7-day climate & temperature forecasts embedded    |
|                     | /data/3.0/onecall             | directly into itinerary daily cards.              |
| Flight & Lodging    | Amadeus for Developers API /  | Live flight schedules and hotel inventory search; |
| Market Data         | SerpApi Google Travel Engine  | fallback to algorithmic range estimator engine.   |
+---------------------+-------------------------------+---------------------------------------------------+
```

---

## 10. PAGE-BY-PAGE IMPLEMENTATION BLUEPRINT

### Page 1: Home (`index.html` $\rightarrow$ `src/app/page.tsx`)
- **Existing Elements Preserved:** Navbar brand 🧳 TripPlanner, hero headline "Plan Your Dream Vacation", search input `#destination-search`, search button `handleSearch()`, 4 tool shortcut cards, trending destination cards.
- **Features to Redesign:** Connect `#destination-search` to worldwide autocomplete dropdown; replace hardcoded trending card prices with live budget engine estimates; add session-aware navbar greeting ("Hello, Alex 👋" vs "Login / Sign Up").
- **APIs Required:** `GET /api/destinations/search`, `GET /api/destinations/trending`, `GET /api/auth/me`.
- **Database Tables:** `destinations`, `users`.

### Page 2: Destinations (`search.html` $\rightarrow$ `src/app/search/page.tsx`)
- **Existing Elements Preserved:** Search container `#destination-search-bar`, `#search-autocomplete-box`, `#region-tabs-row`, `#destinations-cards-grid`.
- **Features to Redesign:** Eliminate 32-city limit; implement global geocoding autocomplete with 300ms debounce; read and parse URL search query parameter (`?query=...`); clicking a destination directly passes selected metadata to the AI Planner.
- **APIs Required:** `GET /api/destinations/search?q={query}&region={region}`.
- **Database Tables:** `destinations`.

### Page 3: AI Planner (`planner.html` $\rightarrow$ `src/app/planner/page.tsx`)
- **Existing Elements Preserved:** Split-screen layout, form `#itineraryForm`, fields `#dest-input`, `#days-input`, `#budget-input`, `#type-input`, 6 interest chips (`toggleInterest`), output container `#output-canvas`, placeholder `#canvas-placeholder`.
- **Features to Redesign:** Implement the missing JavaScript engine; add streaming SSE loading states; render structured day-by-day cards (`.day-card`, `.timeline-item`); parse incoming URL parameters (`?dest=...`); add "Save Itinerary to Profile" and "Export PDF" buttons.
- **APIs Required:** `POST /api/itinerary/generate`, `POST /api/trips/save`.
- **Database Tables:** `trips`, `trip_days`, `activities`, `destinations`.

### Page 4: Budget Calculator (`budget.html` $\rightarrow$ `src/app/budget/page.tsx`)
- **Existing Elements Preserved:** Two-column ledger grid, `#input-limit`, `#exp-hotel`, `#exp-flight`, `#exp-food`, `#exp-transport`, `#exp-shopping`, `#exp-extra`, metrics `#val-total`, `#val-spent`, `#val-remaining`, dynamic SVG `#pie-svg` ($C \approx 100$), legend `#chart-legend`.
- **Features to Redesign:** Add multi-currency selector (USD, EUR, GBP, JPY, INR, AED); provide "Auto-Populate from AI Trip Plan" button; add persistent expense log ledger table with date and category; overdraft visual cues.
- **APIs Required:** `POST /api/budget/calculate`, `GET /api/budget/currencies`, `POST /api/expenses`.
- **Database Tables:** `budget_estimates`, `expenses`, `trips`.

### Page 5: Hotels & Flights (`recommendations.html` $\rightarrow$ `src/app/recommendations/page.tsx`)
- **Existing Elements Preserved:** Channel tabs `#tab-hotels` and `#tab-flights`, grid viewport `#marketplace-cards-viewport`, card structure (`.deal-card`, `.deal-price-tag`, `.btn-booking-action`).
- **Features to Redesign:** Replace 6 static deals with dynamic live query by destination; add date and traveler filter bar; clearly distinguish verified partner bookings from estimated market averages.
- **APIs Required:** `GET /api/marketplace/deals?destination={name}&type={hotels|flights}`.
- **Database Tables:** `destinations`, `saved_places`.

### Page 6: Interactive Map (`map.html` $\rightarrow$ `src/app/map/page.tsx`)
- **Existing Elements Preserved:** Leaflet map canvas `#map-rendering-canvas`, sidebar `#discovered-places-feed`, search form `handleMapSearchFocus`, filter buttons `#layer-all`, `#layer-tourism`, `#layer-lodging`, `#layer-dining`, location button `geolocateClientDevice()`.
- **Features to Redesign:** Replace Bengaluru hardcoded coordinates with dynamic global geocoding; integrate OpenStreetMap Overpass POI API to plot real sights, hotels, and restaurants anywhere in the world; clicking a POI provides an "Add to Itinerary" action.
- **APIs Required:** `GET /api/map/geocode?q={city}`, `GET /api/map/places?lat={lat}&lng={lng}&category={type}`.
- **Database Tables:** `saved_places`, `destinations`.

### Page 7: AI Chatbot (`chatbot.html` $\rightarrow$ `src/app/chatbot/page.tsx`)
- **Existing Elements Preserved:** Split viewport, suggestion cards (`triggerSuggestedChat`), message stream `#chat-stream-viewport`, input form `#chat-input-form`, `#chat-message-field`, `.assistant-mode` and `.user-mode` bubble styling.
- **Features to Redesign:** Fix nested `<button>` syntax error in HTML; connect to Google Gemini API with conversational session context; add real typing indicator; allow assistant to generate rich UI action chips (e.g., "Add Paris Itinerary to Planner").
- **APIs Required:** `POST /api/chatbot/message`, `GET /api/chatbot/sessions`.
- **Database Tables:** `chat_sessions`, `chat_messages`.

### Page 8: Profile (`profile.html` $\rightarrow$ `src/app/profile/page.tsx`)
- **Existing Elements Preserved:** Sidebar profile card `#profile-avatar`, `#card-display-name`, `#card-display-username`, stats row `#stat-trips`, `#stat-budget`, `#stat-countries`, settings form `#profile-settings-form` (`#profile-name`, `#profile-username`, `#profile-email`, `#profile-pace`).
- **Features to Redesign:** Fix 404 script blocker; dynamically calculate stats from the database (`SELECT COUNT(*) FROM trips`); display interactive list of saved trips with direct links to view or edit itineraries.
- **APIs Required:** `GET /api/profile`, `PUT /api/profile`, `GET /api/trips/my-trips`.
- **Database Tables:** `users`, `user_preferences`, `trips`, `expenses`.

### Page 9: Authentication (`login.html` $\rightarrow$ `src/app/login/page.tsx`)
- **Existing Elements Preserved:** Dual-mode sliding frame `#auth-card-frame`, triggers `#trigger-login`, `#trigger-signup`, login form `#login-form`, signup form `#signup-form`.
- **Features to Redesign:** Replace insecure plain-text `localStorage` logic with secure server-side Argon2 hashing and `HttpOnly` JWT cookie issuance; add client-side input validation with friendly error banners.
- **APIs Required:** `POST /api/auth/login`, `POST /api/auth/register`.
- **Database Tables:** `users`, `user_preferences`.

---

## 11. RECOMMENDED PROJECT FOLDER STRUCTURE

```
tripplanner-2.0/
├── .env.example
├── .gitignore
├── next.config.ts
├── package.json
├── tsconfig.json
├── tailwind.config.ts
├── prisma/
│   ├── schema.prisma              # Master Prisma Relational Schema
│   └── migrations/                # Version-controlled DB migrations
├── public/
│   ├── images/                    # Local image assets
│   └── favicon.ico
├── src/
│   ├── app/                       # Next.js 15 App Router
│   │   ├── layout.tsx             # Global Root Layout (Fonts, Header, Footer)
│   │   ├── page.tsx               # Home Page (index.html equivalent)
│   │   ├── search/page.tsx        # Destinations Explorer (search.html)
│   │   ├── planner/page.tsx       # AI Planner (planner.html)
│   │   ├── budget/page.tsx        # Budget Calculator (budget.html)
│   │   ├── recommendations/page.tsx # Hotels & Flights (recommendations.html)
│   │   ├── map/page.tsx           # Interactive Leaflet Map (map.html)
│   │   ├── chatbot/page.tsx       # AI Concierge Chatbot (chatbot.html)
│   │   ├── profile/page.tsx       # User Profile (profile.html)
│   │   ├── login/page.tsx         # Auth Login/Signup (login.html)
│   │   └── api/                   # Server API Route Handlers
│   │       ├── auth/
│   │       │   ├── login/route.ts
│   │       │   ├── register/route.ts
│   │       │   ├── logout/route.ts
│   │       │   └── me/route.ts
│   │       ├── destinations/
│   │       │   ├── search/route.ts
│   │       │   └── [id]/route.ts
│   │       ├── itinerary/
│   │       │   └── generate/route.ts
│   │       ├── budget/
│   │       │   ├── calculate/route.ts
│   │       │   └── currencies/route.ts
│   │       ├── marketplace/
│   │       │   └── deals/route.ts
│   │       ├── map/
│   │       │   ├── geocode/route.ts
│   │       │   └── places/route.ts
│   │       ├── chatbot/
│   │       │   └── message/route.ts
│   │       └── profile/route.ts
│   ├── components/                # Modular Reusable React UI Components
│   │   ├── layout/
│   │   │   ├── Navbar.tsx         # Global Top Navbar (Exact ID & Brand Hooks)
│   │   │   └── Footer.tsx
│   │   ├── budget/
│   │   │   ├── BudgetLedgerForm.tsx # Input fields with oninput hooks
│   │   │   └── SvgPieChart.tsx    # Exact SVG dasharray math component
│   │   ├── planner/
│   │   │   ├── ParameterPanel.tsx # Sticky configuration controls
│   │   │   └── TimelineFeed.tsx   # Structured day card feed
│   │   ├── map/
│   │   │   ├── LeafletMapCanvas.tsx # Client-rendered Leaflet component
│   │   │   └── PlacesFeed.tsx     # Discovered POI list
│   │   └── chatbot/
│   │       ├── ChatConsole.tsx
│   │       └── MessageBubble.tsx
│   ├── lib/                       # Backend Infrastructure & Shared Utilities
│   │   ├── prisma.ts              # Prisma Client Singleton Instance
│   │   ├── auth.ts                # Argon2 hashing & JWT cookie verification
│   │   ├── ai/
│   │   │   ├── gemini.ts          # Google Gemini Client & Schema Prompts
│   │   │   └── schemas.ts         # Zod schemas for AI JSON output
│   │   ├── geo/
│   │   │   ├── nominatim.ts       # OpenStreetMap Geocoding Client
│   │   │   └── overpass.ts        # POI radius query engine
│   │   ├── currency/
│   │   │   └── exchangeRate.ts    # FX conversion & caching
│   │   └── budgetEngine.ts        # Algorithmic Cost & Multiplier Engine
│   ├── styles/
│   │   └── globals.css            # Retained CSS Variables from css/style.css
│   └── types/                     # Shared TypeScript Interfaces
│       ├── itinerary.ts
│       ├── budget.ts
│       ├── destination.ts
│       └── user.ts
```

---

## 12. SECURITY, AUTHENTICATION & CONFIGURATION FRAMEWORK

### 12.1 Security Controls & Defense-in-Depth

```
+---------------------------------------------------------------------------------------------------------+
|                                    APPLICATION SECURITY MATRIX                                          |
+--------------------------+------------------------------------------------------------------------------+
| Security Dimension       | Production Implementation Standard                                           |
+--------------------------+------------------------------------------------------------------------------+
| Password Cryptography    | Argon2id algorithm (timeCost: 3, memoryCost: 65536, parallelism: 4).         |
|                          | Completely eliminates plain-text storage in localStorage.                    |
| Session Management       | Encrypted JWT stored exclusively in HttpOnly, Secure, SameSite=Strict cookies|
|                          | with a 7-day rolling expiry.                                                 |
| API Key Protection       | Private API keys (GEMINI_API_KEY, AMADEUS_SECRET, DATABASE_URL) stored in    |
|                          | server-side .env and NEVER exposed to frontend bundles or client JS.         |
| Route Authorization      | Next.js Middleware (`middleware.ts`) intercepting `/profile/*`, `/planner/*`,|
|                          | and protected API mutations, redirecting unauthenticated users to `/login`.  |
| Rate Limiting & DoS      | Upstash Redis token-bucket rate limiter:                                     |
|                          | - AI Generation: 10 requests / min per IP.                                   |
|                          | - Geocoding: 30 requests / min per IP.                                       |
|                          | - Auth endpoints: 5 attempts / 15 mins per IP (brute-force defense).         |
| Input Sanitization       | Zod schemas on all API inputs; DOMPurify on AI chat bubbles to prevent XSS.  |
| Database Isolation       | Parameterized queries via Prisma ORM preventing SQL injection; RLS policies  |
|                          | on Supabase/PostgreSQL ensuring users only access their own trips.           |
+--------------------------+------------------------------------------------------------------------------+
```

---

## 13. TECHNICAL RISKS, BOTTLENECKS & MITIGATION STRATEGIES

1. **Risk: External LLM API Rate Limits or Latency Spikes during Itinerary Generation**  
   *Mitigation:* Implement Server-Sent Events (SSE) streaming so the user immediately sees Day 1 while Day 2–5 continue generating. Cache popular destination itineraries in Redis for 24 hours.
2. **Risk: Leaflet Window Undefined SSR Crashes in Next.js**  
   *Mitigation:* Leaflet touches `window` and `document`. The map component must be loaded dynamically using Next.js `dynamic(() => import('@/components/map/LeafletMapCanvas'), { ssr: false })`.
3. **Risk: OpenStreetMap Nominatim Rate Limits (1 request/sec policy)**  
   *Mitigation:* Implement a 300ms debounce on the frontend search bar, cache all geocoded cities permanently in PostgreSQL, and maintain an automatic fallback to the Mapbox Geocoding API.
4. **Risk: Currency Volatility & Outdated Exchange Rates**  
   *Mitigation:* Fetch daily rates from ExchangeRate-API via a scheduled cron job and cache in Redis with a 12-hour TTL. Fall back to static parity tables if the external FX service is unreachable.

---

## 14. PHASE-WISE IMPLEMENTATION ROADMAP & CLEAR ACCEPTANCE CRITERIA

```mermaid
flowchart LR
    Phase1[Phase 1: Codebase Audit & Architecture Planning] --> Phase2[Phase 2: Database & Auth Infrastructure]
    Phase2 --> Phase3[Phase 3: Core AI Planner & Budget Engine]
    Phase3 --> Phase4[Phase 4: Geospatial Map & Worldwide Search]
    Phase4 --> Phase5[Phase 5: Marketplace & AI Concierge]
    Phase5 --> Phase6[Phase 6: E2E Verification & Deployment]
```

### Phase 2: Foundation, Database & Secure Authentication
- **Tasks:** Initialize Next.js 15 TypeScript project; configure Prisma ORM with PostgreSQL; establish Argon2 auth and session cookies; migrate `login.html` and `profile.html`.
- **Acceptance Criteria:** User can register, log in, view persistent profile preferences, and receive secure `HttpOnly` session cookies. Passwords are never visible in client storage.

### Phase 3: Worldwide Destination Search, AI Planner & Budget Engine
- **Tasks:** Build `/api/destinations/search` with Nominatim geocoding; integrate Gemini 1.5 Pro for `/api/itinerary/generate`; implement dynamic SVG budget calculator with multi-currency support (`budget.html`).
- **Acceptance Criteria:** User can search any global city; itinerary generation produces a validated day-by-day timeline; budget calculator accurately computes PPP-adjusted breakdowns with live SVG pie chart updates.

### Phase 4: Geospatial Interactive Map & Discovered Places
- **Tasks:** Implement `dynamic(() => LeafletMap, { ssr: false })`; integrate Overpass API for tourism/lodging/dining POI markers; connect search bar to geocode and pan map anywhere in the world.
- **Acceptance Criteria:** Searching "Tokyo" pans to Tokyo, displays local attraction pins, and allows clicking POIs to view rich popups without console errors.

### Phase 5: Deals Marketplace & Conversational AI Concierge
- **Tasks:** Upgrade `recommendations.html` with destination-filtered lodging/flight feeds; upgrade `chatbot.html` with real Gemini LLM streaming; resolve HTML syntax errors.
- **Acceptance Criteria:** Chatbot answers multi-turn travel questions with contextual intelligence; marketplace displays realistic, destination-aligned deals with transparent estimate disclaimers.

### Phase 6: End-to-End Integration, UI Polish & Production Hardening
- **Tasks:** Verify all 9 views; ensure zero console errors; run load testing; implement rate limiters; verify mobile responsiveness across iOS/Android viewports.
- **Acceptance Criteria:** Lighthouse score $\ge 90$ on desktop; 100% of DOM IDs from original codebase preserved; full test suite passing.

---

## 15. CONCLUSION & ARCHITECTURAL SIGN-OFF

The TripPlanner codebase contains well-designed visual templates and established CSS design tokens, but suffered from critical script path misplacements (`js/js/js/planner.js`), a broken AI planner, insecure client-only authentication, and a 32-city search limitation.

This architectural blueprint establishes the definitive technical master plan to transform TripPlanner into a robust, full-stack, enterprise-grade platform supporting **any destination worldwide**.

**Status:** Phase 1 Complete. Awaiting User Sign-Off to proceed to Phase 2 (Implementation).
