/**
 * Refresh default role permission sets (versioned + bulk).
 *
 * Uses seedPermissions() + refreshOutdatedTenants() / seedDefaultRoles():
 *  - Bulk upserts the global permission catalog
 *  - Ensures default roles/groups
 *  - Bulk INSERTs missing role_permissions (ON CONFLICT DO NOTHING)
 *  - Does NOT remove custom permissions or custom roles
 *  - Stamps tenant.rbacSeedVersion = DEFAULT_ROLE_SEED_VERSION
 *
 * Usage:
 *   node scripts/refresh-default-role-permissions.cjs
 *       → catalog + all tenants behind seed version
 *   node scripts/refresh-default-role-permissions.cjs --all
 *       → catalog + force every tenant (even if version current)
 *   node scripts/refresh-default-role-permissions.cjs <tenantId>
 *       → catalog + that tenant only
 *
 * Requires DATABASE_URL (or .env loaded via dotenv if present).
 */

const path = require('path');

try {
  require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
} catch {
  // optional
}

async function main() {
  const { seedPermissions } = await import('../lib/backend/rbac/seed-permissions.js');
  const {
    seedDefaultRoles,
    refreshOutdatedTenants,
    DEFAULT_ROLE_SEED_VERSION,
  } = await import('../lib/backend/rbac/seed-roles.js');
  const { prisma } = await import('../lib/backend/lib/prisma.js');

  console.log(`Default role seed version: v${DEFAULT_ROLE_SEED_VERSION}`);
  await seedPermissions();

  const args = process.argv.slice(2).filter(Boolean);
  const forceAll = args.includes('--all');
  const tenantId = args.find((a) => a !== '--all') || null;

  if (tenantId) {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, schoolName: true, rbacSeedVersion: true },
    });
    if (!tenant) {
      console.error(`No tenant found for id ${tenantId}`);
      process.exit(1);
    }
    console.log(
      `\n→ ${tenant.schoolName || tenant.id} (was v${tenant.rbacSeedVersion})`,
    );
    const result = await seedDefaultRoles(tenant.id);
    console.log(
      `  rolesCreated=${result.rolesCreated} skipped=${result.rolesSkipped} perms=${result.permissionsAssigned} → v${result.seedVersion}`,
    );
  } else if (forceAll) {
    const tenants = await prisma.tenant.findMany({
      select: { id: true, schoolName: true },
      orderBy: { createdAt: 'asc' },
    });
    if (!tenants.length) {
      console.error('No tenants found');
      process.exit(1);
    }
    console.log(`\nForce-refreshing ${tenants.length} tenant(s)…`);
    for (const t of tenants) {
      console.log(`\n→ ${t.schoolName || t.id}`);
      const result = await seedDefaultRoles(t.id);
      console.log(
        `  rolesCreated=${result.rolesCreated} skipped=${result.rolesSkipped} perms=${result.permissionsAssigned}`,
      );
    }
  } else {
    const summary = await refreshOutdatedTenants();
    if (!summary.outdatedFound) {
      console.log(
        `\nAll tenants already at v${summary.version}. Nothing to do.`,
      );
      console.log('Use --all to force-refresh every tenant, or pass a tenantId.');
    } else {
      console.log(
        `\nRefreshed ${summary.refreshed}/${summary.outdatedFound} outdated tenant(s); failed=${summary.failed}`,
      );
      for (const r of summary.results) {
        if (r.ok) {
          const res = r.result || {};
          console.log(
            `  ✓ ${r.schoolName || r.tenantId}: created=${res.rolesCreated} skipped=${res.rolesSkipped} perms=${res.permissionsAssigned}`,
          );
        } else {
          console.log(`  ✗ ${r.schoolName || r.tenantId}: ${r.error}`);
        }
      }
    }
  }

  console.log(
    '\nDone. Users may need to re-login (or wait for permVersion bump) to refresh JWT/permission cache.',
  );
  await prisma.$disconnect().catch(() => {});
  process.exit(0);
}

main().catch(async (err) => {
  console.error(err);
  try {
    const { prisma } = await import('../lib/backend/lib/prisma.js');
    await prisma.$disconnect();
  } catch {
    // ignore
  }
  process.exit(1);
});
