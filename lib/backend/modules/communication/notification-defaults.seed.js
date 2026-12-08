/**
 * Ensure default templates + automation rules exist for a tenant (Phase 1 + 2).
 * Idempotent: does not overwrite admin-customized content.
 */
import { prisma } from "../../lib/prisma.js";
import {
  DEFAULT_AUTOMATION_EVENTS,
  PARENT_CRITICAL_EVENTS,
} from "./event-catalog.js";

/** tenantId → seed version last applied (bump when catalog grows) */
const SEED_VERSION = 9;
const seededTenants = new Map();

async function tenantEnabledChannels(tenantId) {
  const rows = await prisma.channelConfiguration.findMany({
    where: { tenantId, isEnabled: true },
    select: { channel: true },
  });
  const set = new Set(rows.map((r) => r.channel));
  // Env-based channels still count for productization
  if (process.env.COMM_WHATSAPP_ENABLED === "true" || process.env.COMM_WHATSAPP_DRY_RUN === "true") {
    set.add("whatsapp");
  }
  if (process.env.COMM_SMS_ENABLED === "true" || process.env.COMM_SMS_DRY_RUN === "true") {
    set.add("sms");
  }
  if (process.env.COMM_EMAIL_ENABLED === "true") {
    set.add("email");
  }
  set.add("in_app");
  return set;
}

/**
 * @param {string} tenantId
 * @param {{ force?: boolean }} [opts]
 */
export async function ensureNotificationDefaults(tenantId, opts = {}) {
  if (!tenantId) return { skipped: true };
  if (!opts.force && seededTenants.get(tenantId) === SEED_VERSION) {
    return { cached: true };
  }

  let createdTemplates = 0;
  let createdRules = 0;
  let updatedRules = 0;

  const enabledChannels = await tenantEnabledChannels(tenantId);

  for (const def of DEFAULT_AUTOMATION_EVENTS) {
    let template = await prisma.notificationTemplate.findFirst({
      where: { tenantId, name: def.templateName },
    });

    if (!template) {
      template = await prisma.notificationTemplate.create({
        data: {
          tenantId,
          name: def.templateName,
          description: `System default for ${def.module}.${def.event}`,
          type: def.type,
          subject: def.subject,
          body: def.body,
          defaultChannel: def.channels[0] || "in_app",
          defaultPriority: def.defaultPriority ?? 0,
          isSystem: true,
          isActive: true,
        },
      });
      createdTemplates++;
    }

    const key = `${def.module}.${def.event}`;
    let channels = [...(def.channels || ["in_app"])];
    // Parent-critical: auto-include enabled external channels
    if (PARENT_CRITICAL_EVENTS.has(key)) {
      for (const ch of ["whatsapp", "sms", "email"]) {
        if (enabledChannels.has(ch) && !channels.includes(ch)) channels.push(ch);
      }
    }

    const existingRule = await prisma.automationRule.findFirst({
      where: {
        tenantId,
        sourceModule: def.module,
        event: def.event,
      },
    });

    if (!existingRule) {
      await prisma.automationRule.create({
        data: {
          tenantId,
          name: `${def.module}.${def.event}`,
          description: `Default automation: ${def.templateName}`,
          sourceModule: def.module,
          event: def.event,
          templateId: template.id,
          channels,
          isEnabled: true,
          cooldownMinutes: def.cooldownMinutes ?? null,
        },
      });
      createdRules++;
    } else if (
      PARENT_CRITICAL_EVENTS.has(key) &&
      existingRule.name === `${def.module}.${def.event}`
    ) {
      // Merge newly enabled external channels into system-named defaults only
      // (never remove channels an admin already set)
      const merged = [...new Set([...(existingRule.channels || []), ...channels])];
      const same =
        merged.length === (existingRule.channels || []).length &&
        merged.every((c) => (existingRule.channels || []).includes(c));
      if (!same) {
        await prisma.automationRule.update({
          where: { id: existingRule.id },
          data: { channels: merged },
        });
        updatedRules++;
      }
    }
  }

  seededTenants.set(tenantId, SEED_VERSION);
  return { createdTemplates, createdRules, updatedRules };
}

/** @deprecated use ensureNotificationDefaults */
export async function ensurePhase1NotificationDefaults(tenantId, opts = {}) {
  return ensureNotificationDefaults(tenantId, opts);
}

export default { ensureNotificationDefaults, ensurePhase1NotificationDefaults };
