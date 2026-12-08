import { ChannelProvider } from "./provider.interface.js";
import { prisma } from "../../../lib/prisma.js";
import logger from "../../../utils/logger.js";
import {
  SMS_PROVIDERS,
  isSmsProviderConfigured,
  pickFirst,
  resolveSmsProviderId,
} from "./sms-config.js";
import { getQuickSmsDeliveryStatus, sendQuickSms } from "./quick-sms.client.js";
import { toSmsAddress } from "./phone.js";
import { smsOutboundBody } from "../sms-footer.js";

/**
 * Resolve SMS credentials: tenant ChannelConfiguration → env fallback.
 * Provider is COMM_SMS_PROVIDER (twilio | quick_sms), overridable per tenant config.provider.
 */
export async function resolveSmsCredentials(tenantId) {
  let tenantConfig = null;
  let tenantEnabled = null;

  if (tenantId) {
    try {
      const row = await prisma.channelConfiguration.findFirst({
        where: { tenantId, channel: "sms" },
      });
      if (row) {
        tenantEnabled = row.isEnabled;
        tenantConfig = row.config && typeof row.config === "object" ? row.config : {};
      }
    } catch (err) {
      logger.warn?.(`SMS channel config lookup failed: ${err.message}`);
    }
  }

  const envEnabled = process.env.COMM_SMS_ENABLED === "true";
  const provider = resolveSmsProviderId(tenantConfig);

  const accountSid = pickFirst(
    tenantConfig?.accountSid,
    tenantConfig?.account_sid,
    process.env.COMM_SMS_ACCOUNT_SID,
    process.env.TWILIO_ACCOUNT_SID,
  );
  const authToken = pickFirst(
    tenantConfig?.authToken,
    tenantConfig?.auth_token,
    tenantConfig?.apiKey,
    process.env.COMM_SMS_AUTH_TOKEN,
    process.env.COMM_SMS_API_KEY,
    process.env.TWILIO_AUTH_TOKEN,
  );
  const fromNumber = pickFirst(
    tenantConfig?.fromNumber,
    tenantConfig?.from_number,
    process.env.COMM_SMS_FROM_NUMBER,
    process.env.TWILIO_PHONE_NUMBER,
  );

  const authenticKey = pickFirst(
    tenantConfig?.authenticKey,
    tenantConfig?.authentic_key,
    tenantConfig?.authKey,
    process.env.COMM_SMS_AUTH_KEY,
    process.env.QUICK_SMS_AUTH_KEY,
  );
  const senderId = pickFirst(
    tenantConfig?.senderId,
    tenantConfig?.sender_id,
    tenantConfig?.senderid,
    process.env.COMM_SMS_SENDER_ID,
    process.env.QUICK_SMS_SENDER_ID,
  );
  const route = pickFirst(tenantConfig?.route, process.env.COMM_SMS_ROUTE, process.env.QUICK_SMS_ROUTE) || "1";
  const templateId = pickFirst(
    tenantConfig?.templateId,
    tenantConfig?.template_id,
    tenantConfig?.templateid,
  );
  const baseUrl = pickFirst(
    tenantConfig?.baseUrl,
    tenantConfig?.base_url,
    process.env.COMM_SMS_BASE_URL,
    process.env.QUICK_SMS_BASE_URL,
  );
  const useNontid =
    tenantConfig?.useNontid === true ||
    tenantConfig?.use_nontid === true ||
    process.env.COMM_SMS_NONTID === "true";

  const creds = {
    provider,
    channelEnabled: envEnabled || tenantEnabled === true || process.env.COMM_SMS_DRY_RUN === "true",
    envEnabled,
    tenantEnabled,
    accountSid,
    authToken,
    fromNumber,
    authenticKey,
    senderId,
    route,
    templateId,
    baseUrl,
    useNontid,
    tenantConfig,
  };

  creds.configured = isSmsProviderConfigured(creds);
  creds.dryRun = process.env.COMM_SMS_DRY_RUN === "true" || !creds.configured;
  return creds;
}

async function sendViaTwilio(creds, phone, body) {
  const auth = Buffer.from(`${creds.accountSid}:${creds.authToken}`).toString("base64");
  const params = new URLSearchParams({
    To: phone,
    From: creds.fromNumber,
    Body: body,
  });
  const res = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${creds.accountSid}/Messages.json`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    },
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = data.message || `Twilio HTTP ${res.status}`;
    return {
      status: "failed",
      reason: /invalid 'to' phone number/i.test(message)
        ? "Phone number is not valid for SMS."
        : message,
    };
  }
  return { status: "sent", providerMessageId: data.sid || null };
}

async function sendViaQuickSms(creds, phone, body, templateId) {
  const result = await sendQuickSms({
    authenticKey: creds.authenticKey,
    senderId: creds.senderId,
    route: creds.route,
    phone,
    message: body,
    templateId: templateId || creds.templateId,
    baseUrl: creds.baseUrl,
    useNontid: creds.useNontid,
  });
  if (!result.ok) {
    return { status: "failed", reason: result.reason || "Quick SMS send failed" };
  }
  return { status: "sent", providerMessageId: result.messageId || null };
}

/**
 * SmsProvider — Twilio or Quick SMS, selected by COMM_SMS_PROVIDER.
 * Dry-run / missing creds → simulated send for local/dev.
 */
export class SmsProvider extends ChannelProvider {
  isEnabled() {
    return (
      process.env.COMM_SMS_ENABLED === "true" ||
      process.env.COMM_SMS_DRY_RUN === "true"
    );
  }

  async isEnabledForTenant(tenantId) {
    const creds = await resolveSmsCredentials(tenantId);
    return creds.channelEnabled && creds.tenantEnabled !== false;
  }

  async send(recipient, message, metadata = {}) {
    const platform = Boolean(metadata.usePlatformCredentials);
    const tenantId = platform ? null : metadata.tenantId || null;
    const creds = await resolveSmsCredentials(tenantId);

    if (platform) {
      if (!creds.configured) {
        if (process.env.COMM_SMS_DRY_RUN === "true") {
          creds.dryRun = true;
        } else {
          return {
            status: "skipped",
            reason:
              creds.provider === SMS_PROVIDERS.QUICK_SMS
                ? "SMS is not configured on the platform (COMM_SMS_AUTH_KEY and COMM_SMS_SENDER_ID)."
                : "SMS is not configured on the platform (COMM_SMS_* or TWILIO_*).",
          };
        }
      }
    } else {
      if (!creds.channelEnabled) {
        return { status: "skipped", reason: "SMS channel disabled" };
      }
      if (creds.tenantEnabled === false && process.env.COMM_SMS_ENABLED !== "true") {
        return { status: "skipped", reason: "SMS disabled for this tenant" };
      }
    }
    if (!recipient.phone) {
      return { status: "failed", reason: "Recipient has no phone number" };
    }
    const to = toSmsAddress(recipient.phone);
    if (!to) {
      return { status: "failed", reason: "Phone number is not valid for SMS." };
    }

    const body = smsOutboundBody(message, {
      limit: creds.provider === SMS_PROVIDERS.QUICK_SMS ? null : 1500,
    });

    if (creds.dryRun) {
      logger.info?.(
        `[SMS dry-run] provider=${creds.provider} to=${to} title=${message.title}`,
      );
      return {
        status: "sent",
        providerMessageId: `dev-sms-${metadata.communicationId || "x"}-${Date.now()}`,
        dryRun: true,
      };
    }

    try {
      if (creds.provider === SMS_PROVIDERS.QUICK_SMS) {
        return await sendViaQuickSms(creds, to, body, metadata.templateId);
      }
      return await sendViaTwilio(creds, to, body);
    } catch (err) {
      return { status: "failed", reason: err.message };
    }
  }

  async getDeliveryStatus(providerMessageId, metadata = {}) {
    const creds = await resolveSmsCredentials(metadata.tenantId || null);
    if (creds.provider !== SMS_PROVIDERS.QUICK_SMS || creds.dryRun) {
      return { status: "unknown" };
    }
    try {
      return await getQuickSmsDeliveryStatus({
        authenticKey: creds.authenticKey,
        messageId: providerMessageId,
        baseUrl: creds.baseUrl,
      });
    } catch {
      return { status: "unknown" };
    }
  }
}
