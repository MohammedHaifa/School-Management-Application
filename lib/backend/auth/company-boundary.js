/**
 * Company vs tenant boundary (issue #13).
 *
 * Product rule:
 *   - Company users = platform only (tenants, company users, auth, etc.)
 *   - Company users must NEVER receive a school tenant context
 *   - Company users must NEVER call tenant school APIs
 *   - Tenant users must NEVER call company platform APIs (even with admin:super)
 *   - Host type (NEXT_PUBLIC_HOST_TYPE) is not identity — JWT userType is
 *
 * Tenant isolation for school staff/parents is separate (JWT tenantId + RBAC).
 */

/** API path prefixes company users may call (Next.js App Router). */
const PLATFORM_API_PREFIXES = [
  '/api/auth',
  '/api/public',
  '/api/webhooks',
  '/api/tenants',
  '/api/corporates',
  '/api/billing',
  '/api/referrals',
  '/api/platform', // includes /api/platform/learn/* catalog, ingest, uploads
  '/api/users/company',
  // Company-level file ops (no school data)
  '/api/gcs',
  '/api/uploads',
];

/** Paths only a company user may call. Public tenant invite/register are excluded. */
const COMPANY_ONLY_API_PREFIXES = [
  '/api/billing',
  '/api/referrals',
  '/api/platform',
  '/api/users/company',
];

const COMPANY_TENANTS_PUBLIC_PREFIXES = [
  '/api/tenants/invite',
  '/api/tenants/register',
];

const COMPANY_CORPORATES_PUBLIC_PREFIXES = [
  '/api/corporates/invite',
  '/api/corporates/register',
];

class CompanyTenantForbiddenError extends Error {
  /**
   * @param {string} [message]
   */
  constructor(message = 'Company users cannot access tenant school APIs. Use the platform (tenants / company users) only.') {
    super(message);
    this.name = 'CompanyTenantForbiddenError';
    this.statusCode = 403;
    this.code = 'COMPANY_TENANT_FORBIDDEN';
  }
}

class TenantCompanyForbiddenError extends Error {
  /**
   * @param {string} [message]
   */
  constructor(message = 'School users cannot access the company platform.') {
    super(message);
    this.name = 'TenantCompanyForbiddenError';
    this.statusCode = 403;
    this.code = 'TENANT_COMPANY_FORBIDDEN';
  }
}

/**
 * @param {string | null | undefined} pathname
 * @returns {string}
 */
function normalizeApiPath(pathname) {
  if (!pathname) return '';
  const path = String(pathname).split('?')[0];
  try {
    if (path.startsWith('http://') || path.startsWith('https://')) {
      return new URL(path).pathname;
    }
  } catch {
    // keep as-is
  }
  return path;
}

/**
 * @param {string} normalized
 * @param {string[]} prefixes
 * @returns {boolean}
 */
function matchesPrefix(normalized, prefixes) {
  return prefixes.some((prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`));
}

function isPlatformApiPath(pathname) {
  const normalized = normalizeApiPath(pathname);
  if (!normalized) return false;
  return matchesPrefix(normalized, PLATFORM_API_PREFIXES);
}

/**
 * Company management APIs. School users (including School Admin / admin:super)
 * must not call these. Host type is irrelevant — JWT userType is the authority.
 *
 * @param {string | null | undefined} pathname
 * @returns {boolean}
 */
function isCompanyOnlyApiPath(pathname) {
  const normalized = normalizeApiPath(pathname);
  if (!normalized) return false;
  if (matchesPrefix(normalized, COMPANY_ONLY_API_PREFIXES)) return true;
  if (normalized === '/api/tenants' || normalized.startsWith('/api/tenants/')) {
    return !matchesPrefix(normalized, COMPANY_TENANTS_PUBLIC_PREFIXES);
  }
  if (normalized === '/api/corporates' || normalized.startsWith('/api/corporates/')) {
    return !matchesPrefix(normalized, COMPANY_CORPORATES_PUBLIC_PREFIXES);
  }
  return false;
}

/**
 * @param {{ userType?: string } | null | undefined} user
 * @returns {boolean}
 */
function isCompanyUser(user) {
  return user?.userType === 'company';
}

/**
 * Extract pathname from NextRequest / Express-like req.
 * @param {any} req
 * @returns {string | null}
 */
function getRequestPathname(req) {
  if (!req) return null;
  if (typeof req.nextUrl?.pathname === 'string') return req.nextUrl.pathname;
  if (typeof req.url === 'string') {
    try {
      if (req.url.startsWith('http://') || req.url.startsWith('https://')) {
        return new URL(req.url).pathname;
      }
      // relative path
      return req.url.split('?')[0] || null;
    } catch {
      return req.url.split('?')[0] || null;
    }
  }
  return null;
}

/**
 * Throw if a company user hits a non-platform API.
 * @param {{ userType?: string } | null | undefined} user
 * @param {string | null | undefined} pathname
 */
function assertCompanyNotOnTenantApi(user, pathname) {
  if (!isCompanyUser(user)) return;
  if (isPlatformApiPath(pathname)) return;
  throw new CompanyTenantForbiddenError();
}

/**
 * Throw if a school user hits a company-only API.
 * admin:super on a tenant does not grant platform access.
 * @param {{ userType?: string } | null | undefined} user
 * @param {string | null | undefined} pathname
 */
function assertTenantNotOnCompanyApi(user, pathname) {
  if (!user) return;
  if (isCompanyUser(user)) return;
  if (!isCompanyOnlyApiPath(pathname)) return;
  throw new TenantCompanyForbiddenError();
}

/**
 * Resolve tenant id for an authenticated (or anonymous) user.
 * Company → null. Tenant → JWT.tenantId only. Header is never used (#11).
 *
 * Prefer resolveRequestTenant from tenant-resolution.js for full host binding.
 *
 * @param {{ userType?: string, tenantId?: string | null } | null | undefined} user
 * @param {string | null | undefined} [_headerTenantId] ignored (kept for call-site compat)
 * @returns {string | null}
 */
function resolveTenantIdForUser(user, _headerTenantId) {
  if (isCompanyUser(user)) {
    return null;
  }
  if (user && (user.userType === "tenant" || user.tenantId != null)) {
    return user.tenantId ?? null;
  }
  return null;
}

export {
  PLATFORM_API_PREFIXES,
  COMPANY_ONLY_API_PREFIXES,
  CompanyTenantForbiddenError,
  TenantCompanyForbiddenError,
  isPlatformApiPath,
  isCompanyOnlyApiPath,
  isCompanyUser,
  getRequestPathname,
  assertCompanyNotOnTenantApi,
  assertTenantNotOnCompanyApi,
  resolveTenantIdForUser,
};
