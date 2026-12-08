import { prisma } from "../../lib/prisma.js"

function periodNow(date = new Date()) {
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 }
}

function moneyInt(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return 0
  return Math.max(0, Math.floor(n))
}

export async function getMessagingLimit(tenantId, channel) {
  if (!tenantId || (channel !== "sms" && channel !== "whatsapp")) {
    return { limit: null, policy: "block" }
  }
  const profile = await prisma.tenantBillingProfile.findUnique({
    where: { tenantId },
    select: { smsMonthlyLimit: true, whatsappMonthlyLimit: true, overagePolicy: true },
  })
  if (!profile) return { limit: null, policy: "block" }
  const limit = channel === "sms" ? profile.smsMonthlyLimit : profile.whatsappMonthlyLimit
  return { limit: moneyInt(limit), policy: profile.overagePolicy || "block" }
}

export async function getMessagingUsage(tenantId, channel, date = new Date()) {
  if (!tenantId) return 0
  const { year, month } = periodNow(date)
  const row = await prisma.tenantMessagingUsage.findUnique({
    where: { tenant_messaging_usage_period: { tenantId, channel, year, month } },
    select: { sentCount: true },
  })
  return row?.sentCount || 0
}

/**
 * Reserve one billable SMS/WhatsApp send for this calendar month.
 * Unlimited when no profile exists (legacy tenants until billing is opened).
 */
export async function reserveMessagingSlot(tenantId, channel) {
  if (!tenantId || (channel !== "sms" && channel !== "whatsapp")) {
    return { allowed: true, reserved: false, remaining: null }
  }
  const { limit, policy } = await getMessagingLimit(tenantId, channel)
  if (limit == null) return { allowed: true, reserved: false, remaining: null }

  const { year, month } = periodNow()
  // Upsert races when many invites reserve a slot together: both try to insert
  // the month row and Postgres rejects the second unique key. Insert-ignore is atomic.
  await prisma.tenantMessagingUsage.createMany({
    data: [{ tenantId, channel, year, month, sentCount: 0 }],
    skipDuplicates: true,
  })

  if (policy === "allow") {
    const updated = await prisma.tenantMessagingUsage.update({
      where: { tenant_messaging_usage_period: { tenantId, channel, year, month } },
      data: { sentCount: { increment: 1 } },
      select: { sentCount: true },
    })
    return {
      allowed: true,
      reserved: true,
      remaining: Math.max(0, limit - updated.sentCount),
      overage: updated.sentCount > limit,
    }
  }

  const bumped = await prisma.tenantMessagingUsage.updateMany({
    where: {
      tenantId,
      channel,
      year,
      month,
      sentCount: { lt: limit },
    },
    data: { sentCount: { increment: 1 } },
  })
  if (bumped.count === 1) {
    return { allowed: true, reserved: true, remaining: null }
  }
  return {
    allowed: false,
    reserved: false,
    remaining: 0,
    reason: `Monthly ${channel === "sms" ? "SMS" : "WhatsApp"} limit of ${limit} has been reached. Contact EduX.`,
  }
}

export async function releaseMessagingSlot(tenantId, channel) {
  if (!tenantId || (channel !== "sms" && channel !== "whatsapp")) return
  const { year, month } = periodNow()
  await prisma.tenantMessagingUsage.updateMany({
    where: { tenantId, channel, year, month, sentCount: { gt: 0 } },
    data: { sentCount: { decrement: 1 } },
  })
}
