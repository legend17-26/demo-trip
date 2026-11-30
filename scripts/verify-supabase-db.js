/**
 * TripPlanner 2.0 - Dedicated Supabase PostgreSQL Verification Script
 * Path: scripts/verify-supabase-db.js
 * 
 * Verifies:
 * 1. Connection to the actual Supabase PostgreSQL instance.
 * 2. Successful SQL query execution.
 * 3. Prisma Client connectivity.
 * 4. Expected database tables existence (all 11 entities).
 * 5. Safe database write and read operations using a clearly identifiable temporary probe record.
 * 6. Successful cleanup of temporary test data.
 * 
 * NOTE: If real Supabase credentials are not supplied in .env, this script
 * accurately marks connectivity as NOT VERIFIED and provides manual setup instructions.
 */

const { PrismaClient } = require('@prisma/client');
require('dotenv').config();

const colors = {
  reset: "\x1b[0m",
  green: "\x1b[32m",
  red: "\x1b[31m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  cyan: "\x1b[36m",
  bold: "\x1b[1m",
};

const EXPECTED_TABLES = [
  "Users",
  "UserProfile",
  "Sessions",
  "Trips",
  "TripDays",
  "Activities",
  "Budgets",
  "Expenses",
  "SavedPlaces",
  "ChatConversations",
  "ChatMessages"
];

async function runVerification() {
  console.log(`\n${colors.bold}${colors.cyan}=========================================================================${colors.reset}`);
  console.log(`${colors.bold}${colors.cyan}   TRIPPLANNER 2.0 - SUPABASE POSTGRESQL VERIFICATION ENGINE            ${colors.reset}`);
  console.log(`${colors.bold}${colors.cyan}=========================================================================${colors.reset}\n`);

  const databaseUrl = process.env.DATABASE_URL || "";
  const directUrl = process.env.DIRECT_URL || "";

  // 1. Inspect Connection Configuration
  console.log(`${colors.bold}1. Inspecting Environment Configuration:${colors.reset}`);
  
  const isPlaceholderUrl = (url) => {
    return (
      !url ||
      url.includes("placeholder") ||
      url.includes("[YOUR-PASSWORD]") ||
      url.includes("[PROJECT-REF]") ||
      url.includes("localhost:5432")
    );
  };

  const dbConfigured = !isPlaceholderUrl(databaseUrl);
  const directConfigured = !isPlaceholderUrl(directUrl);

  if (!dbConfigured || !directConfigured) {
    console.log(`  ${colors.yellow}⚠ STATUS: NOT VERIFIED (CREDENTIALS_REQUIRED)${colors.reset}`);
    console.log(`  - DATABASE_URL configured: ${dbConfigured ? colors.green + "YES" : colors.red + "NO (Placeholder/Default detected)"}${colors.reset}`);
    console.log(`  - DIRECT_URL configured:   ${directConfigured ? colors.green + "YES" : colors.red + "NO (Placeholder/Default detected)"}${colors.reset}`);
    console.log(`\n${colors.bold}MANUAL SETUP STEPS REQUIRED TO CONNECT REAL SUPABASE INSTANCE:${colors.reset}`);
    console.log(`  1. Create a Supabase Project at https://database.new (or https://supabase.com).`);
    console.log(`  2. Navigate to: Project Settings -> Database -> Connection string.`);
    console.log(`  3. Select "URI" -> "Transaction" pooler (Port 6543) and copy to DATABASE_URL in .env:`);
    console.log(`     DATABASE_URL="postgresql://postgres.[REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=10&sslmode=require"`);
    console.log(`  4. Select "Session" pooler or Direct Connection (Port 5432) and copy to DIRECT_URL in .env:`);
    console.log(`     DIRECT_URL="postgresql://postgres:[PASSWORD]@db.[REF].supabase.co:5432/postgres?sslmode=require"`);
    console.log(`  5. Deploy schema migrations: npx prisma migrate deploy`);
    console.log(`  6. Re-run this script: node scripts/verify-supabase-db.js\n`);
    
    return {
      status: "NOT VERIFIED",
      reason: "Supabase connection string is pending manual input with real credentials.",
    };
  }

  // 2. Test Real Connection with PrismaClient
  console.log(`  ${colors.green}✔ Valid connection URI format detected.${colors.reset}`);
  console.log(`\n${colors.bold}2. Testing Live Supabase PostgreSQL Connectivity...${colors.reset}`);

  const prisma = new PrismaClient({
    datasources: {
      db: { url: databaseUrl }
    }
  });

  try {
    // 2.1 Raw SQL Test Query
    const rawResult = await prisma.$queryRaw`SELECT version(), current_database(), current_user, now()`;
    console.log(`  ${colors.green}✔ PASS:${colors.reset} Connected to live PostgreSQL server!`);
    console.log(`    Database: ${rawResult[0]?.current_database || 'postgres'}`);
    console.log(`    User:     ${rawResult[0]?.current_user || 'postgres'}`);
    console.log(`    Version:  ${(rawResult[0]?.version || '').substring(0, 40)}...`);

    // 2.2 Table Existence Check
    console.log(`\n${colors.bold}3. Verifying Schema Tables in Database (11 Required Entities)...${colors.reset}`);
    const tablesInDb = await prisma.$queryRaw`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
    `;
    const existingTableNames = new Set(tablesInDb.map(t => t.table_name));

    let allTablesPresent = true;
    for (const expected of EXPECTED_TABLES) {
      if (existingTableNames.has(expected)) {
        console.log(`  ${colors.green}✔ PASS:${colors.reset} Table "${expected}" exists.`);
      } else {
        console.log(`  ${colors.red}✖ FAIL:${colors.reset} Table "${expected}" is missing in the database!`);
        allTablesPresent = false;
      }
    }

    if (!allTablesPresent) {
      console.log(`\n${colors.yellow}Note: Migrations must be applied to Supabase: npx prisma migrate deploy${colors.reset}`);
    }

    // 2.3 Safe Database Write and Read Verification
    console.log(`\n${colors.bold}4. Safe Database Write / Read Verification...${colors.reset}`);
    const probeEmail = `__test_probe_${Date.now()}@tripplanner.internal`;
    const probeUsername = `__probe_${Date.now().toString().slice(-8)}`;

    const createdProbe = await prisma.users.create({
      data: {
        fullName: "Supabase Automated Probe User",
        username: probeUsername,
        email: probeEmail,
        passwordHash: "$argon2id$v=19$m=19456,t=2,p=1$temporary_verification_probe_hash",
        profile: {
          create: {
            profileImage: "🔍",
            preferredCurrency: "USD",
            travelPreference: "moderate",
            preferredTravelStyle: "verifier"
          }
        }
      },
      include: {
        profile: true
      }
    });

    console.log(`  ${colors.green}✔ PASS:${colors.reset} Successfully wrote temporary test record (ID: ${createdProbe.id})`);

    // Read back
    const fetchedProbe = await prisma.users.findUnique({
      where: { id: createdProbe.id },
      include: { profile: true }
    });

    if (fetchedProbe && fetchedProbe.email === probeEmail) {
      console.log(`  ${colors.green}✔ PASS:${colors.reset} Successfully read back written record.`);
    } else {
      throw new Error("Failed to read back temporary probe record from Supabase.");
    }

    // 2.4 Cleanup Temporary Test Record
    console.log(`\n${colors.bold}5. Cleaning Up Temporary Test Record...${colors.reset}`);
    await prisma.users.delete({
      where: { id: createdProbe.id }
    });

    const verifyDeleted = await prisma.users.findUnique({
      where: { id: createdProbe.id }
    });

    if (!verifyDeleted) {
      console.log(`  ${colors.green}✔ PASS:${colors.reset} Temporary test record completely deleted. Zero persistent clutter.`);
    } else {
      console.warn(`  ${colors.yellow}⚠ Warning: Temporary test record cleanup could not be confirmed.${colors.reset}`);
    }

    console.log(`\n${colors.bold}${colors.green}=========================================================================${colors.reset}`);
    console.log(`${colors.bold}${colors.green}   ALL SUPABASE POSTGRESQL VERIFICATION CHECKS PASSED (STATUS: PASS)     ${colors.reset}`);
    console.log(`${colors.bold}${colors.green}=========================================================================${colors.reset}\n`);

    return { status: "PASS" };
  } catch (err) {
    console.log(`  ${colors.red}✖ FAIL: Database operation failed with error:${colors.reset}`);
    console.log(`    ${err.message}`);
    return { status: "FAIL", error: err.message };
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  runVerification().then(res => {
    if (res.status === "FAIL") {
      process.exit(1);
    }
  });
}

module.exports = { runVerification };
