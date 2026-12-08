import { ChannelProvider } from "./provider.interface.js";
import { prisma } from "../../../lib/prisma.js";
import logger from "../../../utils/logger.js";

/**
 * Resolve email credentials: tenant ChannelConfiguration → env fallback.
 */
export async function resolveEmailCredentials(tenantId) {
  let tenantConfig = null;
  let tenantEnabled = null;

  if (tenantId) {
    try {
      const row = await prisma.channelConfiguration.findFirst({
        where: { tenantId, channel: "email" },
      });
      if (row) {
        tenantEnabled = row.isEnabled;
        tenantConfig = row.config && typeof row.config === "object" ? row.config : {};
      }
    } catch (err) {
      logger.warn?.(`Email channel config lookup failed: ${err.message}`);
    }
  }

  const envEnabled = process.env.COMM_EMAIL_ENABLED === "true";
  const dryRun =
    process.env.COMM_EMAIL_DRY_RUN === "true" ||
    (envEnabled && !process.env.COMM_EMAIL_API_KEY && !tenantConfig?.apiKey);

  const apiKey =
    tenantConfig?.apiKey ||
    tenantConfig?.api_key ||
    process.env.COMM_EMAIL_API_KEY ||
    process.env.SENDGRID_API_KEY ||
    null;
  const fromAddress =
    tenantConfig?.fromAddress ||
    tenantConfig?.from_address ||
    process.env.COMM_EMAIL_FROM ||
    process.env.COMM_EMAIL_FROM_ADDRESS ||
    null;

  const channelEnabled =
    envEnabled || tenantEnabled === true || process.env.COMM_EMAIL_DRY_RUN === "true";

  return {
    channelEnabled,
    envEnabled,
    tenantEnabled,
    dryRun: dryRun || !apiKey || !fromAddress,
    apiKey,
    fromAddress,
    tenantConfig,
  };
}

/**
 * EmailProvider — SendGrid-ready with tenant config + env fallback.
 */
export class EmailProvider extends ChannelProvider {
  isEnabled() {
    return (
      process.env.COMM_EMAIL_ENABLED === "true" ||
      process.env.COMM_EMAIL_DRY_RUN === "true"
    );
  }

  async isEnabledForTenant(tenantId) {
    const creds = await resolveEmailCredentials(tenantId);
    return creds.channelEnabled && creds.tenantEnabled !== false;
  }

  async send(recipient, message, metadata = {}) {
    const tenantId = metadata.tenantId || null;
    const creds = await resolveEmailCredentials(tenantId);

    if (!creds.channelEnabled) {
      return { status: "skipped", reason: "Email channel disabled" };
    }
    if (creds.tenantEnabled === false && process.env.COMM_EMAIL_ENABLED !== "true") {
      return { status: "skipped", reason: "Email disabled for this tenant" };
    }
    if (!recipient.email) {
      return { status: "failed", reason: "Recipient has no email address" };
    }

    const subject = message.title || "Notification";
    const html = `<p>${(message.body || message.message || "").replace(/\n/g, "<br/>")}</p>`;

    if (creds.dryRun) {
      logger.info?.(
        `[Email dry-run] to=${recipient.email} subject=${subject}`
      );
      return {
        status: "sent",
        providerMessageId: `dev-email-${metadata.communicationId || "x"}-${Date.now()}`,
        dryRun: true,
      };
    }

    try {
      const res = await fetch("https://api.sendgrid.com/v3/mail/send", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${creds.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          personalizations: [{ to: [{ email: recipient.email }] }],
          from: { email: creds.fromAddress },
          subject,
          content: [{ type: "text/html", value: html }],
        }),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        return {
          status: "failed",
          reason: text || `SendGrid HTTP ${res.status}`,
        };
      }
      return {
        status: "sent",
        providerMessageId: res.headers.get("x-message-id") || null,
      };
    } catch (err) {
      return { status: "failed", reason: err.message };
    }
  }

  async getDeliveryStatus(_providerMessageId) {
    return { status: "unknown" };
  }
}
