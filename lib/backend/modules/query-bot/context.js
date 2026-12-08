/**
 * ZAI request context — identity, permissions, and RBAC scopes.
 *
 * Built once per request for entity resolve, MCP tool allowlists, and
 * tenant-scoped Prisma in tool implementations. Security stays in code.
 */

import { prisma } from '../../lib/prisma.js';
import { resolveEffectivePermissions } from '../../rbac/engine.js';
import { ScopeResolver } from '../../rbac/scope-resolver.js';

/**
 * @typedef {Object} ZaiScopes
 * @property {string|null} teacherId
 * @property {string[]|null} sectionIds - null = unrestricted
 * @property {string[]|null} studentIds - null = unrestricted
 * @property {boolean} unrestrictedStudents
 * @property {boolean} unrestrictedSections
 */

/**
 * @typedef {Object} ZaiContext
 * @property {string} userId
 * @property {string} tenantId
 * @property {string} userType
 * @property {string|null} [email]
 * @property {string[]} roleIds
 * @property {number} permVersion
 * @property {string[]} permissions
 * @property {ZaiScopes} scopes
 * @property {string|null} academicYearId
 * @property {number} pipelineVersion
 */

/**
 * @param {Set<string>|null|undefined} setOrNull
 * @returns {string[]|null}
 */
function setToArrayOrNull(setOrNull) {
  if (setOrNull == null) return null;
  return Array.from(setOrNull);
}

/**
 * Build a ScopeResolver-compatible fake request.
 * @param {{ userId: string, tenantId: string, userType: string, roleIds: string[], permVersion: number }} identity
 */
function asScopeReq(identity) {
  return {
    user: {
      userId: identity.userId,
      tenantId: identity.tenantId,
      userType: identity.userType,
      roleIds: identity.roleIds || [],
      permVersion: identity.permVersion || 0,
    },
  };
}

/**
 * @param {object} identity
 * @param {string} identity.userId
 * @param {string} identity.tenantId
 * @param {string} [identity.userType]
 * @param {string|null} [identity.email]
 * @param {string[]} [identity.roleIds]
 * @param {number} [identity.permVersion]
 * @param {number} [identity.pipelineVersion]
 * @returns {Promise<ZaiContext>}
 */
export async function buildZaiContext(identity) {
  const userId = identity.userId;
  const tenantId = identity.tenantId;
  const userType = identity.userType || 'tenant';
  const roleIds = identity.roleIds || [];
  const permVersion = identity.permVersion || 0;
  const pipelineVersion = identity.pipelineVersion ?? 3;

  /** @type {string[]} */
  let permissions = [];
  /** @type {string[]} */
  let enabledModules = [];
  try {
    const permSet = await resolveEffectivePermissions({
      userId,
      tenantId,
      roleIds,
      permVersion,
      userType,
    });
    permissions = Array.from(permSet);
  } catch (err) {
    console.warn('[ZAI] Could not resolve permissions for context:', err?.message || err);
  }

  try {
    const { getEnabledModuleKeys } = await import('../entitlements/entitlements.service.js');
    enabledModules = [...(await getEnabledModuleKeys(tenantId))];
  } catch (err) {
    console.warn('[ZAI] Could not resolve entitlements for context:', err?.message || err);
  }

  const scopeReq = asScopeReq({ userId, tenantId, userType, roleIds, permVersion });

  let teacherId = null;
  try {
    const teacher = await prisma.teacher.findUnique({
      where: { userId },
      select: { id: true },
    });
    teacherId = teacher?.id ?? null;
  } catch {
    teacherId = null;
  }

  /** @type {string[]|null} */
  let sectionIds = null;
  /** @type {string[]|null} */
  let studentIds = null;
  let unrestrictedStudents = true;
  let unrestrictedSections = true;

  try {
    const allowedSections = await ScopeResolver.getAllowedSections(scopeReq);
    unrestrictedSections = allowedSections == null;
    sectionIds = setToArrayOrNull(allowedSections);

    const allowedStudents = await ScopeResolver.getAllowedStudents(scopeReq);
    unrestrictedStudents = allowedStudents == null;
    studentIds = setToArrayOrNull(allowedStudents);
  } catch (err) {
    // Fail closed on scope resolution errors: empty sets (not unrestricted)
    console.warn('[ZAI] Scope resolution failed; defaulting to empty scopes:', err?.message || err);
    unrestrictedStudents = false;
    unrestrictedSections = false;
    sectionIds = [];
    studentIds = [];
  }

  const forcedStudentId =
    identity.forcedStudentId && typeof identity.forcedStudentId === 'string'
      ? identity.forcedStudentId.trim()
      : '';
  if (forcedStudentId) {
    const allowed =
      unrestrictedStudents || (studentIds || []).includes(forcedStudentId);
    if (allowed) {
      studentIds = [forcedStudentId];
      unrestrictedStudents = false;
    }
  }

  let academicYearId = null;
  try {
    const year = await prisma.academicYear.findFirst({
      where: { tenantId, status: 'active' },
      select: { id: true },
      orderBy: { startDate: 'desc' },
    });
    academicYearId = year?.id ?? null;
  } catch {
    academicYearId = null;
  }

  return {
    userId,
    tenantId,
    userType,
    email: identity.email ?? null,
    roleIds,
    permVersion,
    permissions,
    enabledModules,
    scopes: {
      teacherId,
      sectionIds,
      studentIds,
      unrestrictedStudents,
      unrestrictedSections,
    },
    academicYearId,
    pipelineVersion,
  };
}
