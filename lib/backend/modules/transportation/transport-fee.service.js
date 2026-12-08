import { prisma } from "../../lib/prisma.js"
import { money } from "../fees/fee-totals.js"
import FeeService from "../fees/fee.service.js"

function rateAmount(row) {
  if (!row) return null
  const n = money(row.annualAmount)
  return Number.isFinite(n) ? n : null
}

export async function getTransportFeeChart(tenantId) {
  const [areas, categories, rates] = await Promise.all([
    prisma.pickupArea.findMany({
      where: { tenantId },
      include: { _count: { select: { pickupPoints: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.vehicleCategory.findMany({
      where: { tenantId, isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, type: true },
    }),
    prisma.transportFeeRate.findMany({ where: { tenantId } }),
  ])

  return {
    areas: areas.map((area) => ({
      id: area.id,
      name: area.name,
      distanceLabel: area.distanceLabel || "",
      pickupPointCount: area._count?.pickupPoints || 0,
    })),
    categories,
    rates: rates.map((row) => ({
      areaId: row.areaId,
      categoryId: row.categoryId,
      annualAmount: money(row.annualAmount),
    })),
  }
}

export async function saveTransportFeeChart(tenantId, data = {}) {
  const incomingRates = Array.isArray(data.rates) ? data.rates : []
  const incomingAreas = Array.isArray(data.areas) ? data.areas : []

  const [areas, categories] = await Promise.all([
    prisma.pickupArea.findMany({ where: { tenantId }, select: { id: true } }),
    prisma.vehicleCategory.findMany({ where: { tenantId }, select: { id: true } }),
  ])
  const areaIds = new Set(areas.map((row) => row.id))
  const categoryIds = new Set(categories.map((row) => row.id))

  const cleaned = []
  for (const row of incomingRates) {
    if (!areaIds.has(row.areaId) || !categoryIds.has(row.categoryId)) continue
    if (row.annualAmount === "" || row.annualAmount === null || row.annualAmount === undefined) continue
    const amount = money(row.annualAmount)
    if (!Number.isFinite(amount) || amount < 0) {
      throw new Error("Annual amounts must be zero or a positive number.")
    }
    cleaned.push({ areaId: row.areaId, categoryId: row.categoryId, annualAmount: amount })
  }

  await prisma.$transaction(async (tx) => {
    for (const area of incomingAreas) {
      if (!area?.id || !areaIds.has(area.id)) continue
      await tx.pickupArea.update({
        where: { id: area.id },
        data: { distanceLabel: String(area.distanceLabel || "").trim() || null },
      })
    }

    await tx.transportFeeRate.deleteMany({ where: { tenantId } })
    if (cleaned.length) {
      await tx.transportFeeRate.createMany({
        data: cleaned.map((row) => ({
          tenantId,
          areaId: row.areaId,
          categoryId: row.categoryId,
          annualAmount: row.annualAmount,
        })),
      })
    }
  })

  return getTransportFeeChart(tenantId)
}

async function loadAssignmentInputs(tenantId, enrollmentId) {
  if (!enrollmentId) return {}
  const assignment = await prisma.studentTransportAssignment.findFirst({
    where: { tenantId, enrollmentId, isActive: true },
    select: { pickupPointId: true, vehicleId: true, categoryId: true },
    orderBy: { createdAt: "desc" },
  })
  if (!assignment) return {}
  return {
    pickupPointId: assignment.pickupPointId,
    vehicleId: assignment.vehicleId,
    categoryId: assignment.categoryId,
  }
}

export async function resolveTransportPricing(
  tenantId,
  { pickupPointId, vehicleId, categoryId, enrollmentId } = {},
) {
  let resolvedPickupId = pickupPointId || null
  let resolvedVehicleId = vehicleId || null
  let resolvedCategoryId = categoryId || null

  if (enrollmentId && (!resolvedPickupId || (!resolvedVehicleId && !resolvedCategoryId))) {
    const fromAssignment = await loadAssignmentInputs(tenantId, enrollmentId)
    resolvedPickupId = resolvedPickupId || fromAssignment.pickupPointId || null
    resolvedVehicleId = resolvedVehicleId || fromAssignment.vehicleId || null
    resolvedCategoryId = resolvedCategoryId || fromAssignment.categoryId || null
  }

  let area = null
  let pickupPoint = null
  if (resolvedPickupId) {
    const pickup = await prisma.pickupPoint.findFirst({
      where: { id: resolvedPickupId, tenantId },
      include: { area: { select: { id: true, name: true, distanceLabel: true } } },
    })
    if (pickup) {
      pickupPoint = { id: pickup.id, name: pickup.name }
      if (pickup.area) {
        area = {
          id: pickup.area.id,
          name: pickup.area.name,
          distanceLabel: pickup.area.distanceLabel || "",
        }
      }
    }
  }

  let category = null
  if (!resolvedCategoryId && resolvedVehicleId) {
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: resolvedVehicleId, tenantId },
      select: { categoryId: true, category: { select: { id: true, name: true, type: true } } },
    })
    resolvedCategoryId = vehicle?.categoryId || null
    if (vehicle?.category) {
      category = { id: vehicle.category.id, name: vehicle.category.name, type: vehicle.category.type }
    }
  }
  if (resolvedCategoryId && !category) {
    const row = await prisma.vehicleCategory.findFirst({
      where: { id: resolvedCategoryId, tenantId },
      select: { id: true, name: true, type: true },
    })
    if (row) category = row
  }
  if (!category) {
    const fallback = await prisma.vehicleCategory.findFirst({
      where: { tenantId, isActive: true },
      orderBy: [{ type: "asc" }, { name: "asc" }],
      select: { id: true, name: true, type: true },
    })
    if (fallback) category = fallback
  }

  if (!area) {
    return { area: null, category, pickupPoint, amount: null, reason: "no_area" }
  }
  if (!category) {
    return { area, category: null, pickupPoint, amount: null, reason: "no_category" }
  }

  const rate = await prisma.transportFeeRate.findFirst({
    where: { tenantId, areaId: area.id, categoryId: category.id },
  })
  const amount = rateAmount(rate)
  if (amount === null) {
    return { area, category, pickupPoint, amount: null, reason: "no_rate" }
  }
  return { area, category, pickupPoint, amount, reason: null }
}

export async function resolveTransportPricingForEnrollments(tenantId, enrollmentIds = []) {
  const ids = [...new Set((enrollmentIds || []).filter(Boolean))]
  const out = new Map()
  if (!ids.length) return out

  const [assignments, rates, categories] = await Promise.all([
    prisma.studentTransportAssignment.findMany({
      where: { tenantId, enrollmentId: { in: ids }, isActive: true },
      select: {
        enrollmentId: true,
        pickupPointId: true,
        vehicleId: true,
        categoryId: true,
        pickupPoint: {
          select: {
            id: true,
            name: true,
            area: { select: { id: true, name: true, distanceLabel: true } },
          },
        },
        vehicle: { select: { categoryId: true } },
        category: { select: { id: true, name: true, type: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.transportFeeRate.findMany({ where: { tenantId } }),
    prisma.vehicleCategory.findMany({
      where: { tenantId, isActive: true },
      select: { id: true, name: true, type: true },
      orderBy: [{ type: "asc" }, { name: "asc" }],
    }),
  ])

  const fallbackCategory = categories[0] || null
  const rateByKey = new Map(rates.map((row) => [`${row.areaId}:${row.categoryId}`, row]))
  const seen = new Set()

  for (const assignment of assignments) {
    if (seen.has(assignment.enrollmentId)) continue
    seen.add(assignment.enrollmentId)
    const area = assignment.pickupPoint?.area
      ? {
          id: assignment.pickupPoint.area.id,
          name: assignment.pickupPoint.area.name,
          distanceLabel: assignment.pickupPoint.area.distanceLabel || "",
        }
      : null
    const pickupPoint = assignment.pickupPoint
      ? { id: assignment.pickupPoint.id, name: assignment.pickupPoint.name }
      : null
    const categoryId = assignment.categoryId || assignment.vehicle?.categoryId || fallbackCategory?.id || null
    const category =
      assignment.category ||
      categories.find((row) => row.id === categoryId) ||
      fallbackCategory
    if (!area) {
      out.set(assignment.enrollmentId, { area: null, category, pickupPoint, amount: null, reason: "no_area" })
      continue
    }
    if (!category) {
      out.set(assignment.enrollmentId, { area, category: null, pickupPoint, amount: null, reason: "no_category" })
      continue
    }
    const amount = rateAmount(rateByKey.get(`${area.id}:${category.id}`))
    out.set(assignment.enrollmentId, {
      area,
      category,
      pickupPoint,
      amount,
      reason: amount === null ? "no_rate" : null,
    })
  }

  for (const id of ids) {
    if (!out.has(id)) {
      out.set(id, { area: null, category: fallbackCategory, pickupPoint: null, amount: null, reason: "no_area" })
    }
  }
  return out
}

export async function previewTransportFee(tenantId, input = {}) {
  const pricing = await resolveTransportPricing(tenantId, input)
  const current = await FeeService.getEnrollmentTransportFee(tenantId, input.enrollmentId)
  return {
    ...pricing,
    currentAmount: current.amount,
    paid: current.paid,
    studentFeeId: current.studentFeeId,
    willChange: pricing.amount !== null && money(pricing.amount) !== money(current.amount),
  }
}

export async function applyResolvedTransportFee(tenantId, enrollmentId, pricing) {
  if (!enrollmentId || pricing?.amount === null || pricing?.amount === undefined) return null
  return FeeService.applyTransportFeeSnapshot(tenantId, enrollmentId, pricing.amount)
}

export function pricingKey(pricing) {
  return `${pricing?.area?.id || ""}:${pricing?.category?.id || ""}`
}
