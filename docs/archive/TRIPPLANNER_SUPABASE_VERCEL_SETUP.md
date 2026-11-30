# TRIPPLANNER 2.0: SUPABASE POSTGRESQL & VERCEL DEPLOYMENT GUIDE
**Document ID:** TP2-DOC-SUPABASE-VERCEL  
**Scope:** Supabase Hosted PostgreSQL Setup, Dual Connection Pooler Configuration, Safe Migration Deployment, and Vercel Serverless Hosting  
**Application Root:** `c:\Users\ADMIN\Downloads\Hustle\trip planner`  

---

## 1. OVERVIEW & CONNECTION TOPOLOGY

TripPlanner 2.0 uses **Supabase-hosted PostgreSQL** as its single primary relational database, accessed through **Prisma ORM 5.22.0**.

In serverless environments like Vercel, traditional direct PostgreSQL connections can rapidly exhaust PostgreSQL's connection limits due to horizontal scaling of lambdas. To prevent connection exhaustion while allowing Prisma schema migrations to execute safely, TripPlanner 2.0 utilizes **two separate connection strings**:

```mermaid
flowchart TD
    subgraph Vercel ["Vercel Serverless Platform"]
        AppRuntime["Next.js Application Runtime (/api/*)"]
    end

    subgraph LocalAdmin ["Local / CI Administration"]
        PrismaCLI["Prisma CLI (npx prisma migrate deploy)"]
    end

    subgraph SupabasePlatform ["Supabase Hosted PostgreSQL Infrastructure"]
        TxPooler["Supabase Transaction Pooler (PgBouncer, Port 6543)"]
        SessionPooler["Supabase Session Pooler / Direct DB (Port 5432)"]
        PostgresDB[(PostgreSQL 16 Instance)]
    end

    AppRuntime -->|"DATABASE_URL (pgbouncer=true, limit=10)"| TxPooler
    TxPooler --> PostgresDB

    PrismaCLI -->|"DIRECT_URL (Advisory Locks & DDL)"| SessionPooler
    SessionPooler --> PostgresDB
```

---

## 2. STEP-BY-STEP SUPABASE PROJECT CREATION

1. **Sign In to Supabase:**  
   Navigate to [supabase.com](https://supabase.com) and log in to your account.
2. **Create New Project:**  
   - Click **"New Project"** (or visit [database.new](https://database.new)).
   - **Name:** `tripplanner-2.0` (or your chosen project name).
   - **Database Password:** Generate a strong, secure password (store this safely in your password manager).
   - **Region:** Choose an AWS region close to your primary audience (e.g., `us-east-1` for North America, `eu-central-1` for Europe, `ap-south-1` for Asia).
   - **Pricing Plan:** Free or Pro tier.
3. **Wait for Provisioning:**  
   Allow 1–2 minutes for Supabase to provision the PostgreSQL cluster and PgBouncer pooler.

---

## 3. OBTAINING DUAL CONNECTION STRINGS IN SUPABASE

Supabase provides two distinct connection modes in the dashboard:

### 3.1 Obtaining the Transaction Pooler URL (`DATABASE_URL`)
*Used for the live Next.js application runtime on Vercel.*

1. In your Supabase dashboard, click the **Settings (gear icon)** at the bottom left.
2. Under Project Settings, select **Database**.
3. Scroll down to the **Connection Pooling** section:
   - Ensure pooling is **Enabled**.
   - Mode: select **Transaction**.
4. In the **Connection string** widget:
   - Select the **URI** tab.
   - Choose **Transaction** mode.
   - Copy the connection string. It will look like this:
     ```
     postgresql://postgres.[PROJECT-REF]:[YOUR-PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres?sslmode=require
     ```
5. **CRITICAL PRISMA PARAMETERS:** Append `&pgbouncer=true&connection_limit=10` to this URI.  
   The resulting `DATABASE_URL` format must be:
   ```bash
   DATABASE_URL="postgresql://postgres.[PROJECT-REF]:[YOUR-PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=10&sslmode=require"
   ```
   - `pgbouncer=true`: Instructs Prisma to disable prepared statements, preventing `prepared statement does not exist` errors.
   - `connection_limit=10`: Caps pooler connections per lambda instance.

### 3.2 Obtaining the Direct Connection / Session Pooler URL (`DIRECT_URL`)
*Used for Prisma schema migrations and DDL operations.*

1. In the same **Database** settings page, look at the **Connection string** widget.
2. Select **Session** mode (or the **Direct connection** string on port 5432).
3. Copy the URI. It will look like this:
   ```bash
   DIRECT_URL="postgresql://postgres:[YOUR-PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres?sslmode=require"
   ```
   *(Or via session pooler if on an IPv4-only network: `postgresql://postgres.[PROJECT-REF]:[YOUR-PASSWORD]@aws-0-[REGION].pooler.supabase.com:5432/postgres?sslmode=require`)*.

---

## 4. LOCAL ENVIRONMENT CONFIGURATION

1. Open the project root directory: `c:\Users\ADMIN\Downloads\Hustle\trip planner`
2. Open your local `.env` file (create it from `.env.example` if not present).
3. Replace the placeholder values with your real Supabase credentials:
   ```env
   NODE_ENV=development
   PORT=3000

   # Supabase Transaction Pooler (Port 6543)
   DATABASE_URL="postgresql://postgres.[PROJECT-REF]:[YOUR-PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=10&sslmode=require"

   # Supabase Session Pooler / Direct Connection (Port 5432)
   DIRECT_URL="postgresql://postgres:[YOUR-PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres?sslmode=require"

   # Cryptographic Session Secret (Keep secret; never commit!)
   SESSION_SECRET="replace-with-a-secure-random-64-character-hex-string"
   SESSION_MAX_AGE_DAYS=7

   # External APIs (Phase 3+)
   GEMINI_API_KEY=""
   ```

---

## 5. SAFELY APPLYING DATABASE MIGRATIONS

TripPlanner 2.0 has an idempotent initial baseline migration located at `prisma/migrations/0_init/migration.sql`.

To apply this migration to your Supabase PostgreSQL database **without data destruction**:

```bash
# Deploys all pending migrations safely using DIRECT_URL
npx prisma migrate deploy
```

> [!IMPORTANT]
> **Never run `prisma migrate reset` in production or against shared databases**, as it drops all existing tables and data. Always use `npx prisma migrate deploy` for non-destructive deployment.

---

## 6. VERIFYING DATABASE TABLES & CONNECTIVITY

After configuring your `.env` file and applying migrations, run the dedicated verification script:

```bash
npm run verify:db
```

This automated verification suite checks:
1. Direct connection to your live Supabase PostgreSQL cluster.
2. SQL query execution (`SELECT version(), current_database(), now()`).
3. Verifies that all **11 required relational tables** exist:
   - `Users`
   - `UserProfile`
   - `Sessions`
   - `Trips`
   - `TripDays`
   - `Activities`
   - `Budgets`
   - `Expenses`
   - `SavedPlaces`
   - `ChatConversations`
   - `ChatMessages`
4. Writes an isolated temporary probe user record.
5. Reads the record back and verifies field integrity.
6. Completely purges the temporary probe record, leaving zero database clutter.

---

## 7. VERCEL DEPLOYMENT CONFIGURATION

### 7.1 Preparing Your Git Repository
Ensure your repository is pushed to GitHub, GitLab, or Bitbucket. Verify that `.gitignore` prevents your `.env` file from being tracked.

### 7.2 Creating the Vercel Project
1. Log in to [vercel.com](https://vercel.com).
2. Click **"Add New..."** -> **"Project"**.
3. Import your `trip planner` repository.
4. **Framework Preset:** Next.js (automatically detected).
5. **Root Directory:** `./` (default).

### 7.3 Configuring Environment Variables on Vercel
Before clicking "Deploy", expand the **Environment Variables** section and add the following:

| Variable Name | Value Description | Target Environments |
| :--- | :--- | :--- |
| `DATABASE_URL` | Supabase Transaction Pooler connection string (`:6543`, `pgbouncer=true&connection_limit=10&sslmode=require`) | Production, Preview, Development |
| `DIRECT_URL` | Supabase Direct / Session Pooler connection string (`:5432`, `sslmode=require`) | Production, Preview, Development |
| `SESSION_SECRET` | 64-character random hex string for HMAC-SHA256 session token hashing | Production, Preview, Development |
| `NODE_ENV` | `production` | Production |

> [!CAUTION]
> Never prepend `NEXT_PUBLIC_` to `DATABASE_URL`, `DIRECT_URL`, `SESSION_SECRET`, or `GEMINI_API_KEY`. Keep them strictly server-side.

### 7.4 Vercel Build Pipeline
TripPlanner 2.0's `package.json` build command is configured as:
```json
"build": "prisma generate && next build"
```
- During Vercel's build phase, `prisma generate` compiles `@prisma/client` into the standalone lambda bundle.
- Next.js compiles all App Router routes (`/api/auth/*`, `/api/profile`, `/api/health`).
- Migrations are intentionally **not** executed during the build, guaranteeing safe, deterministic builds.

### 7.5 Production Deployment
Click **"Deploy"**. Vercel will build the application, optimize static assets, and deploy the serverless functions worldwide on its Edge Network.
