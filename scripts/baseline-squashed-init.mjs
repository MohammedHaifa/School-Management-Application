#!/usr/bin/env node
/**
 * Baseline an existing database after the Prisma history squash.
 *
 * Staging (and any other DB that already has tables) must run this ONCE
 * before a deploy that contains only `20260826180000_init`.
 *
 * Empty databases (new prod Neon) must NOT run this — `prisma migrate deploy`
 * should apply the new init itself.
 *
 * Usage:
 *   DATABASE_URL="postgresql://..." node scripts/baseline-squashed-init.mjs
 *
 * Uses the direct (non-pooler) URL when possible.
 */
import crypto from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import process from "node:process"
import { fileURLToPath } from "node:url"
import pg from "pg"

const MIGRATION_NAME = "20260826180000_init"
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const sqlPath = path.join(__dirname, "..", "prisma", "migrations", MIGRATION_NAME, "migration.sql")

const databaseUrl = process.env.DATABASE_URL || process.env.DIRECT_URL
if (!databaseUrl) {
  console.error("Set DATABASE_URL (or DIRECT_URL) to the existing database you want to baseline.")
  process.exit(1)
}

if (!fs.existsSync(sqlPath)) {
  console.error(`Missing ${sqlPath}`)
  process.exit(1)
}

const checksum = crypto.createHash("sha256").update(fs.readFileSync(sqlPath)).digest("hex")

const client = new pg.Client({
  connectionString: databaseUrl,
  ssl: databaseUrl.includes("localhost") ? undefined : { rejectUnauthorized: false },
})

await client.connect()
try {
  const existing = await client.query(
    `SELECT migration_name, finished_at IS NOT NULL AS applied
     FROM "_prisma_migrations"
     ORDER BY started_at`,
  )
  console.log(`Found ${existing.rows.length} row(s) in _prisma_migrations`)
  for (const row of existing.rows) {
    console.log(`  - ${row.migration_name} applied=${row.applied}`)
  }

  const already = existing.rows.length === 1 && existing.rows[0].migration_name === MIGRATION_NAME
  if (already) {
    console.log(`Already baselined as ${MIGRATION_NAME}. Nothing to do.`)
    process.exit(0)
  }

  await client.query("BEGIN")
  await client.query(`DELETE FROM "_prisma_migrations"`)
  await client.query(
    `INSERT INTO "_prisma_migrations"
      (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count)
     VALUES
      ($1, $2, NOW(), $3, NULL, NULL, NOW(), 1)`,
    [crypto.randomUUID().replaceAll("-", ""), checksum, MIGRATION_NAME],
  )
  await client.query("COMMIT")
  console.log(`Baselined: ${MIGRATION_NAME} (checksum ${checksum.slice(0, 12)}…)`)
  console.log("Safe to deploy the squashed migrations to this database.")
} catch (error) {
  try {
    await client.query("ROLLBACK")
  } catch {
    // ignore
  }
  console.error(error)
  process.exit(1)
} finally {
  await client.end()
}
