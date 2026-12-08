/**
 * RBAC v2 — Default Role Seeder (bulk + versioned)
 *
 * Seeds pre-defined roles, permissions, and groups for a tenant.
 * Idempotent: adds missing default role permissions; never removes custom grants.
 *
 * Called from:
 *   - Tenant onboard (tenant.service.js) — full seed for the new school
 *   - Startup catch-up — only tenants with rbacSeedVersion < DEFAULT_ROLE_SEED_VERSION
 *   - Manual: pnpm rbac:refresh-roles
 *
 * Role Templates (11 default roles):
 *   1. School Admin … 10. Transport Manager, 11. Librarian
 *
 * When you change DEFAULT_ROLES / DEFAULT_GROUPS defaults, bump
 * DEFAULT_ROLE_SEED_VERSION in seed-version.js so outdated tenants catch up.
 */

import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { DEFAULT_ROLE_SEED_VERSION } from './seed-version.js';

// ─────────────────────────────────────────────────────────────────────
// Default Role Definitions
// ─────────────────────────────────────────────────────────────────────

const DEFAULT_ROLES = [
  {
    name: 'School Admin',
    group: 'Administration',
    description: 'Full system access — manage everything within the school',
    permissions: ['admin:super'],
  },
  {
    name: 'Principal',
    group: 'Administration',
    description: 'Oversees all academic and administrative operations',
    permissions: [
      'dashboard:view',
      'users:read', 'users:write', 'users:edit',
      'roles:read', 'roles:write', 'roles:edit', 'roles:assign',
      'students:read', 'students:write', 'students:edit', 'students:delete', 'students:promote',
      'teachers:read', 'teachers:write', 'teachers:edit',
      'courses:read', 'courses:write', 'courses:edit',
      'grades:read', 'grades:write', 'grades:edit',
      'sections:read', 'sections:write', 'sections:edit',
      'subjects:read', 'subjects:write', 'subjects:edit',
      'section-subjects:read', 'section-subjects:write',
      'syllabus:read', 'syllabus:write', 'syllabus:progress',
      'diary:read', 'diary:write',
      'milestones:read', 'milestones:write',
      'attendance:read', 'attendance:mark', 'attendance:report',
      'staff-attendance:read', 'staff-attendance:read:own', 'staff-attendance:mark', 'staff-attendance:mark:own', 'staff-attendance:report',
      'exams:read', 'exams:write', 'exams:edit', 'exams:manage',
      'exam-schedules:read', 'exam-schedules:write', 'exam-schedules:edit',
      'marks:read', 'marks:entry', 'marks:publish',
      'results:read', 'results:publish', 'results:export',
      'grading:read', 'grading:write', 'grading:edit',
      'fee-heads:read', 'fee-terms:read', 'section-fees:read', 'student-fees:read',
      'fee-payments:read', 'fee-refunds:read',
      'pocket-money:read',
      'accounts:read', 'transactions:read',
      'timetable:read', 'timetable:write', 'timetable:edit', 'timetable:delete',
      'timetable-structures:read', 'timetable-structures:write',
      'timetable-periods:read', 'timetable-periods:write',
      'teacher-assignments:read', 'teacher-assignments:write',
      'teacher-capabilities:read', 'teacher-capabilities:write',
      'teacher-availability:read', 'teacher-availability:write',
      'leave:read', 'leave:approve', 'leave:manage',
      'holidays:read', 'holidays:write', 'holidays:edit',
      'parents:read', 'parents:write', 'parents:edit',
      'transport:read', 'transport:write', 'transport:assign',
      'infrastructure:read', 'infrastructure:write', 'infrastructure:edit',
      'store:read', 'store:write', 'store:order', 'store:process',
      'visitors:read', 'visitors:write', 'visitors:approve', 'visitors:check-in',
      'imports:execute',
      'settings:read',
      'academic-years:read', 'academic-years:write', 'academic-years:edit',
      'reports:view', 'reports:export',
      'query-bot:ask',
      // Hostel (full operational access; allocate + staff assign)
      'hostel:read', 'hostel:manage', 'hostel:assign-staff', 'hostel:allocate',
      // Library (full operational access; catalog + desk)
      'library:read', 'library:manage', 'library:circulate',
      // Payroll (view + config; process reserved for dedicated payroll ops / admin)
      'payroll:read',
      'salary-components:read', 'salary-components:write',
      'compensation:read', 'compensation:write',
      // Communication
      'communication-notifications:read', 'communication-notifications:write',
      'communication-publications:read', 'communication-publications:write',
      'communication-publications:approve',
      'communication-automation:manage',
      'communication-templates:manage',
      'communication-channels:manage',
    ],
  },
  {
    name: 'Academic Coordinator',
    group: 'Academic Staff',
    description: 'Manages curriculum, teachers, timetables, and academic operations',
    permissions: [
      'dashboard:view',
      'students:read', 'students:write', 'students:edit',
      'teachers:read', 'teachers:write', 'teachers:edit',
      'courses:read', 'courses:write', 'courses:edit',
      'grades:read', 'grades:write', 'grades:edit',
      'sections:read', 'sections:write', 'sections:edit',
      'subjects:read', 'subjects:write', 'subjects:edit',
      'section-subjects:read', 'section-subjects:write',
      'syllabus:read', 'syllabus:write', 'syllabus:progress',
      'diary:read', 'diary:write',
      'milestones:read', 'milestones:write',
      'attendance:read',
      'staff-attendance:read:own', 'staff-attendance:mark:own',
      'exams:read', 'exams:write', 'exams:edit',
      'exam-schedules:read', 'exam-schedules:write', 'exam-schedules:edit',
      'marks:read', 'marks:entry', 'marks:publish',
      'results:read', 'results:publish',
      'timetable:read', 'timetable:write', 'timetable:edit', 'timetable:delete',
      'timetable-structures:read', 'timetable-structures:write',
      'timetable-periods:read', 'timetable-periods:write',
      'teacher-assignments:read', 'teacher-assignments:write',
      'teacher-capabilities:read', 'teacher-capabilities:write',
      'teacher-availability:read',
      'holidays:read', 'holidays:write', 'holidays:edit',
      'leave:read', 'leave:approve',
      'academic-years:read', 'academic-years:write', 'academic-years:edit',
      'reports:view',
      // Communication — compose notifications; read publications
      'communication-notifications:read', 'communication-notifications:write',
      'communication-publications:read',
    ],
  },
  {
    name: 'Class Teacher',
    group: 'Teaching Staff',
    description: 'Manages assigned section — attendance, marks, student records',
    permissions: [
      'dashboard:view',
      'students:read:section',
      'attendance:read:section', 'attendance:mark:section',
      'staff-attendance:read:own', 'staff-attendance:mark:own',
      'marks:read:section', 'marks:entry:section',
      'teacher-availability:read', 'teacher-availability:write',
      // Own leave + approve student leave for section (section in-charge)
      'leave:read:own', 'leave:apply', 'leave:read', 'leave:approve',
      // Academic catalog (lists filtered to assignments / section in-charge)
      'courses:read', 'grades:read', 'sections:read', 'subjects:read',
      'section-subjects:read', 'academic-years:read',
      'syllabus:read', 'syllabus:progress',
      'diary:read', 'diary:write',
      'milestones:read', 'milestones:write',
      'holidays:read',
      'timetable:read',
      'teacher-assignments:read',
      'reports:view',
    ],
  },
  {
    name: 'Subject Teacher',
    group: 'Teaching Staff',
    description: 'Teaches assigned subjects — marks entry, attendance for assigned sections',
    permissions: [
      'dashboard:view',
      'students:read:section',
      'attendance:read:section', 'attendance:mark:section',
      'staff-attendance:read:own', 'staff-attendance:mark:own',
      'marks:read:section', 'marks:entry:section',
      'teacher-availability:read', 'teacher-availability:write',
      'leave:read:own', 'leave:apply',
      // Subject teachers may also be section in-charge for leave approvals
      'leave:read', 'leave:approve',
      // Academic catalog (lists filtered to assignments)
      'courses:read', 'grades:read', 'sections:read', 'subjects:read',
      'section-subjects:read', 'academic-years:read',
      'syllabus:read', 'syllabus:progress',
      'diary:read', 'diary:write',
      'milestones:read', 'milestones:write',
      'holidays:read',
      'timetable:read',
      'teacher-assignments:read',
      'reports:view',
    ],
  },
  {
    name: 'Accountant',
    group: 'Finance',
    description: 'Manages all financial operations — fees, payments, refunds, accounts',
    permissions: [
      'dashboard:view',
      'fee-heads:read', 'fee-heads:write', 'fee-heads:edit', 'fee-heads:delete',
      'fee-terms:read', 'fee-terms:write', 'fee-terms:edit', 'fee-terms:delete',
      'section-fees:read', 'section-fees:write', 'section-fees:delete',
      'student-fees:read', 'student-fees:write',
      'fee-payments:read', 'fee-payments:collect',
      'fee-refunds:read', 'fee-refunds:process',
      'pocket-money:read', 'pocket-money:deposit', 'pocket-money:disburse',
      'accounts:read', 'accounts:write', 'accounts:edit',
      'transactions:read', 'transactions:write',
      // Payroll processing for finance staff
      'payroll:read', 'payroll:process',
      'salary-components:read', 'salary-components:write',
      'compensation:read', 'compensation:write',
      'students:read',
      'staff-attendance:read:own', 'staff-attendance:mark:own',
      'reports:view', 'reports:export',
    ],
  },
  {
    name: 'Receptionist / Clerk',
    group: 'Administration',
    description: 'Front-desk operations — student registration, visitor management, data imports',
    permissions: [
      'dashboard:view',
      'students:read', 'students:write',
      'staff-attendance:read:own', 'staff-attendance:mark:own',
      'visitors:read', 'visitors:write', 'visitors:approve', 'visitors:check-in',
      'imports:execute',
      'parents:read',
      'holidays:read',
      'leave:read',
      // Communication — view notification history only
      'communication-notifications:read',
    ],
  },
  {
    name: 'Parent',
    group: 'Parents',
    description: 'View own children — attendance, marks, results, fees, and store orders placed by the school',
    permissions: [
      'dashboard:view',
      'students:read:own',
      'attendance:read:own',
      'marks:read:own',
      'results:read:own',
      'student-fees:read:own',
      'fee-payments:read:own',
      'leave:read:own',
      'parent-portal:access',
      'query-bot:ask',
    ],
  },
  {
    name: 'Driver',
    group: 'Transport',
    description: 'View assigned routes and students on their vehicle',
    permissions: [
      'dashboard:view',
      'transport:read:assigned',
      'transport:trip',
      'students:read:section',
      'staff-attendance:read:own', 'staff-attendance:mark:own',
      'leave:read:own', 'leave:apply',
    ],
  },
  {
    name: 'Transport Manager',
    group: 'Transport',
    description: 'Manages all transport operations — vehicles, routes, driver assignments',
    permissions: [
      'dashboard:view',
      'transport:read', 'transport:write', 'transport:assign',
      'students:read',
      'staff-attendance:read:own', 'staff-attendance:mark:own',
      'leave:read',
      'holidays:read',
      'reports:view',
    ],
  },
  {
    name: 'Librarian',
    group: 'Support Staff',
    description: 'Manages the school library — catalog, issue and return, overdue list',
    permissions: [
      'dashboard:view',
      'library:read', 'library:manage', 'library:circulate',
      'students:read',
      'teachers:read',
      'reports:view',
      'staff-attendance:read:own', 'staff-attendance:mark:own',
      'leave:read:own', 'leave:apply',
    ],
  },
];

// ─────────────────────────────────────────────────────────────────────
// Default Groups
// ─────────────────────────────────────────────────────────────────────

const DEFAULT_GROUPS = [
  { name: 'Administration', description: 'Principal, Admin, Clerk, Receptionist' },
  { name: 'Teaching Staff', description: 'Class Teacher, Subject Teacher, Lab Incharge' },
  { name: 'Academic Staff', description: 'Academic Coordinator, Exam Coordinator' },
  { name: 'Finance', description: 'Accountant, Bursar' },
  { name: 'Transport', description: 'Transport Manager, Driver, Conductor' },
  { name: 'Parents', description: 'All parent users' },
  { name: 'Support Staff', description: 'Office Boy, Cleaner, Security, Librarian' },
];

// ─────────────────────────────────────────────────────────────────────
// Seeder (bulk)
// ─────────────────────────────────────────────────────────────────────

const INSERT_CHUNK = 400;

/**
 * @template T
 * @param {T[]} arr
 * @param {number} size
 * @returns {T[][]}
 */
function chunk(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

/**
 * Stamp tenant as current for the default-role template version.
 * @param {string} tenantId
 * @param {number} [version]
 */
async function markTenantRbacSeedVersion(
  tenantId,
  version = DEFAULT_ROLE_SEED_VERSION,
) {
  await prisma.tenant.update({
    where: { id: tenantId },
    data: { rbacSeedVersion: version },
  });
}

/**
 * Seed default roles, groups, and role_permissions for a tenant (bulk SQL).
 * Idempotent — safe to call multiple times for the same tenant.
 * Marks tenant.rbacSeedVersion = DEFAULT_ROLE_SEED_VERSION on success.
 *
 * @param {string} tenantId - The tenant to seed roles for
 * @param {{ markVersion?: boolean }} [options]
 * @returns {Promise<{ rolesCreated: number, rolesSkipped: number, permissionsAssigned: number, seedVersion: number }>}
 */
async function seedDefaultRoles(tenantId, options = {}) {
  const markVersion = options.markVersion !== false;

  const existingRoleNames = new Set(
    (
      await prisma.role.findMany({
        where: { tenantId, roleName: { in: DEFAULT_ROLES.map((r) => r.name) } },
        select: { roleName: true },
      })
    ).map((r) => r.roleName),
  );

  // 1. Bulk upsert groups
  if (DEFAULT_GROUPS.length) {
    const groupValues = DEFAULT_GROUPS.map((g) =>
      Prisma.sql`(
        ${randomUUID()},
        ${tenantId},
        ${g.name},
        ${g.description ?? null},
        NOW(),
        NOW()
      )`,
    );
    await prisma.$executeRaw`
      INSERT INTO "groups" (id, "tenantId", "groupName", description, "createdAt", "updatedAt")
      VALUES ${Prisma.join(groupValues)}
      ON CONFLICT ("tenantId", "groupName") DO UPDATE SET
        description = EXCLUDED.description,
        "updatedAt" = NOW()
    `;
  }

  // 2. Bulk upsert default roles
  if (DEFAULT_ROLES.length) {
    const roleValues = DEFAULT_ROLES.map((r) =>
      Prisma.sql`(
        ${randomUUID()},
        ${tenantId},
        ${r.name},
        ${r.description ?? null},
        true,
        NOW(),
        NOW()
      )`,
    );
    await prisma.$executeRaw`
      INSERT INTO "roles" (id, "tenantId", "roleName", description, "isDefault", "createdAt", "updatedAt")
      VALUES ${Prisma.join(roleValues)}
      ON CONFLICT ("tenantId", "roleName") DO UPDATE SET
        description = EXCLUDED.description,
        "isDefault" = true,
        "updatedAt" = NOW()
    `;
  }

  // 3. Load maps (few queries total)
  const [roles, groups, permissions] = await Promise.all([
    prisma.role.findMany({
      where: { tenantId, roleName: { in: DEFAULT_ROLES.map((r) => r.name) } },
      select: { id: true, roleName: true },
    }),
    prisma.group.findMany({
      where: { tenantId, groupName: { in: DEFAULT_GROUPS.map((g) => g.name) } },
      select: { id: true, groupName: true },
    }),
    prisma.permission.findMany({
      select: { id: true, code: true },
    }),
  ]);

  const roleByName = new Map(roles.map((r) => [r.roleName, r.id]));
  const groupByName = new Map(groups.map((g) => [g.groupName, g.id]));
  const permByCode = new Map(permissions.map((p) => [p.code, p.id]));

  // 4. Bulk insert missing role_permissions (ON CONFLICT DO NOTHING)
  /** @type {{ roleId: string, permissionId: string, tenantId: string }[]} */
  const rpRows = [];
  for (const roleDef of DEFAULT_ROLES) {
    const roleId = roleByName.get(roleDef.name);
    if (!roleId) continue;
    for (const code of roleDef.permissions) {
      const permissionId = permByCode.get(code);
      if (!permissionId) {
        console.warn(
          `[SeedRoles] Permission "${code}" not found in catalog — skipping for role "${roleDef.name}"`,
        );
        continue;
      }
      rpRows.push({ roleId, permissionId, tenantId });
    }
  }

  for (const part of chunk(rpRows, INSERT_CHUNK)) {
    const values = part.map(
      (r) =>
        Prisma.sql`(${r.roleId}, ${r.permissionId}, ${r.tenantId}, NOW())`,
    );
    await prisma.$executeRaw`
      INSERT INTO "role_permissions" ("roleId", "permissionId", "tenantId", "createdAt")
      VALUES ${Prisma.join(values)}
      ON CONFLICT ("roleId", "permissionId", "tenantId") DO NOTHING
    `;
  }

  // 5. Bulk link roles to groups
  /** @type {{ roleId: string, groupId: string, tenantId: string }[]} */
  const rgRows = [];
  for (const roleDef of DEFAULT_ROLES) {
    const roleId = roleByName.get(roleDef.name);
    const groupId = groupByName.get(roleDef.group);
    if (!roleId || !groupId) continue;
    rgRows.push({ roleId, groupId, tenantId });
  }

  if (rgRows.length) {
    const values = rgRows.map(
      (r) => Prisma.sql`(${r.roleId}, ${r.groupId}, ${r.tenantId}, NOW())`,
    );
    await prisma.$executeRaw`
      INSERT INTO "role_groups" ("roleId", "groupId", "tenantId", "createdAt")
      VALUES ${Prisma.join(values)}
      ON CONFLICT ("roleId", "groupId", "tenantId") DO NOTHING
    `;
  }

  // Parents visit the school store; only operators place orders.
  const parentRoleId = roleByName.get("Parent");
  const parentOrderOwnId = permByCode.get("store:order:own");
  if (parentRoleId && parentOrderOwnId) {
    await prisma.rolePermission.deleteMany({
      where: { tenantId, roleId: parentRoleId, permissionId: parentOrderOwnId },
    });
  }

  if (markVersion) {
    await markTenantRbacSeedVersion(tenantId, DEFAULT_ROLE_SEED_VERSION);
  }

  let rolesCreated = 0;
  let rolesSkipped = 0;
  for (const roleDef of DEFAULT_ROLES) {
    if (existingRoleNames.has(roleDef.name)) rolesSkipped++;
    else rolesCreated++;
  }

  const permissionsAssigned = rpRows.length;

  console.log(
    `✅ RBAC: Seeded ${DEFAULT_ROLES.length} roles for tenant ${tenantId} ` +
      `(${rolesCreated} created, ${rolesSkipped} already existed, ${permissionsAssigned} permission links ensured) ` +
      `[bulk v${DEFAULT_ROLE_SEED_VERSION}]`,
  );

  return {
    rolesCreated,
    rolesSkipped,
    permissionsAssigned,
    seedVersion: DEFAULT_ROLE_SEED_VERSION,
  };
}

/**
 * Refresh default roles for tenants behind DEFAULT_ROLE_SEED_VERSION.
 *
 * @param {{ limit?: number, tenantIds?: string[] }} [options]
 * @returns {Promise<{
 *   version: number,
 *   outdatedFound: number,
 *   refreshed: number,
 *   failed: number,
 *   results: Array<{ tenantId: string, schoolName: string|null, ok: boolean, error?: string, result?: object }>
 * }>}
 */
async function refreshOutdatedTenants(options = {}) {
  const version = DEFAULT_ROLE_SEED_VERSION;
  const limit =
    options.limit === undefined || options.limit === null
      ? undefined
      : Math.max(0, Number(options.limit) || 0);

  /** @type {{ id: string, schoolName: string|null }[]} */
  let tenants;
  if (options.tenantIds?.length) {
    tenants = await prisma.tenant.findMany({
      where: { id: { in: options.tenantIds } },
      select: { id: true, schoolName: true },
    });
  } else {
    tenants = await prisma.tenant.findMany({
      where: { rbacSeedVersion: { lt: version } },
      select: { id: true, schoolName: true },
      orderBy: { createdAt: 'asc' },
      ...(limit !== undefined ? { take: limit } : {}),
    });
  }

  const summary = {
    version,
    outdatedFound: tenants.length,
    refreshed: 0,
    failed: 0,
    results: /** @type {Array<{ tenantId: string, schoolName: string|null, ok: boolean, error?: string, result?: object }>} */ (
      []
    ),
  };

  for (const t of tenants) {
    try {
      const result = await seedDefaultRoles(t.id);
      summary.refreshed++;
      summary.results.push({
        tenantId: t.id,
        schoolName: t.schoolName,
        ok: true,
        result,
      });
    } catch (error) {
      summary.failed++;
      summary.results.push({
        tenantId: t.id,
        schoolName: t.schoolName,
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      });
      console.error(
        `[SeedRoles] Failed for tenant ${t.schoolName || t.id}:`,
        error instanceof Error ? error.message : error,
      );
    }
  }

  return summary;
}

// ─────────────────────────────────────────────────────────────────────
// Exports
// ─────────────────────────────────────────────────────────────────────
export {
  seedDefaultRoles,
  refreshOutdatedTenants,
  markTenantRbacSeedVersion,
  DEFAULT_ROLES,
  DEFAULT_GROUPS,
  DEFAULT_ROLE_SEED_VERSION,
};