import { prisma } from "../../lib/prisma.js";
import { AudienceResolver } from "./audience-resolver.js";
import { InAppProvider } from "./providers/in-app.provider.js";
import { EmailProvider } from "./providers/email.provider.js";
import { SmsProvider } from "./providers/sms.provider.js";
import { PushProvider } from "./providers/push.provider.js";
import { WhatsappProvider } from "./providers/whatsapp.provider.js";

/** Modest concurrency for external channel APIs (WhatsApp rate limits). */
const DISPATCH_CONCURRENCY = Number(process.env.COMM_DISPATCH_CONCURRENCY || 5);

// Note: #resolveEnabledChannels is defined on CommunicationService below.

/**
 * Map automated communication source to an in-app deep link.
 */
function resolveDeepLink(communication) {
  if (!communication) return null;
  if (communication.actionButton?.link) return communication.actionButton.link;

  const module = communication.sourceModule;
  const event = communication.sourceEvent;
  const ref = communication.sourceReference || {};

  if (module === "leave") {
    if (event === "approval_required") return "/leave/requests";
    return "/parent-portal/leave";
  }
  if (module === "attendance") return "/parent-portal/attendance";
  if (module === "fee") return "/parent-portal/fees";
  if (module === "exam" || module === "result") return "/parent-portal/results";
  if (module === "holiday") return "/parent-portal";
  if (module === "communication" || module === "publication") {
    return ref.entityId
      ? `/communications/publications/${ref.entityId}`
      : "/parent-portal/communications";
  }
  if (module === "store") return "/parent-portal/store";
  if (module === "visitor") return "/visitors";
  if (module === "transport") return "/parent-portal";
  if (module === "library") return "/parent-portal";
  return null;
}

/**
 * CommunicationService — Central send pipeline for all communications.
 *
 * Single entry point: communicationService.send(payload, tenantId, actorId)
 * Handles: audience resolution → recipient row creation → channel dispatch → status tracking → audit.
 */
export class CommunicationService {
  constructor() {
    this.audienceResolver = new AudienceResolver();
    this.providers = {
      in_app: new InAppProvider(),
      email: new EmailProvider(),
      sms: new SmsProvider(),
      push: new PushProvider(),
      whatsapp: new WhatsappProvider(),
    };
  }

  /**
   * Send a communication through the full pipeline.
   *
   * @param {Object} params
   * @param {string} params.type          — CommunicationType
   * @param {string} params.senderType    — "user" | "system"
   * @param {string} [params.senderId]    — userId (null for system)
   * @param {string} params.title
   * @param {string} params.message
   * @param {number} [params.priority=0]
   * @param {Object} [params.actionButton] — { label, link }
   * @param {Date}   [params.scheduledAt]
   * @param {Date}   [params.expiresAt]
   * @param {Object} [params.audience]     — audience criteria
   * @param {Array}  [params.channels]     — ["in_app", "email", "sms", "push", "whatsapp"]
   * @param {string} [params.automationRuleId]
   * @param {string} [params.sourceModule]
   * @param {string} [params.sourceEvent]
   * @param {Object} [params.sourceReference]
   * @param {string} [params.whatsappTemplate] — registry key or Meta template name
   * @param {Object} [params.templateData]     — extra vars for WhatsApp template params
   * @param {string} tenantId
   * @param {string} [actorId]             — who initiated this send
   * @returns {Object} summary { communicationId, totalRecipients, delivered, failed, skipped }
   */
  async send(params, tenantId, actorId) {
    const {
      type,
      senderType = "user",
      senderId = null,
      title,
      message,
      priority = 0,
      actionButton = null,
      scheduledAt = null,
      expiresAt = null,
      audience = null,
      channels = ["in_app"],
      automationRuleId = null,
      sourceModule = null,
      sourceEvent = null,
      sourceReference = null,
      whatsappTemplate = null,
      templateData = null,
    } = params;

    if (!type || !title || !message) {
      throw new Error("type, title, and message are required");
    }

    // 1. Create the Communication record
    const communication = await prisma.communication.create({
      data: {
        tenantId,
        type,
        senderType,
        senderId,
        title,
        message,
        priority,
        actionButton,
        scheduledAt,
        expiresAt,
        status: scheduledAt ? "scheduled" : "sent",
        targetUserIds: audience?.targetUserIds || null,
        targetRoles: audience?.targetRoles || null,
        targetGroups: audience?.targetGroups || null,
        targetGrades: audience?.targetGrades || null,
        targetSections: audience?.targetSections || null,
        targetEmployeeTypes: audience?.targetEmployeeTypes || null,
        targetAudience: audience?.targetAudience || null,
        automationRuleId,
        sourceModule,
        sourceEvent,
        sourceReference,
        createdById: actorId || null,
      },
    });

    // 2. If scheduled, don't dispatch now
    if (scheduledAt) {
      return {
        communicationId: communication.id,
        status: "scheduled",
        scheduledAt,
        totalRecipients: 0,
      };
    }

    // 3. Resolve audience
    const resolvedUsers = await this.audienceResolver.resolve(audience, tenantId);

    // 4. Filter channels to enabled providers (tenant config + env)
    const enabledChannels = await this.#resolveEnabledChannels(channels, tenantId);

    // 5. Create recipient rows + dispatch (bounded concurrency for external APIs)
    let delivered = 0;
    let failed = 0;
    let skipped = 0;

    const jobs = [];
    for (const user of resolvedUsers) {
      for (const channel of enabledChannels) {
        jobs.push({ user, channel });
      }
    }

    const deepLink = resolveDeepLink(communication);

    const dispatchOne = async ({ user, channel }) => {
      let reserved = false;
      try {
        if (channel === "push") {
          const subCount = await prisma.pushSubscription.count({
            where: { tenantId, userId: user.userId },
          });
          if (!subCount) {
            skipped++;
            return;
          }
        }
        if (channel === "sms" || channel === "whatsapp") {
          const { reserveMessagingSlot } = await import("../billing/messaging-quota.js");
          const quota = await reserveMessagingSlot(tenantId, channel);
          if (!quota.allowed) {
            await prisma.communicationRecipient.create({
              data: {
                tenantId,
                communicationId: communication.id,
                userId: user.userId,
                channel,
                deliveryStatus: "failed",
                lastError: quota.reason || "Monthly messaging limit reached.",
              },
            });
            failed++;
            return;
          }
          reserved = quota.reserved === true;
        }

        const recipient = await prisma.communicationRecipient.create({
          data: {
            tenantId,
            communicationId: communication.id,
            userId: user.userId,
            channel,
            deliveryStatus: "pending",
          },
        });

        const provider = this.providers[channel];
        const result = await provider.send(
          {
            userId: user.userId,
            email: user.email,
            phone: user.phone,
            fullName: user.fullName,
          },
          { title, body: message, actionButton },
          {
            communicationId: communication.id,
            tenantId,
            url: actionButton?.link || deepLink || "/",
            type,
            communicationType: type,
            sourceModule,
            sourceEvent,
            sourceReference,
            whatsappTemplate,
            templateKey: whatsappTemplate,
            ...(templateData && typeof templateData === "object" ? templateData : {}),
            recipientName: user.fullName,
          }
        );

        await prisma.communicationRecipient.update({
          where: { id: recipient.id, tenantId },
          data: {
            deliveryStatus: this.#mapProviderStatus(result.status),
            providerMessageId: result.providerMessageId || null,
            lastError: result.reason || result.error || null,
            deliveredAt: result.status === "delivered" ? new Date() : null,
          },
        });

        if (result.status === "delivered" || result.status === "sent") {
          delivered++;
        } else if (result.status === "failed") {
          if (reserved) {
            reserved = false;
            const { releaseMessagingSlot } = await import("../billing/messaging-quota.js");
            await releaseMessagingSlot(tenantId, channel);
          }
          failed++;
        } else {
          if (reserved) {
            reserved = false;
            const { releaseMessagingSlot } = await import("../billing/messaging-quota.js");
            await releaseMessagingSlot(tenantId, channel);
          }
          skipped++;
        }
      } catch (err) {
        if (reserved) {
          try {
            const { releaseMessagingSlot } = await import("../billing/messaging-quota.js");
            await releaseMessagingSlot(tenantId, channel);
          } catch {
            // ignore
          }
        }
        failed++;
      }
    };

    await this.#mapPool(jobs, DISPATCH_CONCURRENCY, dispatchOne);

    // 6. Audit
    await prisma.auditLog.create({
      data: {
        tenantId,
        actorId: actorId || senderId,
        action: "communication.sent",
        targetType: "communication",
        targetId: communication.id,
        details: {
          type,
          title,
          audienceResolvedCount: resolvedUsers.length,
          channels: enabledChannels,
          delivered,
          failed,
          skipped,
        },
        level: failed > 0 ? "warn" : "info",
      },
    });

    return {
      communicationId: communication.id,
      totalRecipients: resolvedUsers.length * enabledChannels.length,
      delivered,
      failed,
      skipped,
    };
  }

  /**
   * Get communications sent by a user or by the system.
   */
  async getHistory({ tenantId, senderId, type, status, limit = 50, offset = 0 }) {
    const where = { tenantId };
    if (senderId) where.senderId = senderId;
    if (type) where.type = type;
    if (status) where.status = status;

    const [items, total] = await Promise.all([
      prisma.communication.findMany({
        where,
        include: {
          _count: { select: { recipients: true } },
        },
        orderBy: { createdAt: "desc" },
        take: limit,
        skip: offset,
      }),
      prisma.communication.count({ where }),
    ]);

    return { items, total, limit, offset };
  }

  /**
   * Get inbox (received communications) for a user.
   */
  async getInbox({ tenantId, userId, isRead, limit = 50, offset = 0 }) {
    if (!userId) {
      throw new Error("userId is required for inbox");
    }
    const where = {
      tenantId,
      userId,
      channel: "in_app",
    };
    if (isRead !== undefined) {
      where.viewedAt = isRead ? { not: null } : null;
    }

    const [items, total] = await Promise.all([
      prisma.communicationRecipient.findMany({
        where,
        include: {
          communication: {
            select: {
              id: true,
              type: true,
              senderType: true,
              senderId: true,
              title: true,
              message: true,
              priority: true,
              actionButton: true,
              sourceModule: true,
              sourceEvent: true,
              sourceReference: true,
              createdAt: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: limit,
        skip: offset,
      }),
      prisma.communicationRecipient.count({ where }),
    ]);

    // Enrich with deep-link for UI
    const enriched = items.map((item) => ({
      ...item,
      deepLink: resolveDeepLink(item.communication),
    }));

    return { items: enriched, total, limit, offset, unreadCount: isRead === false ? total : undefined };
  }

  /**
   * Mark all unread in-app notifications as viewed for a user.
   */
  async markAllRead({ tenantId, userId }) {
    if (!userId) throw new Error("userId is required");
    const result = await prisma.communicationRecipient.updateMany({
      where: {
        tenantId,
        userId,
        channel: "in_app",
        viewedAt: null,
      },
      data: {
        viewedAt: new Date(),
        deliveryStatus: "viewed",
      },
    });
    return { updated: result.count };
  }

  /**
   * Mark a communication as viewed / acknowledged by a recipient.
   */
  async acknowledge({ communicationId, userId, tenantId, action = "viewed" }) {
    const recipient = await prisma.communicationRecipient.findFirst({
      where: {
        tenantId,
        communicationId,
        userId,
        channel: "in_app",
      },
    });

    if (!recipient) {
      throw new Error("Recipient record not found");
    }

    const updateData = {};
    if (action === "viewed" && !recipient.viewedAt) {
      updateData.viewedAt = new Date();
      updateData.deliveryStatus = "viewed";
    }
    if (action === "acknowledged") {
      updateData.acknowledgedAt = new Date();
      updateData.deliveryStatus = "acknowledged";
    }

    return prisma.communicationRecipient.update({
      where: { id: recipient.id, tenantId },
      data: updateData,
    });
  }

  /**
   * Get delivery report for a communication.
   */
  async getDeliveryReport({ communicationId, tenantId }) {
    const communication = await prisma.communication.findFirst({
      where: { id: communicationId, tenantId },
      select: { id: true, title: true, type: true, status: true },
    });

    if (!communication) throw new Error("Communication not found");

    const recipients = await prisma.communicationRecipient.findMany({
      where: { tenantId, communicationId },
      include: {
        user: { select: { id: true, fullName: true, email: true, phone: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const summary = {
      total: recipients.length,
      pending: recipients.filter((r) => r.deliveryStatus === "pending").length,
      sent: recipients.filter((r) => r.deliveryStatus === "sent").length,
      delivered: recipients.filter((r) => r.deliveryStatus === "delivered").length,
      failed: recipients.filter((r) => r.deliveryStatus === "failed").length,
      viewed: recipients.filter((r) => r.deliveryStatus === "viewed").length,
      acknowledged: recipients.filter((r) => r.deliveryStatus === "acknowledged").length,
    };

    return { communication, summary, recipients };
  }

  /**
   * Resolve which of the requested channels are actually available for this tenant.
   * Always keeps in_app. WhatsApp/SMS/email honor tenant ChannelConfiguration + env.
   */
  async #resolveEnabledChannels(requested = ["in_app"], tenantId) {
    const list = Array.isArray(requested) && requested.length ? requested : ["in_app"];
    const out = [];

    for (const ch of list) {
      if (ch === "in_app") {
        out.push("in_app");
        continue;
      }
      if (ch === "whatsapp") {
        try {
          const { resolveWhatsAppCredentials } = await import(
            "./providers/whatsapp.provider.js"
          );
          const creds = await resolveWhatsAppCredentials(tenantId);
          if (creds.channelEnabled && creds.tenantEnabled !== false) {
            out.push("whatsapp");
          }
        } catch {
          if (this.providers.whatsapp?.isEnabled()) out.push("whatsapp");
        }
        continue;
      }
      if (ch === "sms") {
        try {
          const { resolveSmsCredentials } = await import("./providers/sms.provider.js");
          const creds = await resolveSmsCredentials(tenantId);
          if (creds.channelEnabled && creds.tenantEnabled !== false) {
            out.push("sms");
          }
        } catch {
          if (this.providers.sms?.isEnabled()) out.push("sms");
        }
        continue;
      }
      if (ch === "email") {
        try {
          const { resolveEmailCredentials } = await import(
            "./providers/email.provider.js"
          );
          const creds = await resolveEmailCredentials(tenantId);
          if (creds.channelEnabled && creds.tenantEnabled !== false) {
            out.push("email");
          }
        } catch {
          if (this.providers.email?.isEnabled()) out.push("email");
        }
        continue;
      }
      if (this.providers[ch]?.isEnabled()) {
        out.push(ch);
      }
    }

    // Installed desktop/PWA clients get an OS notification for the same in-app events
    if (out.includes("in_app") && this.providers.push?.isEnabled()) {
      out.push("push");
    }

    // Never send nothing — fall back to in-app
    if (!out.length) out.push("in_app");
    return [...new Set(out)];
  }

  #mapProviderStatus(providerStatus) {
    switch (providerStatus) {
      case "delivered":
        return "delivered";
      case "sent":
        return "sent";
      case "failed":
        return "failed";
      case "skipped":
        return "pending"; // skipped channels stay as pending
      default:
        return "pending";
    }
  }

  /**
   * Run async work over items with a concurrency limit.
   * @template T
   * @param {T[]} items
   * @param {number} concurrency
   * @param {(item: T) => Promise<void>} worker
   */
  async #mapPool(items, concurrency, worker) {
    if (!items.length) return;
    const limit = Math.max(1, concurrency || 1);
    let index = 0;

    const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (index < items.length) {
        const current = items[index++];
        await worker(current);
      }
    });

    await Promise.all(runners);
  }
}

// Singleton instance
export const communicationService = new CommunicationService();