/**
 * Default-role template version.
 *
 * Bump this integer whenever DEFAULT_ROLES / DEFAULT_GROUPS change in a way
 * that existing tenants should receive new (additive) default permissions.
 *
 * Startup catch-up only refreshes tenants where:
 *   tenant.rbacSeedVersion < DEFAULT_ROLE_SEED_VERSION
 *
 * After a successful seedDefaultRoles(tenantId), the tenant is stamped with
 * this version so routine boots stay O(1) once everyone is current.
 */
export const DEFAULT_ROLE_SEED_VERSION = 8;
