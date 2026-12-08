/**
 * Registration SMS for school admin, staff, parent, and corporate setup.
 *
 * The message carries one fixed address, https://app.eduxsol.com/reg-redirect?id={key}.
 * The key is letters and numbers only. /reg-redirect looks the key up and sends the
 * browser to that record's existing registration page.
 *
 * You're invited to complete registration for {#alp#}. This one-time link
 * expires in {#num#} days: https://app.eduxsol.com/reg-redirect?id={#alp#}
 *
 * Regards,
 * EDZUL-AI SOFTWARE PRIVATE LIMITED
 *
 * The address through id= is static. It is read from COMM_SMS_ADMIN_INVITE_URL.
 * The key is the second {#alp#}. The = sign stays outside that blank.
 * The regards name is the common SMS footer (COMM_SMS_FOOTER_NAME).
 */
import crypto from "crypto";
import { adminInvitePattern, fillSmsTemplate } from "./sms-templates.js";

export const ADMIN_INVITE_LINK_PREFIX = "https://app.eduxsol.com/reg-redirect?id=";

export const REGISTRATION_PATHS = {
  admin: "/admin-register",
  staff: "/staff-register",
  parent: "/parent-register",
  corporate: "/corporate-register",
};

const REGISTRATION_PATH_SET = new Set(Object.values(REGISTRATION_PATHS));

/** Letters and numbers only, so the key fits the DLT {#alp#} blank. */
export function createRegistrationToken() {
  return crypto.randomBytes(16).toString("hex");
}

export function createAdminInviteToken() {
  return createRegistrationToken();
}

export function isSmsAlphabetic(value) {
  return /^[A-Za-z0-9]{1,40}$/.test(String(value || ""));
}

/** School name for {#alp#}. Spaces match the approved sample. Other marks do not. */
export function smsSchoolName(value) {
  const cleaned = String(value || "")
    .replace(/[^A-Za-z0-9 ]+/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40)
    .trim();
  return cleaned || "School";
}

export function smsOrigin(value) {
  const url = new URL(value);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("Registration SMS origin is not a web address.");
  }
  return url.origin;
}

/**
 * Static registration link, always ending in id=.
 * COMM_SMS_ADMIN_INVITE_URL may be the full prefix, a URL ending in ?, or a bare origin.
 */
export function adminInviteLinkPrefix(override, env = process.env) {
  const raw = String(
    (override && String(override).trim()) ||
      env.COMM_SMS_ADMIN_INVITE_URL ||
      env.COMM_SMS_ADMIN_INVITE_ORIGIN ||
      env.NEXT_PUBLIC_EDUX_APP_ORIGIN ||
      ADMIN_INVITE_LINK_PREFIX,
  ).trim();
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Registration SMS origin is not a web address.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("Registration SMS origin is not a web address.");
  }
  if (/[?&]id=$/.test(raw)) return raw;
  const path = url.pathname === "/" ? "/reg-redirect" : url.pathname.replace(/\/$/, "");
  return `${url.origin}${path}?id=`;
}

/** SMS link. The key is appended after the static id= prefix. */
export function adminInviteRedirectUrl(token, appOrigin, env = process.env) {
  if (!isSmsAlphabetic(token)) {
    throw new Error(
      "Registration SMS token must be letters and numbers only, up to 40 characters.",
    );
  }
  return `${adminInviteLinkPrefix(appOrigin, env)}${token}`;
}

/**
 * Existing registration link on the school domain.
 * `origin` is already a web origin, such as https://school.eduxsol.com.
 */
export function registrationUrl(origin, path, token) {
  if (!REGISTRATION_PATH_SET.has(path) || !isSmsAlphabetic(token)) return null;
  return `${smsOrigin(origin)}${path}?token=${token}`;
}

export function adminRegistrationUrl(origin, token) {
  return registrationUrl(origin, REGISTRATION_PATHS.admin, token);
}

export function adminInviteSmsBody({
  schoolName,
  expiresInDays,
  token,
  appOrigin,
  footerName,
  env,
}) {
  const name = smsSchoolName(schoolName);
  const days = String(expiresInDays ?? "").trim();
  if (!/^[0-9]{1,40}$/.test(days)) {
    throw new Error("Registration SMS days must be digits.");
  }
  if (!isSmsAlphabetic(token)) {
    throw new Error(
      "Registration SMS token must be letters and numbers only, up to 40 characters.",
    );
  }
  return fillSmsTemplate(
    "adminInvite",
    [
      ["alp", name],
      ["num", days],
      ["alp", token],
    ],
    {
      shape: adminInvitePattern(adminInviteLinkPrefix(appOrigin, env)),
      footerName,
      env,
    },
  );
}

export function registrationInviteLinkParts(inviteLink) {
  let url;
  try {
    url = new URL(inviteLink);
  } catch {
    return null;
  }
  if (!REGISTRATION_PATH_SET.has(url.pathname)) return null;
  const token = url.searchParams.get("token") || "";
  return { origin: url.origin, path: url.pathname, token };
}

export function adminInviteLinkParts(inviteLink) {
  const parts = registrationInviteLinkParts(inviteLink);
  if (!parts) return null;
  return { origin: parts.origin, path: parts.path, token: parts.token };
}
