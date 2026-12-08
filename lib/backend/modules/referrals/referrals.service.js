import { prisma } from "../../lib/prisma.js"
import { requireValidPersonName, requireValidPhone } from "../../utils/format-validation.js"

function normalizeName(value) {
  return String(value || "").trim().replace(/\s+/g, " ")
}

function normalizePhone(value) {
  return String(value || "").trim().replace(/\s+/g, "")
}

function assertName(name) {
  requireValidPersonName(name, "Name")
}

function assertPhone(phone) {
  requireValidPhone(phone)
}

function mapReferralUser(user) {
  return {
    id: user.id,
    name: user.name,
    phone: user.phone,
    createdAt: user.createdAt,
  }
}

export async function listReferralUsers() {
  const users = await prisma.referralUser.findMany({
    orderBy: { name: "asc" },
  })
  return users.map(mapReferralUser)
}

export async function createReferralUser(data, actorId = null) {
  const name = normalizeName(data?.name)
  const phone = normalizePhone(data?.phone)
  assertName(name)
  assertPhone(phone)

  const existing = await prisma.referralUser.findUnique({ where: { phone } })
  if (existing) {
    throw new Error("A referral user with this phone number already exists.")
  }

  const created = await prisma.referralUser.create({
    data: {
      name,
      phone,
      createdById: actorId,
    },
  })
  return mapReferralUser(created)
}

export async function listReferrals() {
  const [users, tenants] = await Promise.all([
    prisma.referralUser.findMany({ orderBy: { name: "asc" } }),
    prisma.tenant.findMany({
      orderBy: { schoolName: "asc" },
      select: {
        id: true,
        schoolName: true,
        logo: true,
        contactAddress: true,
        referrals: {
          include: { referralUser: true },
          orderBy: { createdAt: "asc" },
        },
      },
    }),
  ])

  return {
    users: users.map(mapReferralUser),
    rows: tenants.map((tenant) => {
      const referrers = (tenant.referrals || []).map((row) => mapReferralUser(row.referralUser))
      return {
        tenantId: tenant.id,
        schoolName: tenant.schoolName,
        logo: tenant.logo,
        city: tenant.contactAddress?.city || "",
        referralUserIds: referrers.map((user) => user.id),
        referrers,
      }
    }),
  }
}

export async function setTenantReferrers(tenantId, referralUserIds, actorId = null) {
  if (!tenantId) throw new Error("Tenant is required.")

  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { id: true },
  })
  if (!tenant) throw new Error("Tenant not found.")

  const ids = Array.from(
    new Set((Array.isArray(referralUserIds) ? referralUserIds : []).filter(Boolean).map(String)),
  )

  if (ids.length) {
    const found = await prisma.referralUser.findMany({
      where: { id: { in: ids } },
      select: { id: true },
    })
    if (found.length !== ids.length) {
      throw new Error("One or more referral users were not found.")
    }
  }

  await prisma.$transaction([
    prisma.tenantReferral.deleteMany({
      where: {
        tenantId,
        ...(ids.length ? { referralUserId: { notIn: ids } } : {}),
      },
    }),
    ...ids.map((referralUserId) =>
      prisma.tenantReferral.upsert({
        where: {
          tenantId_referralUserId: { tenantId, referralUserId },
        },
        create: { tenantId, referralUserId, createdById: actorId },
        update: {},
      }),
    ),
  ])

  return listReferrals()
}
