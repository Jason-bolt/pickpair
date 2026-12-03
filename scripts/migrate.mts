import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

// Vercel runs `vercel-build` on every deploy; only production may change the production schema.
if (process.argv.includes("--production-only") && process.env.VERCEL_ENV !== "production") {
  console.log(`skipping migrations (VERCEL_ENV=${process.env.VERCEL_ENV ?? "unset"})`);
  process.exit(0);
}

// Schema changes go over a direct connection, not the pooler, when one is provided (Neon on Vercel).
const url = process.argv.includes("--test")
  ? process.env.TEST_DATABASE_URL
  : (process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL);
if (!url) throw new Error("database url not set");
const client = postgres(url, { max: 1, onnotice: () => {} });
await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
await client.end();
console.log("migrations applied");
