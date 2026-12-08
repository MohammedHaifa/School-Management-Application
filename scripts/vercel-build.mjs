#!/usr/bin/env node
/**
 * Vercel / production build.
 *
 * Company + tenant share one Neon DB and both deploy `staging`. Prisma migrate
 * takes a session advisory lock; two pooler deploys racing that lock is P1002.
 *
 * - SKIP_PRISMA_MIGRATE=1|true  → next build only (set on the company project)
 * - DIRECT_URL                  → non-pooler Neon URL used by prisma.config.ts
 */

import { spawnSync } from "node:child_process";

function run(command, args) {
  const result = spawnSync(command, args, { stdio: "inherit", env: process.env });
  if (result.error) {
    console.error(result.error);
    process.exit(1);
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

const skipMigrate = /^(1|true|yes)$/i.test(String(process.env.SKIP_PRISMA_MIGRATE ?? "").trim());

if (skipMigrate) {
  console.log("vercel-build: SKIP_PRISMA_MIGRATE set → skipping prisma migrate deploy");
} else {
  const via = process.env.DIRECT_URL ? "DIRECT_URL" : "DATABASE_URL";
  console.log(`vercel-build: prisma migrate deploy (${via})`);
  run("prisma", ["migrate", "deploy"]);
}

run("next", ["build"]);
