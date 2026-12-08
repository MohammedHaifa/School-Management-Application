/**
 * RBAC v2 — Permission Seeder (bulk)
 *
 * Seeds the canonical permission catalog into the database.
 * Idempotent — bulk INSERT … ON CONFLICT DO UPDATE; never deletes rows.
 *
 * Called from:
 *   - Startup bootstrap (instrumentation → lib/backend/startup/bootstrap.js)
 *   - Manual scripts (refresh-default-role-permissions, etc.)
 *   - Direct: node lib/backend/rbac/seed-permissions.js
 */

import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { PERMISSIONS } from './permissions.js';

/**
 * Seed all permissions with a single bulk upsert (chunked for safety).
 * @returns {Promise<{ created: number, updated: number, total: number }>}
 */
async function seedPermissions() {
  const entries = Object.entries(PERMISSIONS);
  const total = entries.length;
  if (total === 0) {
    console.log('✅ RBAC: No permissions defined in catalog');
    return { created: 0, updated: 0, total: 0 };
  }

  const before = await prisma.permission.findMany({
    select: { code: true, module: true, action: true, scope: true, description: true },
  });
  const beforeByCode = new Map(before.map((p) => [p.code, p]));

  const CHUNK = 200;
  for (let i = 0; i < entries.length; i += CHUNK) {
    const slice = entries.slice(i, i + CHUNK);
    const values = slice.map(([code, def]) =>
      Prisma.sql`(
        ${randomUUID()},
        ${code},
        ${def.module},
        ${def.action},
        ${def.scope ?? null},
        ${def.description},
        NOW(),
        NOW()
      )`,
    );

    // New rows get a generated id; conflicts keep the existing id (not updated).
    await prisma.$executeRaw`
      INSERT INTO "permissions" (id, code, module, action, scope, description, "createdAt", "updatedAt")
      VALUES ${Prisma.join(values)}
      ON CONFLICT (code) DO UPDATE SET
        module = EXCLUDED.module,
        action = EXCLUDED.action,
        scope = EXCLUDED.scope,
        description = EXCLUDED.description,
        "updatedAt" = NOW()
      WHERE
        "permissions".module IS DISTINCT FROM EXCLUDED.module
        OR "permissions".action IS DISTINCT FROM EXCLUDED.action
        OR "permissions".scope IS DISTINCT FROM EXCLUDED.scope
        OR "permissions".description IS DISTINCT FROM EXCLUDED.description
    `;
  }

  let created = 0;
  let updated = 0;
  for (const [code, def] of entries) {
    const prev = beforeByCode.get(code);
    if (!prev) {
      created++;
    } else if (
      prev.module !== def.module ||
      prev.action !== def.action ||
      (prev.scope ?? null) !== (def.scope ?? null) ||
      prev.description !== def.description
    ) {
      updated++;
    }
  }

  console.log(
    `✅ RBAC: Seeded ${total} permissions (${created} created, ${updated} updated, ${total - created - updated} unchanged) [bulk]`,
  );

  return { created, updated, total };
}

// Allow running directly: node lib/backend/rbac/seed-permissions.js
if (process.argv[1]?.endsWith('seed-permissions.js')) {
  seedPermissions()
    .then((result) => {
      console.log(`Done. Created: ${result.created}, Updated: ${result.updated}`);
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Failed to seed permissions:', error);
      process.exit(1);
    });
}

export { seedPermissions };
