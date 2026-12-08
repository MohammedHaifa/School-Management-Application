/**
 * Client-side identity for a corporate admin who is inside one school.
 * The session user is a hidden school account. These helpers keep the person.
 */

export const HIDDEN_CORPORATE_EMAIL_DOMAIN = "@edzul.invalid";

export function isHiddenCorporateEmail(email) {
  return typeof email === "string" && email.toLowerCase().endsWith(HIDDEN_CORPORATE_EMAIL_DOMAIN);
}

export function isCorporateCampusSession(user) {
  return Boolean(user?.corporateAdminId);
}

export function sessionDisplayName(user) {
  const name = typeof user?.fullName === "string" ? user.fullName.trim() : "";
  if (name) return name;
  if (user?.email && !isHiddenCorporateEmail(user.email)) return user.email;
  return "";
}

export function sessionDisplayEmail(user) {
  if (!user?.email || isHiddenCorporateEmail(user.email)) return "";
  return user.email;
}

/**
 * Keep the corporate person across login and GET /api/auth/permissions.
 * A missing name on the permissions payload must not wipe the login name.
 * Returns the same object when nothing changed.
 */
export function mergeCorporateIdentity(current, profile) {
  if (!current || !profile?.corporateAdminId) return current;

  const incomingEmail =
    profile.email && !isHiddenCorporateEmail(profile.email) ? profile.email : "";
  const email = incomingEmail || (isHiddenCorporateEmail(current.email) ? "" : current.email || "");
  const next = {
    ...current,
    fullName: profile.fullName || current.fullName,
    email,
    corporateAdminId: profile.corporateAdminId,
    corporateId: profile.corporateId ?? current.corporateId ?? null,
    corporateUserId: profile.corporateUserId ?? current.corporateUserId ?? null,
    corporateName: profile.corporateName || current.corporateName || null,
    tenantId: profile.tenantId ?? current.tenantId,
  };

  if (
    current.fullName === next.fullName &&
    current.email === next.email &&
    current.corporateAdminId === next.corporateAdminId &&
    current.corporateId === next.corporateId &&
    current.corporateUserId === next.corporateUserId &&
    current.corporateName === next.corporateName &&
    current.tenantId === next.tenantId
  ) {
    return current;
  }
  return next;
}

export function isCorporateAccessRevoked(status, body) {
  return status === 401 && Boolean(body) && body.code === "CORPORATE_ACCESS_REVOKED";
}
