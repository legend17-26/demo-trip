# TripPlanner 2.0 Test Suite Architecture

This directory organizes automated tests across unit, integration, and end-to-end tiers:

| Tier | Category | Runner Command | Test Scripts in `scripts/` |
| :--- | :--- | :--- | :--- |
| **Integration** | Auth & Session | `npm run test:auth` | `scripts/test-auth.js` |
| **Integration** | Trip CRUD & Privacy | `npm run test:trips` | `scripts/test-trips.js` |
| **Integration** | Day Sequencing | `npm run test:days` | `scripts/test-days.js` |
| **Integration** | Activity Scheduling | `npm run test:activities` | `scripts/test-activities.js` |
| **Integration** | Budget & Math Engine | `npm run test:budget` | `scripts/test-budget.js` |
| **Integration** | Expense & Minor Units | `npm run test:expenses` | `scripts/test-expenses.js` |
| **Integration** | Worldwide Geo & Images | `npm run test:geo` | `scripts/test-geo.js` |
| **Database** | Database Health | `npm run verify:db` | `scripts/verify-supabase-db.js` |
| **E2E / Parity** | Frontend Parity & Flow | `npm run test:frontend` | `scripts/test-frontend.js` |

All runner scripts are registered in `package.json` and execute with live HTTP isolation against Supabase PostgreSQL and Next.js App Router.
