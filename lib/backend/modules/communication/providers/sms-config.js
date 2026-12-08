/**
 * SMS provider selection and credential resolution.
 * COMM_SMS_PROVIDER=twilio | quick_sms  (default twilio)
 * Tenant ChannelConfiguration.config.provider can override for that school.
 */

export const SMS_PROVIDERS = {
  TWILIO: "twilio",
  QUICK_SMS: "quick_sms",
};

export function normalizeSmsProviderId(value) {
  const raw = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  if (raw === "quick_sms" || raw === "quicksms" || raw === "quick") return SMS_PROVIDERS.QUICK_SMS;
  if (raw === "twilio") return SMS_PROVIDERS.TWILIO;
  return null;
}

export function resolveSmsProviderId(tenantConfig = null) {
  return (
    normalizeSmsProviderId(tenantConfig?.provider) ||
    normalizeSmsProviderId(process.env.COMM_SMS_PROVIDER) ||
    SMS_PROVIDERS.TWILIO
  );
}

export function pickFirst(...values) {
  for (const value of values) {
    if (value == null) continue;
    const text = String(value).trim();
    if (text) return text;
  }
  return null;
}

export function isTwilioConfigured({ accountSid, authToken, fromNumber }) {
  return Boolean(accountSid && authToken && fromNumber);
}

export function isQuickSmsConfigured({ authenticKey, senderId }) {
  return Boolean(authenticKey && senderId);
}

export function isSmsProviderConfigured(creds) {
  if (!creds) return false;
  if (creds.provider === SMS_PROVIDERS.QUICK_SMS) return isQuickSmsConfigured(creds);
  return isTwilioConfigured(creds);
}
