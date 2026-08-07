/**
 * Применяет src/shared/database/prisma/constraints.sql к базе из DATABASE_URL.
 *
 * Нужен потому, что `prisma db push` не создаёт CHECK-констрейнты и частичные
 * индексы — в языке схемы Prisma их нельзя описать. Без этого шага свежая база
 * поднимется вообще без проверок целостности, и притом молча.
 *
 * Запускается через `npm run db:constraints`, отдельного psql не требует.
 */
require("dotenv/config");
const fs = require("node:fs");
const path = require("node:path");
const { Client } = require("pg");

const SQL_PATH = path.join(
  __dirname,
  "..",
  "src",
  "shared",
  "database",
  "prisma",
  "constraints.sql",
);

async function main() {
  const database_url = process.env.DATABASE_URL;

  if (!database_url) {
    console.error("DATABASE_URL не задан");
    process.exit(1);
  }

  if (!fs.existsSync(SQL_PATH)) {
    console.error(`файл не найден: ${SQL_PATH}`);
    process.exit(1);
  }

  const sql = fs.readFileSync(SQL_PATH, "utf8");
  const client = new Client({ connectionString: database_url });

  await client.connect();

  try {
    // Файл сам обёрнут в BEGIN/COMMIT: либо применяется целиком, либо никак.
    await client.query(sql);

    const checks = await client.query(`
      SELECT count(*)::int AS n FROM pg_constraint
      WHERE contype = 'c' AND connamespace = 'public'::regnamespace
        AND conname LIKE '%_check'
    `);
    const index = await client.query(`
      SELECT count(*)::int AS n FROM pg_indexes
      WHERE schemaname = 'public' AND indexname = 'product_variant_one_default'
    `);

    console.log(`применено: ${checks.rows[0].n} CHECK-констрейнтов`);
    console.log(
      `partial unique product_variant_one_default: ${index.rows[0].n ? "есть" : "НЕТ"}`,
    );
  } catch (error) {
    console.error("не удалось применить констрейнты:", error.message);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error("сбой:", error.message);
  process.exit(1);
});
