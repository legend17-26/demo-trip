# TripPlanner 2.0 System Architecture

## Overview
TripPlanner 2.0 is an AI-powered global travel intelligence platform built on Next.js 15, PostgreSQL (Supabase), Prisma ORM, and multi-provider geographic search and image enrichment pipelines.

```mermaid
flowchart TD
    Client["Frontend Clients (Browser / Static HTML/JS)"] --> Gateway["Next.js 15 Edge Middleware (Session Auth Guard)"]
    Gateway --> Routes["Next.js App Router (src/app/api/*)"]
    Routes --> Validation["Zod Request Validation (src/lib/validation/*)"]
    Validation --> Services["Domain Service Layer (src/services/*)"]
    Services --> DB[("Supabase PostgreSQL 17 (Prisma ORM)")]
    Services --> Geo["Multi-Provider Geo Engine (Geoapify / OpenTravel)"]
    Services --> Image["Smart Image Enrichment (Wikipedia / Commons / Openverse / Pexels)"]
```

## Layers
1. **Frontend**: Static views in `public/` and root with vanilla JavaScript controllers (`js/app.js`, `js/destinations.js`, etc.).
2. **Middleware**: Edge authentication guard enforcing HTTP-only session cookies and open-redirect prevention.
3. **API Routes**: Next.js App Router endpoints (`src/app/api/**`).
4. **Services**: Business logic decoupled from HTTP transport (`src/services/**`).
5. **Database**: Prisma ORM client with connection pooling (`src/lib/prisma.ts`).
