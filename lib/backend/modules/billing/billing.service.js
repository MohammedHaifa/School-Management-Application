import { prisma } from "../../lib/prisma.js"
import { defaultsForPlan } from "./plan-defaults.js"
import { getMessagingUsage } from "./messaging-quota.js"

function money(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return 0
  return Math.round(n * 100) / 100
}

function startOfDay(value) {
  const d = value instanceof Date ? new Date(value) : new Date(value)
  d.setUTCHours(0, 0, 0, 0)
  return d
}

function addMonths(date, months) {
  const d = new Date(date)
  const day = d.getUTCDate()
  d.setUTCDate(1)
  d.setUTCMonth(d.getUTCMonth() + months)
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()
  d.setUTCDate(Math.min(day, last))
  return d
}

function defaultPeriod() {
  const start = startOfDay(new Date())
  const end = addMonths(start, 12)
  end.setUTCDate(end.getUTCDate() - 1)
  return { periodStart: start, periodEnd: end }
}

function installmentCount(plan) {
  if (plan === "upfront") return 1
  if (plan === "quarterly") return 4
  if (plan === "monthly") return 12
  return 2
}

function buildInstallments(periodStart, periodEnd, annualAmount, plan) {
  const count = installmentCount(plan)
  const start = startOfDay(periodStart)
  const end = startOfDay(periodEnd)
  const total = money(annualAmount)
  const share = money(Math.floor((total / count) * 100) / 100)
  const rows = []
  for (let i = 0; i < count; i += 1) {
    const due = i === 0 ? start : addMonths(start, Math.round((12 / count) * i))
    const clamped = due > end ? end : due
    const amount = i === count - 1 ? money(total - share * (count - 1)) : share
    rows.push({ sequence: i + 1, dueDate: clamped, amount })
  }
  return rows
}

function installmentView(row, today = startOfDay(new Date())) {
  const paid = money((row.payments || []).reduce((sum, p) => sum + money(p.amount), 0))
  const amount = money(row.amount)
  let status = row.status
  if (paid >= amount && amount > 0) status = "paid"
  else if (paid >= amount && amount === 0) status = "paid"
  else if (startOfDay(row.dueDate) < today) status = "overdue"
  else status = "pending"
  return {
    id: row.id,
    sequence: row.sequence,
    dueDate: row.dueDate,
    amount,
    paid,
    remaining: money(Math.max(0, amount - paid)),
    status,
    payments: (row.payments || []).map((p) => ({
      id: p.id,
      amount: money(p.amount),
      paidAt: p.paidAt,
      method: p.method,
      reference: p.reference,
      notes: p.notes,
    })),
  }
}

function subscriptionStatus(installments) {
  if (!installments.length) return "pending"
  if (installments.every((row) => row.status === "paid")) return "paid"
  if (installments.some((row) => row.status === "overdue")) return "overdue"
  if (installments.some((row) => row.paid > 0)) return "partial"
  return "pending"
}

async function refreshInstallmentStatuses(tenantId) {
  const today = startOfDay(new Date())
  const rows = await prisma.tenantBillingInstallment.findMany({
    where: { tenantId },
    include: { payments: true },
  })
  await Promise.all(
    rows.map((row) => {
      const view = installmentView(row, today)
      if (view.status !== row.status) {
        return prisma.tenantBillingInstallment.update({
          where: { id: row.id },
          data: { status: view.status },
        })
      }
      return null
    }),
  )
}

function mapProfile(profile, extras = {}) {
  if (!profile) return null
  return {
    id: profile.id,
    tenantId: profile.tenantId,
    annualAmount: money(profile.annualAmount),
    periodStart: profile.periodStart,
    periodEnd: profile.periodEnd,
    installmentPlan: profile.installmentPlan,
    smsMonthlyLimit: profile.smsMonthlyLimit,
    whatsappMonthlyLimit: profile.whatsappMonthlyLimit,
    overagePolicy: profile.overagePolicy,
    smsOverageRate: money(profile.smsOverageRate),
    whatsappOverageRate: money(profile.whatsappOverageRate),
    ...extras,
  }
}

export async function ensureBillingProfile(tenantId, actorId = null) {
  const existing = await prisma.tenantBillingProfile.findUnique({
    where: { tenantId },
    include: { installments: { include: { payments: true }, orderBy: { sequence: "asc" } } },
  })
  if (existing) return existing

  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { id: true, subscriptionPlan: true },
  })
  if (!tenant) throw new Error("Tenant not found.")

  const defaults = defaultsForPlan(tenant.subscriptionPlan)
  const period = defaultPeriod()
  const created = await prisma.tenantBillingProfile.create({
    data: {
      tenantId,
      annualAmount: defaults.annualAmount,
      periodStart: period.periodStart,
      periodEnd: period.periodEnd,
      installmentPlan: defaults.installmentPlan,
      smsMonthlyLimit: defaults.smsMonthlyLimit,
      whatsappMonthlyLimit: defaults.whatsappMonthlyLimit,
      createdById: actorId,
      updatedById: actorId,
      installments: {
        create: buildInstallments(
          period.periodStart,
          period.periodEnd,
          defaults.annualAmount,
          defaults.installmentPlan,
        ).map((row) => ({ ...row, tenantId })),
      },
    },
    include: { installments: { include: { payments: true }, orderBy: { sequence: "asc" } } },
  })
  return created
}

export async function listBilling(filters = {}) {
  const tenants = await prisma.tenant.findMany({
    orderBy: { schoolName: "asc" },
    select: {
      id: true,
      schoolName: true,
      logo: true,
      subscriptionPlan: true,
      contactAddress: true,
      billingProfile: {
        include: { installments: { include: { payments: true }, orderBy: { sequence: "asc" } } },
      },
    },
  })

  const rows = []
  let contracted = 0
  let collected = 0
  let overdueCount = 0
  let smsSent = 0
  let smsIncluded = 0
  let waSent = 0
  let waIncluded = 0

  for (const tenant of tenants) {
    const profile = tenant.billingProfile || (await ensureBillingProfile(tenant.id))
    const installments = (profile.installments || []).map((row) => installmentView(row))
    const paid = money(installments.reduce((sum, row) => sum + row.paid, 0))
    const due = money(Math.max(0, money(profile.annualAmount) - paid))
    const status = subscriptionStatus(installments)
    const smsUsed = await getMessagingUsage(tenant.id, "sms")
    const waUsed = await getMessagingUsage(tenant.id, "whatsapp")

    contracted += money(profile.annualAmount)
    collected += paid
    if (status === "overdue") overdueCount += 1
    smsSent += smsUsed
    smsIncluded += profile.smsMonthlyLimit
    waSent += waUsed
    waIncluded += profile.whatsappMonthlyLimit

    const city = tenant.contactAddress?.city || ""
    rows.push({
      tenantId: tenant.id,
      schoolName: tenant.schoolName,
      logo: tenant.logo,
      city,
      plan: tenant.subscriptionPlan,
      annualAmount: money(profile.annualAmount),
      periodStart: profile.periodStart,
      periodEnd: profile.periodEnd,
      paid,
      due,
      subscriptionStatus: status,
      smsUsed,
      smsLimit: profile.smsMonthlyLimit,
      whatsappUsed: waUsed,
      whatsappLimit: profile.whatsappMonthlyLimit,
    })
  }

  const query = String(filters.search || "").trim().toLowerCase()
  const filtered = query
    ? rows.filter((row) => `${row.schoolName} ${row.city} ${row.plan}`.toLowerCase().includes(query))
    : rows

  return {
    kpis: {
      schoolCount: rows.length,
      contracted: money(contracted),
      collected: money(collected),
      outstanding: money(Math.max(0, contracted - collected)),
      overdueCount,
      smsSent,
      smsIncluded,
      whatsappSent: waSent,
      whatsappIncluded: waIncluded,
    },
    rows: filtered,
  }
}

export async function getTenantBilling(tenantId) {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { id: true, schoolName: true, logo: true, subscriptionPlan: true, contactAddress: true },
  })
  if (!tenant) throw new Error("Tenant not found.")

  await refreshInstallmentStatuses(tenantId)
  const profile = await ensureBillingProfile(tenantId)
  const fresh = await prisma.tenantBillingProfile.findUnique({
    where: { id: profile.id },
    include: { installments: { include: { payments: true }, orderBy: { sequence: "asc" } } },
  })
  const installments = (fresh.installments || []).map((row) => installmentView(row))
  const paid = money(installments.reduce((sum, row) => sum + row.paid, 0))
  const smsUsed = await getMessagingUsage(tenantId, "sms")
  const waUsed = await getMessagingUsage(tenantId, "whatsapp")
  const payments = installments.flatMap((row) =>
    row.payments.map((payment) => ({
      ...payment,
      installmentId: row.id,
      installmentSequence: row.sequence,
    })),
  )
  payments.sort((a, b) => new Date(b.paidAt).getTime() - new Date(a.paidAt).getTime())
  const scheduleLocked = installments.some((row) => row.paid > 0)

  return {
    tenant: {
      id: tenant.id,
      schoolName: tenant.schoolName,
      logo: tenant.logo,
      plan: tenant.subscriptionPlan,
      city: tenant.contactAddress?.city || "",
    },
    profile: mapProfile(fresh, {
      paid,
      due: money(Math.max(0, money(fresh.annualAmount) - paid)),
      subscriptionStatus: subscriptionStatus(installments),
      scheduleLocked,
    }),
    installments,
    payments,
    messaging: {
      smsUsed,
      smsLimit: fresh.smsMonthlyLimit,
      smsRemaining: Math.max(0, fresh.smsMonthlyLimit - smsUsed),
      whatsappUsed: waUsed,
      whatsappLimit: fresh.whatsappMonthlyLimit,
      whatsappRemaining: Math.max(0, fresh.whatsappMonthlyLimit - waUsed),
      overagePolicy: fresh.overagePolicy,
    },
  }
}

export async function updateTenantBilling(tenantId, data, actorId = null) {
  const current = await ensureBillingProfile(tenantId, actorId)
  const next = {
    annualAmount: data.annualAmount !== undefined ? money(data.annualAmount) : money(current.annualAmount),
    periodStart: data.periodStart ? startOfDay(data.periodStart) : current.periodStart,
    periodEnd: data.periodEnd ? startOfDay(data.periodEnd) : current.periodEnd,
    installmentPlan: data.installmentPlan || current.installmentPlan,
    smsMonthlyLimit: data.smsMonthlyLimit !== undefined ? Math.max(0, Number(data.smsMonthlyLimit) || 0) : current.smsMonthlyLimit,
    whatsappMonthlyLimit:
      data.whatsappMonthlyLimit !== undefined ? Math.max(0, Number(data.whatsappMonthlyLimit) || 0) : current.whatsappMonthlyLimit,
    overagePolicy: data.overagePolicy || current.overagePolicy,
    smsOverageRate: data.smsOverageRate !== undefined ? money(data.smsOverageRate) : money(current.smsOverageRate),
    whatsappOverageRate:
      data.whatsappOverageRate !== undefined ? money(data.whatsappOverageRate) : money(current.whatsappOverageRate),
    updatedById: actorId,
  }

  if (next.periodEnd < next.periodStart) {
    throw new Error("Subscription end date must be after the start date.")
  }

  const scheduleChanged =
    next.annualAmount !== money(current.annualAmount) ||
    next.installmentPlan !== current.installmentPlan ||
    startOfDay(next.periodStart).getTime() !== startOfDay(current.periodStart).getTime() ||
    startOfDay(next.periodEnd).getTime() !== startOfDay(current.periodEnd).getTime()

  const paidInstallments = await prisma.tenantBillingInstallment.findMany({
    where: { profileId: current.id, payments: { some: {} } },
    select: { id: true },
  })

  await prisma.$transaction(async (tx) => {
    await tx.tenantBillingProfile.update({
      where: { id: current.id },
      data: next,
    })
    if (scheduleChanged && paidInstallments.length === 0) {
      await tx.tenantBillingInstallment.deleteMany({ where: { profileId: current.id } })
      await tx.tenantBillingInstallment.createMany({
        data: buildInstallments(next.periodStart, next.periodEnd, next.annualAmount, next.installmentPlan).map(
          (row) => ({ ...row, tenantId, profileId: current.id }),
        ),
      })
    }
  })

  if (data.plan && ["free", "starter", "growth", "enterprise"].includes(data.plan)) {
    await prisma.tenant.update({ where: { id: tenantId }, data: { subscriptionPlan: data.plan } })
  }

  return getTenantBilling(tenantId)
}

export async function recordPayment(tenantId, data, actorId = null) {
  await ensureBillingProfile(tenantId, actorId)
  const amount = money(data.amount)
  if (amount <= 0) throw new Error("Payment amount must be greater than zero.")

  let installment = null
  if (data.installmentId) {
    installment = await prisma.tenantBillingInstallment.findFirst({
      where: { id: data.installmentId, tenantId },
      include: { payments: true },
    })
    if (!installment) throw new Error("Installment not found.")
  } else {
    const open = await prisma.tenantBillingInstallment.findMany({
      where: { tenantId, status: { in: ["pending", "overdue"] } },
      include: { payments: true },
      orderBy: { sequence: "asc" },
    })
    installment = open[0] || null
  }

  const payment = await prisma.tenantBillingPayment.create({
    data: {
      tenantId,
      installmentId: installment?.id || null,
      amount,
      paidAt: data.paidAt ? new Date(data.paidAt) : new Date(),
      method: data.method || "upi",
      reference: data.reference || null,
      notes: data.notes || null,
      createdById: actorId,
    },
  })

  if (installment) {
    const view = installmentView({
      ...installment,
      payments: [...(installment.payments || []), payment],
    })
    await prisma.tenantBillingInstallment.update({
      where: { id: installment.id },
      data: { status: view.status },
    })
  }

  return getTenantBilling(tenantId)
}

/** Read-only plan + messaging usage for the signed-in school. */
export async function getOwnPlanUsage(tenantId) {
  if (!tenantId) throw new Error("School context is required.")
  const data = await getTenantBilling(tenantId)
  const now = new Date()
  return {
    tenant: {
      schoolName: data.tenant.schoolName,
      plan: data.tenant.plan,
    },
    subscription: {
      periodStart: data.profile.periodStart,
      periodEnd: data.profile.periodEnd,
      annualAmount: data.profile.annualAmount,
      paid: data.profile.paid,
      due: data.profile.due,
      status: data.profile.subscriptionStatus,
      installmentPlan: data.profile.installmentPlan,
    },
    installments: data.installments.map((row) => ({
      sequence: row.sequence,
      dueDate: row.dueDate,
      amount: row.amount,
      paid: row.paid,
      remaining: row.remaining,
      status: row.status,
    })),
    messaging: {
      periodLabel: now.toLocaleString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }),
      smsUsed: data.messaging.smsUsed,
      smsLimit: data.messaging.smsLimit,
      smsRemaining: data.messaging.smsRemaining,
      whatsappUsed: data.messaging.whatsappUsed,
      whatsappLimit: data.messaging.whatsappLimit,
      whatsappRemaining: data.messaging.whatsappRemaining,
      overagePolicy: data.messaging.overagePolicy,
    },
  }
}

export { money, buildInstallments }
