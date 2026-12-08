/**
 * Platform SMS for one-time registration links (school admin, staff, parent, corporate).
 * Best-effort: never throws. Caller still returns the copyable link.
 */
import { SmsProvider } from "./providers/sms.provider.js";
import { toSmsAddress } from "./providers/phone.js";
import { prisma } from "../../lib/prisma.js";
import logger from "../../utils/logger.js";
import { adminInviteSmsBody, registrationInviteLinkParts } from "./admin-invite-sms.js";
import { smsTemplateId } from "./sms-templates.js";

function publicSmsReason(error) {
  const text = String(error?.message || error || "SMS failed").replace(/\s+/g, " ").trim();
  if (/unique constraint failed/i.test(text)) return "Could not reserve an SMS. Try again.";
  if (text.length > 180) return "SMS failed. Try again.";
  return text || "SMS failed.";
}

export async function sendRegistrationLinkSms({
  phone,
  fullName,
  inviteLink,
  expiresInDays = 3,
  schoolName,
  tenantId,
}) {
  if (!phone) {
    return { status: "skipped", reason: "No phone number" };
  }
  const destination = toSmsAddress(phone);
  if (!destination) {
    return { status: "failed", reason: "Phone number is not valid for SMS." };
  }
  if (!inviteLink) {
    return { status: "skipped", reason: "No invite link" };
  }

  let school = schoolName || "";
  if (!school && tenantId) {
    try {
      const tenant = await prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { schoolName: true },
      });
      school = tenant?.schoolName || "";
    } catch {
      school = "";
    }
  }

  const schoolBit = school ? ` for ${school}` : "";
  const adminLink = registrationInviteLinkParts(inviteLink);
  let message = {
    title: "EduX registration",
    body: `You're invited to complete registration${schoolBit}. This one-time link expires in ${expiresInDays} days: ${inviteLink}`,
  };
  let templateId = null;
  if (adminLink) {
    try {
      message = {
        body: adminInviteSmsBody({
          schoolName: school,
          expiresInDays,
          token: adminLink.token,
        }),
      };
    } catch (err) {
      return { status: "failed", reason: publicSmsReason(err) };
    }
    templateId = smsTemplateId("adminInvite");
  }
  let reserved = false;
  try {
    if (tenantId) {
      const { reserveMessagingSlot } = await import("../billing/messaging-quota.js");
      const quota = await reserveMessagingSlot(tenantId, "sms");
      if (!quota.allowed) {
        return { status: "failed", reason: quota.reason };
      }
      reserved = quota.reserved === true;
    }
    const result = await new SmsProvider().send(
      { phone: destination, fullName },
      message,
      {
        usePlatformCredentials: true,
        inviteLink,
        expiresInDays,
        schoolName: school,
        recipientName: fullName,
        sourceModule: "registration",
        sourceEvent: "invite",
        templateId,
      },
    );
    if (reserved && result?.status !== "sent" && result?.status !== "delivered") {
      reserved = false;
      const { releaseMessagingSlot } = await import("../billing/messaging-quota.js");
      await releaseMessagingSlot(tenantId, "sms");
    }
    return result;
  } catch (err) {
    if (reserved) {
      try {
        const { releaseMessagingSlot } = await import("../billing/messaging-quota.js");
        await releaseMessagingSlot(tenantId, "sms");
      } catch {
        // ignore
      }
    }
    logger.error?.(`Registration SMS failed: ${err.message}`) ||
      console.error("Registration SMS failed", err);
    return { status: "failed", reason: publicSmsReason(err) };
  }
}

export default { sendRegistrationLinkSms };
