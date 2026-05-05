import { migrate } from "drizzle-orm/postgres-js/migrator";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrationClient } from "./index";

const db = drizzle(migrationClient);

console.log("🔄 Running migrations...");

await migrate(db, { migrationsFolder: "./src/db/migrations" });

console.log("✅ Migrations complete!");

await migrationClient.end();
process.exit(0);
