import { prisma } from "../../lib/prisma.js"
import { money } from "../fees/fee-totals.js"
import FeeService from "../fees/fee.service.js"

function rateAmount(value) {
  if (value === null || value === undefined || value === "") return null
  const n = money(value)
  return Number.isFinite(Number(value)) ? n : null
}

function mapRoomType(row) {
  if (!row) return null
  return { id: row.id, name: row.name }
}

function mapRoom(row) {
  if (!row) return null
  return { id: row.id, roomNumber: row.roomNumber || null }
}

export async function resolveHostelPricing(
  tenantId,
  { enrollmentId, roomId, roomTypeId } = {},
) {
  let resolvedTypeId = roomTypeId || null
  let room = null
  let roomType = null

  if (roomId) {
    room = await prisma.hostelRoom.findFirst({
      where: { id: roomId, tenantId },
      select: {
        id: true,
        roomNumber: true,
        roomTypeId: true,
        roomType: { select: { id: true, name: true, annualAmount: true } },
      },
    })
    if (room?.roomType) {
      roomType = room.roomType
      resolvedTypeId = room.roomType.id
    }
  }

  if (!resolvedTypeId && enrollmentId) {
    const allocation = await prisma.studentHostelAllocation.findFirst({
      where: { tenantId, enrollmentId, status: "active" },
      orderBy: { createdAt: "desc" },
      select: {
        room: {
          select: {
            id: true,
            roomNumber: true,
            roomTypeId: true,
            roomType: { select: { id: true, name: true, annualAmount: true } },
          },
        },
      },
    })
    if (allocation?.room) {
      room = allocation.room
      roomType = allocation.room.roomType || null
      resolvedTypeId = roomType?.id || allocation.room.roomTypeId || null
    }
  }

  if (!roomType && resolvedTypeId) {
    roomType = await prisma.hostelRoomType.findFirst({
      where: { id: resolvedTypeId, tenantId },
      select: { id: true, name: true, annualAmount: true },
    })
  }

  if (!roomType) {
    return { roomType: null, room: mapRoom(room), amount: null, reason: "no_allocation" }
  }

  const amount = rateAmount(roomType.annualAmount)
  return {
    roomType: mapRoomType(roomType),
    room: mapRoom(room),
    amount,
    reason: amount === null ? "no_rate" : null,
  }
}

export async function resolveHostelPricingForEnrollments(tenantId, enrollmentIds = []) {
  const ids = [...new Set((enrollmentIds || []).filter(Boolean))]
  const out = new Map()
  if (!ids.length) return out

  const allocations = await prisma.studentHostelAllocation.findMany({
    where: { tenantId, enrollmentId: { in: ids }, status: "active" },
    orderBy: { createdAt: "desc" },
    select: {
      enrollmentId: true,
      room: {
        select: {
          id: true,
          roomNumber: true,
          roomType: { select: { id: true, name: true, annualAmount: true } },
        },
      },
    },
  })

  const seen = new Set()
  for (const allocation of allocations) {
    if (seen.has(allocation.enrollmentId)) continue
    seen.add(allocation.enrollmentId)
    const roomType = allocation.room?.roomType || null
    if (!roomType) {
      out.set(allocation.enrollmentId, {
        roomType: null,
        room: mapRoom(allocation.room),
        amount: null,
        reason: "no_allocation",
      })
      continue
    }
    const amount = rateAmount(roomType.annualAmount)
    out.set(allocation.enrollmentId, {
      roomType: mapRoomType(roomType),
      room: mapRoom(allocation.room),
      amount,
      reason: amount === null ? "no_rate" : null,
    })
  }

  for (const id of ids) {
    if (!out.has(id)) {
      out.set(id, { roomType: null, room: null, amount: null, reason: "no_allocation" })
    }
  }
  return out
}

export async function previewHostelFee(tenantId, input = {}) {
  const pricing = await resolveHostelPricing(tenantId, input)
  const current = await FeeService.getEnrollmentHostelFee(tenantId, input.enrollmentId)
  return {
    ...pricing,
    currentAmount: current.amount,
    paid: current.paid,
    studentFeeId: current.studentFeeId,
    willChange: pricing.amount !== null && money(pricing.amount) !== money(current.amount),
  }
}

export async function applyResolvedHostelFee(tenantId, enrollmentId, pricing) {
  if (!enrollmentId || pricing?.amount === null || pricing?.amount === undefined) return null
  return FeeService.applyHostelFeeSnapshot(tenantId, enrollmentId, pricing.amount)
}

export function pricingKey(pricing) {
  return pricing?.roomType?.id || ""
}
