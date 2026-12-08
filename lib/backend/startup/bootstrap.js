/**
 * Configurable application startup bootstrap (production-grade).
 *
 * Invoked from Next.js instrumentation on process start — **non-blocking**
 * (instrumentation must not await this; see instrumentation.ts).
 *
 * Design:
 *   1. Bulk upsert global permission catalog (few SQL round-trips)
 *   2. Refresh default roles only for tenants behind DEFAULT_ROLE_SEED_VERSION
 *      (batched; never full fan-out of all tenants on every boot)
 *
 * Master switch:
 *   STARTUP_BOOTSTRAP=true|false   (default: true)
 *
 * Per-task flags:
 *   STARTUP_SEED_PERMISSIONS=true|false              (default: true)
 *   STARTUP_REFRESH_DEFAULT_ROLES=true|false         (default: true)
 *   STARTUP_ROLE_REFRESH_BATCH=<n>                   (default: 25; max tenants per boot)
 *
 * When DEFAULT_ROLES templates change: bump DEFAULT_ROLE_SEED_VERSION in
 * lib/backend/rbac/seed-version.js — outdated tenants drain over subsequent boots
 * (or run `pnpm rbac:refresh-roles` to finish immediately).
 */

import { DEFAULT_ROLE_SEED_VERSION } from '../rbac/seed-version.js';

/**
 * @param {string|undefined} raw
 * @param {boolean} defaultValue
 */
function envFlag(raw, defaultValue) {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return defaultValue;
  }
  const v = String(raw).trim().toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(v)) return true;
  if (['0', 'false', 'no', 'off'].includes(v)) return false;
  return defaultValue;
}

/**
 * @param {string|undefined} raw
 * @param {number} defaultValue
 * @param {{ min?: number, max?: number }} [bounds]
 */
function envInt(raw, defaultValue, bounds = {}) {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return defaultValue;
  }
  const n = Number.parseInt(String(raw).trim(), 10);
  if (!Number.isFinite(n)) return defaultValue;
  let v = n;
  if (bounds.min !== undefined) v = Math.max(bounds.min, v);
  if (bounds.max !== undefined) v = Math.min(bounds.max, v);
  return v;
}

/**
 * Registry of startup activities.
 * Keep each `run` short, idempotent, and non-fatal when possible.
 *
 * @type {Array<{
 *   id: string,
 *   description: string,
 *   envKey: string,
 *   defaultEnabled: boolean,
 *   run: () => Promise<void>
 * }>}
 */
const STARTUP_TASKS = [
  {
    id: 'seed_permissions',
    description: 'Bulk upsert RBAC permission catalog',
    envKey: 'STARTUP_SEED_PERMISSIONS',
    defaultEnabled: true,
    async run() {
      const { seedPermissions } = await import('../rbac/seed-permissions.js');
      await seedPermissions();
    },
  },
  {
    id: 'refresh_default_roles',
    description:
      'Batch-refresh default roles for tenants behind seed version',
    envKey: 'STARTUP_REFRESH_DEFAULT_ROLES',
    defaultEnabled: true,
    async run() {
      const { prisma } = await import('../lib/prisma.js');
      const { refreshOutdatedTenants } = await import('../rbac/seed-roles.js');

      const batch = envInt(process.env.STARTUP_ROLE_REFRESH_BATCH, 25, {
        min: 1,
        max: 500,
      });

      const outdatedCount = await prisma.tenant.count({
        where: { rbacSeedVersion: { lt: DEFAULT_ROLE_SEED_VERSION } },
      });

      if (outdatedCount === 0) {
        console.log(
          `[startup] refresh_default_roles: all tenants at v${DEFAULT_ROLE_SEED_VERSION} — skipped`,
        );
        return;
      }

      console.log(
        `[startup] refresh_default_roles: ${outdatedCount} tenant(s) behind v${DEFAULT_ROLE_SEED_VERSION}; ` +
          `processing up to ${batch} this boot…`,
      );

      const summary = await refreshOutdatedTenants({ limit: batch });

      for (const r of summary.results) {
        if (r.ok) {
          const res = r.result || {};
          console.log(
            `[startup]   → ${r.schoolName || r.tenantId}: ` +
              `created=${res.rolesCreated ?? '—'} skipped=${res.rolesSkipped ?? '—'} ` +
              `perms=${res.permissionsAssigned ?? '—'}`,
          );
        } else {
          console.error(
            `[startup]   → ${r.schoolName || r.tenantId}: FAIL ${r.error}`,
          );
        }
      }

      const remaining = Math.max(0, outdatedCount - summary.refreshed);
      if (remaining > 0) {
        console.log(
          `[startup] refresh_default_roles: ${remaining} tenant(s) still outdated — ` +
            `will continue on later boots or run pnpm rbac:refresh-roles`,
        );
      }
    },
  },
];

/**
 * Run enabled startup tasks. Never throws to the caller — logs and continues
 * so a failed optional seed cannot take down the whole app.
 *
 * @returns {Promise<{ ran: string[], skipped: string[], failed: string[] }>}
 */
async function runStartupBootstrap() {
  const summary = { ran: [], skipped: [], failed: [] };

  if (!envFlag(process.env.STARTUP_BOOTSTRAP, true)) {
    console.log('[startup] bootstrap disabled (STARTUP_BOOTSTRAP=false)');
    return summary;
  }

  console.log(
    `[startup] bootstrap starting (defaultRoleSeedVersion=${DEFAULT_ROLE_SEED_VERSION})…`,
  );

  for (const task of STARTUP_TASKS) {
    const enabled = envFlag(process.env[task.envKey], task.defaultEnabled);
    if (!enabled) {
      summary.skipped.push(task.id);
      console.log(
        `[startup] skip ${task.id} (${task.envKey}=false or default off)`,
      );
      continue;
    }

    const started = Date.now();
    try {
      console.log(`[startup] run  ${task.id} — ${task.description}`);
      await task.run();
      summary.ran.push(task.id);
      console.log(
        `[startup] ok   ${task.id} (${Date.now() - started}ms)`,
      );
    } catch (error) {
      summary.failed.push(task.id);
      console.error(
        `[startup] fail ${task.id}:`,
        error instanceof Error ? error.message : error,
      );
    }
  }

  console.log(
    `[startup] bootstrap done — ran=[${summary.ran.join(',') || '—'}] ` +
      `skipped=[${summary.skipped.join(',') || '—'}] ` +
      `failed=[${summary.failed.join(',') || '—'}]`,
  );

  return summary;
}

export { runStartupBootstrap, STARTUP_TASKS, envFlag, envInt };
