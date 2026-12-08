/**
 * Map a registration key to the existing registration page for that record.
 * The key is the registration token. School destinations use the stored
 * school domain, never the query string.
 */
import { prisma } from "../../lib/prisma.js";
import { originForStoredDomain } from "../../auth/tenant-resolution.js";
import {
  REGISTRATION_PATHS,
  isSmsAlphabetic,
  registrationUrl,
  smsOrigin,
} from "./admin-invite-sms.js";

export function corporateRegistrationOrigin(env = process.env) {
  const host = String(env.NEXT_PUBLIC_COMPANY_HOST || "").trim();
  if (!host) return null;
  try {
    return smsOrigin(/^https?:\/\//i.test(host) ? host : `https://${host}`);
  } catch {
    return null;
  }
}

function schoolTarget(domain, path, token) {
  const origin = originForStoredDomain(domain);
  if (!origin) return null;
  const url = registrationUrl(origin, path, token);
  if (!url) return null;
  return { origin, path, token };
}

/**
 * @returns {{ origin: string | null, path: string, token: string } | null}
 * Corporate origin is null when NEXT_PUBLIC_COMPANY_HOST is unset. The caller
 * then uses the host that served /reg-redirect.
 */
export async function registrationTargetForKey(id, db = prisma, env = process.env) {
  if (!isSmsAlphabetic(id)) return null;

  const user = await db.user.findFirst({
    where: { registrationToken: id, userType: { in: ["tenant", "corporate"] } },
    select: {
      registrationToken: true,
      userType: true,
      tenant: { select: { domain: true } },
    },
  });
  if (user?.userType === "tenant" && user.registrationToken) {
    return schoolTarget(user.tenant?.domain, REGISTRATION_PATHS.admin, user.registrationToken);
  }
  if (user?.userType === "corporate" && user.registrationToken) {
    return {
      origin: corporateRegistrationOrigin(env),
      path: REGISTRATION_PATHS.corporate,
      token: user.registrationToken,
    };
  }

  const teacher = await db.teacher.findFirst({
    where: { registrationToken: id },
    select: {
      registrationToken: true,
      tenant: { select: { domain: true } },
    },
  });
  if (teacher?.registrationToken) {
    return schoolTarget(teacher.tenant?.domain, REGISTRATION_PATHS.staff, teacher.registrationToken);
  }

  const parent = await db.parent.findFirst({
    where: { registrationToken: id },
    select: {
      registrationToken: true,
      tenant: { select: { domain: true } },
    },
  });
  if (parent?.registrationToken) {
    return schoolTarget(parent.tenant?.domain, REGISTRATION_PATHS.parent, parent.registrationToken);
  }

  return null;
}

export async function adminRegistrationUrlForKey(id, db = prisma, env = process.env) {
  const target = await registrationTargetForKey(id, db, env);
  if (!target?.origin) return null;
  return registrationUrl(target.origin, target.path, target.token);
}
