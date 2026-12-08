import { finalizeSmsBody } from "./sms-footer.js";

/**
 * Platform DLT template ids. Paste each id from the STPL panel.
 * Add a row for every new SMS. Do not add an environment variable per template.
 *
 * The id is sent as templateid. The text we send is the shape below, then the
 * common footer (Regards, plus COMM_SMS_FOOTER_NAME).
 */

export const DEFAULT_ADMIN_INVITE_LINK_PREFIX = "https://app.eduxsol.com/reg-redirect?id=";

/** Registration row. The address is static. Only the school, the days, and the key are blanks. */
export function adminInvitePattern(linkPrefix = DEFAULT_ADMIN_INVITE_LINK_PREFIX) {
  const prefix = String(linkPrefix || "").trim();
  if (!prefix || prefix.includes("{#") || /[\r\n]/.test(prefix)) {
    throw new Error("Registration SMS link must be fixed text.");
  }
  return `You're invited to complete registration for {#alp#}. This one-time link expires in {#num#} days: ${prefix}{#alp#}`;
}

export const SMS_TEMPLATES = {
  adminInvite: {
    id: "",
    shape: adminInvitePattern(),
  },
  passwordReset: {
    id: "",
    shape: "Your OTP for resetting your password is {#num#}. It is valid for 10 minutes.",
  },
};

export function smsTemplateId(key) {
  const id = String(SMS_TEMPLATES[key]?.id || "").trim();
  return id || null;
}

/**
 * Replace {#tag#} blanks from left to right. Repeated tags take the next value.
 * The common DLT footer is added after the blanks are filled.
 */
export function fillSmsTemplate(key, values, options = {}) {
  if (!SMS_TEMPLATES[key]) throw new Error(`Unknown SMS template ${key}.`);
  const shape = options.shape || SMS_TEMPLATES[key].shape;
  if (!shape) throw new Error(`Unknown SMS template ${key}.`);
  let text = shape;
  for (const [tag, value] of values) {
    const needle = `{#${tag}#}`;
    const at = text.indexOf(needle);
    if (at < 0) throw new Error(`SMS template ${key} is missing ${needle}.`);
    text = text.slice(0, at) + value + text.slice(at + needle.length);
  }
  if (text.includes("{#")) throw new Error(`SMS template ${key} still has an empty blank.`);
  return finalizeSmsBody(text, { footerName: options.footerName, env: options.env });
}
