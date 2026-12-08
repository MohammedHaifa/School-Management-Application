import { prisma } from "../../lib/prisma.js"
import { OPTIONAL_MODULE_KEYS, isOptionalModuleKey } from "../../../modules/product-modules.js"

const entitlementCache = new Map()
const CACHE_TTL_MS = 30_000

function cacheGet(tenantId) {
  const hit = entitlementCache.get(tenantId)
  if (!hit) return null
  if (Date.now() - hit.at > CACHE_TTL_MS) {
    entitlementCache.delete(tenantId)
    return null
  }
  return hit.enabled
}

function cacheSet(tenantId, enabled) {
  entitlementCache.set(tenantId, { enabled, at: Date.now() })
}

export function invalidateEntitlementCache(tenantId) {
  if (tenantId) entitlementCache.delete(tenantId)
  else entitlementCache.clear()
}

/**
 * Enabled optional module keys for a tenant.
 * Missing rows = not entitled (fail closed). Core modules are never stored.
 * @param {string} tenantId
 * @returns {Promise<Set<string>>}
 */
export async function getEnabledModuleKeys(tenantId) {
  if (!tenantId) return new Set()
  const cached = cacheGet(tenantId)
  if (cached) return cached

  try {
    const rows = await prisma.tenantModuleEntitlement.findMany({
      where: { tenantId, enabled: true },
      select: { moduleKey: true },
    })
    const enabled = new Set(rows.map((row) => row.moduleKey).filter(isOptionalModuleKey))
    cacheSet(tenantId, enabled)
    return enabled
  } catch (error) {
    console.error(`[entitlements] failed to load keys for ${tenantId}:`, error?.message || error)
    return new Set(OPTIONAL_MODULE_KEYS)
  }
}

export async function isModuleEnabled(tenantId, moduleKey) {
  if (!isOptionalModuleKey(moduleKey)) return true
  const enabled = await getEnabledModuleKeys(tenantId)
  return enabled.has(moduleKey)
}

/**
 * Replace-set of optional keys. Missing keys are not entitled.
 * @param {string} tenantId
 * @param {string[]} enabledKeys
 * @param {string | null} actorUserId
 */
export async function replaceEnabledModules(tenantId, enabledKeys, actorUserId = null) {
  const unique = [...new Set((enabledKeys || []).filter(Boolean))]
  const unknown = unique.filter((key) => !isOptionalModuleKey(key))
  if (unknown.length) {
    const err = new Error(`Unknown module key(s): ${unknown.join(", ")}`)
    err.statusCode = 400
    err.code = "INVALID_MODULE_KEY"
    err.details = { unknown }
    throw err
  }

  const previous = await prisma.tenantModuleEntitlement.findMany({
    where: { tenantId },
    select: { moduleKey: true, enabled: true },
  })

  await prisma.$transaction(async (tx) => {
    await tx.tenantModuleEntitlement.deleteMany({ where: { tenantId } })
    if (unique.length) {
      await tx.tenantModuleEntitlement.createMany({
        data: unique.map((moduleKey) => ({
          tenantId,
          moduleKey,
          enabled: true,
          createdById: actorUserId,
          updatedById: actorUserId,
        })),
      })
    }
  })

  invalidateEntitlementCache(tenantId)
  return {
    previous: previous.filter((row) => row.enabled).map((row) => row.moduleKey),
    enabled: unique,
  }
}

export async function setEnabledModulesInTransaction(tx, tenantId, enabledKeys, actorUserId = null) {
  const unique = [...new Set((enabledKeys || []).filter(Boolean))]
  const unknown = unique.filter((key) => !isOptionalModuleKey(key))
  if (unknown.length) {
    const err = new Error(`Unknown module key(s): ${unknown.join(", ")}`)
    err.statusCode = 400
    err.code = "INVALID_MODULE_KEY"
    throw err
  }
  if (!unique.length) return
  await tx.tenantModuleEntitlement.createMany({
    data: unique.map((moduleKey) => ({
      tenantId,
      moduleKey,
      enabled: true,
      createdById: actorUserId,
      updatedById: actorUserId,
    })),
  })
}

export async function getModuleUsage(tenantId) {
  const [
    feeHeads,
    storeProducts,
    storeOrders,
    vehicles,
    transportAssignments,
    hostelAllocations,
    libraryTitles,
    libraryCopies,
    libraryOpenIssues,
    payrollBatches,
    visitors,
    buildings,
  ] = await Promise.all([
    prisma.feeHead.count({ where: { tenantId } }).catch(() => 0),
    prisma.storeProduct.count({ where: { tenantId } }).catch(() => 0),
    prisma.storeOrder.count({ where: { tenantId } }).catch(() => 0),
    prisma.vehicle.count({ where: { tenantId } }).catch(() => 0),
    prisma.studentTransportAssignment.count({ where: { tenantId } }).catch(() => 0),
    prisma.studentHostelAllocation.count({ where: { tenantId } }).catch(() => 0),
    prisma.libraryTitle.count({ where: { tenantId } }).catch(() => 0),
    prisma.libraryCopy.count({ where: { tenantId } }).catch(() => 0),
    prisma.libraryIssue.count({ where: { tenantId, status: "issued" } }).catch(() => 0),
    prisma.payrollBatch.count({ where: { tenantId } }).catch(() => 0),
    prisma.visitor.count({ where: { tenantId } }).catch(() => 0),
    prisma.building.count({ where: { tenantId } }).catch(() => 0),
  ])

  return {
    fees: { feeHeads },
    store: { products: storeProducts, orders: storeOrders },
    transport: { vehicles, assignments: transportAssignments },
    hostel: { allocations: hostelAllocations },
    library: { titles: libraryTitles, copies: libraryCopies, openIssues: libraryOpenIssues },
    payroll: { batches: payrollBatches },
    visitors: { visitors },
    infrastructure: { buildings },
  }
}

export { OPTIONAL_MODULE_KEYS }
