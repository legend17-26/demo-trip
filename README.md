# TripPlanner 2.0 – Global Travel Intelligence Platform

TripPlanner 2.0 is an AI-powered global travel planning and itinerary management platform built with Next.js 15, TypeScript, Supabase PostgreSQL, and Prisma ORM.

---

## Project Structure

```
TripPlanner/
│
├── public/                      # Next.js static asset root (strict parity with root)
│   ├── *.html                   # Static HTML views (index, search, planner, budget, etc.)
│   ├── css/style.css            # Production stylesheet
│   ├── js/*.js                  # Client controllers (app.js, destinations.js, etc.)
│   └── images/hero-slides/      # Curated landmark photography
│
├── src/                         # Next.js 15 Application Core
│   ├── middleware.ts            # Edge session auth guard & security headers
│   ├── app/                     # App Router pages and API routes
│   │   ├── layout.tsx           # Global root layout
│   │   ├── page.tsx             # Home entry point (redirects to /index.html)
│   │   └── api/                 # 24 RESTful API routes (auth, trips, days, activities, etc.)
│   ├── services/                # Decoupled business logic & domain services
│   ├── components/              # Modular UI component contracts (common, layout, cards, forms)
│   ├── styles/                  # Global styles bridge & style architecture
│   ├── types/                   # Centralized TypeScript domain types (api, geo, images)
│   └── lib/                     # Server utilities, ORM client, geo & image engines
│       ├── geo/                 # Multi-provider Geo engine (Geoapify, OpenTravel)
│       ├── images/              # Multi-source Image enrichment pipeline
│       └── validation/          # Zod validation schemas
│
├── prisma/                      # Database Schema & Migrations
│   ├── schema.prisma            # 11 relational entities with indexes & enums
│   └── migrations/              # PostgreSQL initial migrations
│
├── scripts/                     # Official permanent test & seed runners
│   ├── test-auth.js             # Authentication suite (15 tests)
│   ├── test-trips.js            # Trip management suite (12 tests)
│   ├── test-days.js             # Itinerary day suite (13 tests)
│   ├── test-activities.js       # Activity scheduling suite (14 tests)
│   ├── test-budget.js           # Financial engine suite (8 tests)
│   ├── test-expenses.js         # Expense tracking suite (9 tests)
│   ├── test-geo.js              # Geographic & image pipeline suite (20 tests)
│   ├── test-frontend.js         # Frontend parity & E2E suite (11 tests)
│   ├── verify-supabase-db.js    # Supabase connection & schema verification
│   └── seed.js                  # Database seeding
│
├── tests/                       # Modular test documentation & hierarchy
│   ├── unit/                    # Unit & schema test documentation
│   ├── integration/             # Integration test documentation
│   └── e2e/                     # End-to-end journey documentation
│
├── docs/                        # Project documentation
│   ├── ARCHITECTURE.md          # System architecture & data flow diagrams
│   ├── API_DOCUMENTATION.md     # Reference guide for all 24 API routes
│   └── archive/                 # 25 historical reports & technical audits
│
├── .env                         # Local runtime credentials (untracked)
├── .env.example                 # Sanitized environment template
├── .gitignore                   # Git exclusion rules
├── package.json                 # Project configuration & npm scripts
├── package-lock.json            # Deterministic dependency lockfile
├── next.config.ts               # Next.js configuration
├── next-env.d.ts                # Next.js TypeScript definitions
└── tsconfig.json                # TypeScript compiler configuration
```

---

## Getting Started

### 1. Prerequisites
- Node.js 18.17+ or 20+
- npm or yarn

### 2. Environment Configuration
Copy `.env.example` to `.env` and fill in your credentials:
```bash
cp .env.example .env
```

### 3. Install Dependencies
```bash
npm install
```

### 4. Run Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) to view the application.

---

## Verification & Testing Suite

Run the full automated verification suite:

```bash
# Type safety check
npx tsc --noEmit

# Production build
npm run build

# Domain & security test suites
npm run test:auth          # 15 tests: User registration, login, session tokens, Argon2id
npm run test:geo           # 20 tests: Geoapify & OpenTravel discovery, image enrichment
npm run test:frontend      # 11 tests: Root/public parity, DOM hooks, E2E flows
npm run verify:db          # Database connectivity & schema validation
npm run test:trips         # 12 tests: Trip CRUD, privacy isolation, cascades
npm run test:days          # 13 tests: Day sequencing, unique day numbers, reordering
npm run test:activities    # 14 tests: Chronological scheduling, cost validation
npm run test:budget        # 8 tests: Exact decimal math, multi-currency utilization
npm run test:expenses      # 9 tests: Minor-unit summation, categorization, isolation
```

---

## License
Private & Proprietary. All rights reserved.
