# TripPlanner 2.0 – Project Structure & VS Code Navigation Guide

## 1. Directory Tree Architecture

TripPlanner 2.0 is organized into clean, functional domains:
- **`frontend/`**: Canonical frontend source code (`pages/`, `css/`, `js/`, `assets/`, `components/`) and UI architecture documentation.
- **`backend/`**: Architectural documentation, API master catalogs, services, and integration guides.
- **`database/`**: Prisma schema documentation, Supabase database model descriptions, and migration guide.
- **`shared/`**: Shared TypeScript types, API contracts, and common constants.
- **`docs/`**: Comprehensive developer guides, architecture specifications, and historical reports.
- **`public/`**: Next.js 15 runtime static assets (`.html`, `.css`, `.js`, hero images) synced automatically from `frontend/` via `scripts/sync-frontend.js`.
- **`src/`**: Active runtime server source code (`app/api/` route handlers, `services/`, and `lib/` engines).
- **`scripts/`**: Verification, synchronization, and test execution suites (auth, geo, trips, budget, frontend E2E, Supabase DB, sync-frontend).
- **`tests/`**: Unit, integration, and E2E test documentation.

```text
TripPlanner/
│
├── frontend/                                   # Canonical Frontend Source & Hub
│   ├── pages/                                  # Source HTML page views (9 views)
│   ├── css/                                    # Master stylesheet (style.css)
│   ├── js/                                     # JavaScript client controllers (10 files)
│   ├── assets/                                 # Media assets (hero-slides, icons, fonts)
│   ├── components/                             # Reusable UI component specifications
│   └── FRONTEND_DOCUMENTATION.md               # Master frontend architecture document
│
├── backend/                                    # Backend architectural hub
│   ├── api/                                    # API route catalog & contract specs
│   │   └── DOCUMENTATION.md                    # Master catalog of all 24 API routes
│   ├── services/                               # Business service specifications
│   ├── authentication/                         # Session, Argon2id & cookie guides
│   ├── integrations/                           # Geoapify, OpenTravel & image providers
│   ├── validation/                             # Zod validation schema contracts
│   ├── utilities/                              # Server helpers, rate limits & responses
│   └── BACKEND_DOCUMENTATION.md                # Master backend architecture document
│
├── database/                                   # Database architecture & reference
│   ├── migrations/                             # Migration history & safety documentation
│   └── DATABASE_DOCUMENTATION.md               # Master 11-table ERD & Supabase pooler guide
│
├── shared/                                     # Shared code contracts & types
│   ├── types/                                  # TypeScript interfaces & API contracts
│   ├── constants/                              # Session, currency & cookie constants
│   ├── utilities/                              # Shared validation & sanitization specs
│   └── SHARED_DOCUMENTATION.md                 # Shared architecture documentation
│
├── docs/                                       # Project documentation
│   ├── archive/                                # Archived development reports & logs
│   ├── API_DOCUMENTATION.md                    # API route reference
│   ├── ARCHITECTURE.md                         # High-level architecture summary
│   ├── PROJECT_STRUCTURE.md                    # System organization & layout guide (this file)
│   └── README.md                               # Documentation index
│
├── public/                                     # Next.js 15 Runtime Static Assets (Synced)
│   ├── index.html                              # Homepage & hero search
│   ├── login.html                              # Auth portal (login / register)
│   ├── search.html                             # Destination & attractions explorer
│   ├── planner.html                            # Interactive trip & itinerary builder
│   ├── budget.html                             # Budget tracking & expense manager
│   ├── profile.html                            # User preferences & saved places
│   ├── map.html                                # Leaflet interactive map
│   ├── chatbot.html                            # AI travel assistant
│   ├── recommendations.html                    # AI curated travel suggestions
│   ├── css/
│   │   └── style.css                           # Master stylesheet & CSS variables
│   ├── js/
│   │   ├── app.js                              # Main app coordinator & navbar
│   │   ├── auth.js                             # Client authentication & sessions
│   │   ├── destinations.js                     # Geographic discovery & filters
│   │   ├── planner.js                          # Trip day & activity management
│   │   ├── budget.js                           # Budget limits & expense logging
│   │   ├── profile.js                          # User profile settings & bookmarks
│   │   ├── chatbot.js                          # AI conversational assistant
│   │   ├── recommendations.js                  # Travel recommendations engine
│   │   ├── map.js                              # Leaflet tile & marker engine
│   │   └── ui-utils.js                         # DOM helpers, toast & debounce utils
│   └── images/                                 # Hero slideshow WebP images
│
├── src/                                        # Next.js 15 Active Application Source
│   ├── app/
│   │   ├── api/                                # 24 Next.js HTTP Route Handlers
│   │   │   ├── activities/[activityId]/route.ts
│   │   │   ├── auth/ (login, logout, me, register)
│   │   │   ├── days/ ([dayId], [dayId]/activities)
│   │   │   ├── expenses/[expenseId]/route.ts
│   │   │   ├── geo/ (cities, countries, discover, images, search)
│   │   │   ├── health/route.ts
│   │   │   ├── profile/route.ts
│   │   │   ├── saved-places/ (saved-places, [placeId])
│   │   │   └── trips/ (trips, [tripId], budget, days, expenses)
│   │   ├── favicon.ico
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── services/                               # 10 Decoupled Domain Services
│   │   ├── activityService.ts
│   │   ├── budgetService.ts
│   │   ├── dayService.ts
│   │   ├── expenseService.ts
│   │   ├── profileService.ts
│   │   ├── savedPlaceService.ts
│   │   ├── sessionService.ts
│   │   ├── tripService.ts
│   │   ├── userService.ts
│   │   └── index.ts
│   ├── types/                                  # Server & API TypeScript Interfaces
│   │   ├── api.ts
│   │   ├── geo.ts
│   │   ├── images.ts
│   │   └── index.ts
│   ├── lib/                                    # Core Utilities, Engines & DB Client
│   │   ├── apiResponse.ts                      # Standard JSON response wrappers
│   │   ├── auth.ts                             # Argon2id hashing & session HMAC
│   │   ├── authGuard.ts                        # Session authentication guard
│   │   ├── constants.ts                        # App-wide constants & cookie names
│   │   ├── money.ts                            # Decimal & currency math
│   │   ├── prisma.ts                           # PrismaClient Supabase singleton
│   │   ├── geo/                                # Geographic search & providers
│   │   ├── images/                             # Destination photo engines
│   │   ├── services/                           # Re-exported service facades
│   │   └── validation/                         # Zod schema definitions
│   └── middleware.ts                           # Next.js Edge Auth & Security Guard
│
├── prisma/                                     # Database DDL & Migrations
│   ├── migrations/                             # Versioned SQL migration files
│   └── schema.prisma                           # Canonical Prisma schema (11 models)
│
├── scripts/                                    # Test & Verification Automation Suites
│   ├── seed.js                                 # Database seeding script
│   ├── test-auth.js                            # Phase 2 auth suite (15 scenarios)
│   ├── test-trips.js                           # Trip CRUD integration suite
│   ├── test-days.js                            # Trip day & reorder suite
│   ├── test-activities.js                      # Day activities suite
│   ├── test-budget.js                          # Budget limits suite
│   ├── test-expenses.js                        # Categorized expenses suite
│   ├── test-geo.js                             # Geoapify, places & images suite
│   ├── test-frontend.js                        # Phase 3.6 Frontend integration & E2E suite
│   └── verify-supabase-db.js                   # Supabase 11-table verification engine
│
├── tests/                                      # Test specifications & architecture
│   ├── e2e/
│   ├── integration/
│   ├── unit/
│   └── README.md
│
├── .env                                        # Untracked environment secrets
├── .env.example                                # Documented variable placeholders
├── .gitignore                                  # Git exclusion configuration
├── next.config.ts                              # Next.js 15 build configuration
├── package.json                                # Project dependencies & npm scripts
├── tsconfig.json                               # TypeScript compiler configuration
├── README.md                                   # Quickstart overview
└── PROJECT_FILE_GUIDE.md                       # Master File & Developer Guide
```

---

## 2. VS Code Recommended Settings

To optimize VS Code Explorer for navigating TripPlanner 2.0 without hiding necessary files:

```json
{
  "explorer.compactFolders": false,
  "files.associations": {
    "*.html": "html",
    "*.css": "css",
    "*.ts": "typescript",
    "*.js": "javascript"
  },
  "search.exclude": {
    "**/.next": true,
    "**/node_modules": true,
    "**/.git": true
  }
}
```
