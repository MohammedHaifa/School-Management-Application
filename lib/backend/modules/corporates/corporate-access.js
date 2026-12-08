/**
 * Pure rules for a corporate admin session.
 * The database lookup lives in corporate-session.js. These functions only decide.
 */

export const CORPORATE_ACCESS_MESSAGE = "This campus is no longer available. Sign in again.";
export const CORPORATE_SUSPENDED_MESSAGE = "This corporate is suspended.";
export const CORPORATE_INACTIVE_MESSAGE = "This account is not active.";

const SETUP_TTL_MS = 72 * 60 * 60 * 1000;

/** Hidden school login created for a corporate admin on one campus. */
export const ACTING_USER_EMAIL_PREFIX = "corporate-acting.";
export const ACTING_USER_EMAIL_SUFFIX = "@edzul.invalid";

const AUTH_RECHECK_SKIP = new Set([
  "/api/auth",
  "/api/auth/login",
  "/api/auth/logout",
  "/api/auth/forget-password",
  "/api/auth/reset-password-with-otp",
]);

export function isActingUserEmail(email) {
  return (
    typeof email === "string" &&
    email.startsWith(ACTING_USER_EMAIL_PREFIX) &&
    email.endsWith(ACTING_USER_EMAIL_SUFFIX)
  );
}

/**
 * Prisma filter for school directories and message audiences.
 * The email prefix still matches after the acting row is gone, so a failed
 * hard delete cannot put the hidden login back into those lists.
 */
export const visibleSchoolUser = {
  corporateActingUser: { is: null },
  NOT: { email: { startsWith: ACTING_USER_EMAIL_PREFIX } },
};

export function corporateSetupState(registrationToken, registrationTokenExp, now = new Date()) {
  if (!registrationToken) return "complete";
  const expires = registrationTokenExp ? new Date(registrationTokenExp).getTime() : 0;
  if (!expires || Number.isNaN(expires) || expires <= now.getTime()) return "expired";
  return "pending";
}

export function corporateInviteExpiry(now = new Date()) {
  return new Date(now.getTime() + SETUP_TTL_MS);
}

/**
 * @param {string | null | undefined} pathname
 */
export function corporateRecheckSkipped(pathname) {
  const path = normalizePath(pathname);
  if (!path) return false;
  // Login, logout, and password reset must run even when a revoked campus cookie is still sent.
  // /api/auth/permissions and /api/auth/corporate/* stay on the recheck.
  if (AUTH_RECHECK_SKIP.has(path)) return true;
  if (path === "/api/public" || path.startsWith("/api/public/")) return true;
  if (path === "/api/webhooks" || path.startsWith("/api/webhooks/")) return true;
  if (
    path === "/api/tenants/register" ||
    path === "/api/tenants/invite" ||
    path.startsWith("/api/tenants/invite/")
  ) {
    return true;
  }
  if (
    path === "/api/corporates/register" ||
    path === "/api/corporates/invite" ||
    path.startsWith("/api/corporates/invite/")
  ) {
    return true;
  }
  return false;
}

/**
 * A normal school user has no acting row and no corporate claim.
 * A corporate session must still match the hidden school user, the admin,
 * and an active corporate. A hidden user presented without that claim is refused.
 *
 * @param {{
 *   claimAdminId?: string | null,
 *   claimCorporateId?: string | null,
 *   claimTenantId?: string | null,
 *   acting?: {
 *     adminId: string,
 *     corporateId: string,
 *     tenantId: string,
 *     corporateStatus?: string | null,
 *     userStatus?: string | null,
 *     deletedAt?: Date | string | null,
 *   } | null,
 * }} input
 */
export function evaluateCorporateSession(input) {
  const claimAdminId = input?.claimAdminId || null;
  const acting = input?.acting || null;
  if (!acting && !claimAdminId) return { ok: true };
  if (
    !acting ||
    !claimAdminId ||
    claimAdminId !== acting.adminId ||
    (input.claimCorporateId && input.claimCorporateId !== acting.corporateId) ||
    (input.claimTenantId && input.claimTenantId !== acting.tenantId)
  ) {
    return { ok: false, message: CORPORATE_ACCESS_MESSAGE };
  }
  if (acting.corporateStatus !== "active") {
    return { ok: false, message: CORPORATE_SUSPENDED_MESSAGE };
  }
  if (acting.deletedAt || acting.userStatus !== "active") {
    return { ok: false, message: CORPORATE_INACTIVE_MESSAGE };
  }
  return { ok: true };
}

function normalizePath(pathname) {
  if (!pathname) return "";
  let raw = String(pathname).split("?")[0];
  try {
    if (raw.startsWith("http://") || raw.startsWith("https://")) raw = new URL(raw).pathname;
  } catch {
    // keep the raw path
  }
  if (raw.length > 1 && raw.endsWith("/")) raw = raw.slice(0, -1);
  return raw;
}
