import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const prismaDir = path.resolve(__dirname, "..", "prisma");
const targetSchema = path.join(prismaDir, "schema.prisma");
const postgresBackup = path.join(prismaDir, "schema.postgres.prisma");
const sqliteSchema = path.join(prismaDir, "schema.sqlite.prisma");

const mode = (process.argv[2] || "").toLowerCase();

if (mode !== "postgres" && mode !== "postgresql" && mode !== "sqlite") {
  console.error("Usage: node scripts/use-db.mjs <postgres|sqlite>");
  process.exit(1);
}

// Keep a copy of the canonical Postgres schema the first time we switch away
if (!fs.existsSync(postgresBackup) && fs.existsSync(targetSchema)) {
  const current = fs.readFileSync(targetSchema, "utf8");
  if (current.includes('provider = "postgresql"')) {
    fs.writeFileSync(postgresBackup, current, "utf8");
  }
}

if (mode === "sqlite") {
  if (!fs.existsSync(sqliteSchema)) {
    console.error("Missing prisma/schema.sqlite.prisma");
    process.exit(1);
  }
  fs.copyFileSync(sqliteSchema, targetSchema);
  console.log("Switched Prisma schema to SQLite fallback.");
  console.log('Ensure .env has DATABASE_PROVIDER="sqlite" and DATABASE_URL="file:./dev.db"');
  console.log("Next: npx prisma generate && npx prisma db push && npm run db:seed");
} else {
  if (!fs.existsSync(postgresBackup)) {
    console.log("Prisma schema is already using PostgreSQL (or no backup needed).");
    process.exit(0);
  }
  fs.copyFileSync(postgresBackup, targetSchema);
  console.log("Switched Prisma schema to PostgreSQL.");
  console.log(
    'Ensure .env has DATABASE_PROVIDER="postgresql" and DATABASE_URL="postgresql://postgres:postgres@localhost:5432/internship_finder?schema=public"'
  );
  console.log("Next: npx prisma generate && npx prisma db push && npm run db:seed");
}
