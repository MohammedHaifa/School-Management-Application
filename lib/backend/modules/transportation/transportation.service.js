import { prisma } from "../../lib/prisma.js";
import * as TransportFee from "./transport-fee.service.js";
import logger from "../../utils/logger.js";
import { isTransportRoutesEnabled } from "../../../transport/feature-flags.js";
import { computeDriveHop } from "./google-routes.client.js";

const VALID_ROUTE_STATUSES = ["draft", "active", "inactive"];

function parseClockMinutes(value, label) {
  if (value === null || value === undefined || value === "") return null;
  let n = value;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (/^\d{1,2}:\d{2}$/.test(trimmed)) {
      const [h, m] = trimmed.split(":").map(Number);
      if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) {
        throw new Error(`${label} must be a time between 00:00 and 23:59.`);
      }
      n = h * 60 + m;
    } else {
      n = Number(trimmed);
    }
  }
  n = Number(n);
  if (!Number.isInteger(n) || n < 0 || n > 1439) {
    throw new Error(`${label} must be a time between 00:00 and 23:59.`);
  }
  return n;
}

function assertPickupTimesInOrder(stops) {
  let prev = null;
  for (const stop of stops) {
    if (stop.pickupArriveAt == null) continue;
    if (prev != null && stop.pickupArriveAt < prev) {
      throw new Error(
        "Pickup times must stay in stop order — a later stop cannot be earlier than a previous one.",
      );
    }
    prev = stop.pickupArriveAt;
  }
}

function assertDropTimesInOrder(stops) {
  let prev = null;
  for (let i = stops.length - 1; i >= 0; i -= 1) {
    const t = stops[i].dropArriveAt;
    if (t == null) continue;
    if (prev != null && t < prev) {
      throw new Error(
        "Drop times must follow the return order — the last pickup stop is first on drop-off.",
      );
    }
    prev = t;
  }
}

// ─── Vehicle Categories ─────────────────────────────────────────────────────

// Valid VehicleAmenity enum values
const VALID_AMENITIES = ["ac", "non_ac", "deluxe", "standard"];

function normalizeAmenities(amenities) {
  if (!amenities) return [];
  // If it's already an array, filter valid values
  if (Array.isArray(amenities)) {
    return amenities
      .map((a) => a.toLowerCase().replace(/[\s-]+/g, "_"))
      .filter((a) => VALID_AMENITIES.includes(a));
  }
  // If it's a string, split by comma and normalize
  if (typeof amenities === "string") {
    return amenities
      .split(",")
      .map((a) => a.trim().toLowerCase().replace(/[\s-]+/g, "_"))
      .filter((a) => VALID_AMENITIES.includes(a));
  }
  return [];
}

function mapVehicleCategoryIn(data = {}, tenantId) {
  const out = { tenantId };
  if (data.name !== undefined) out.name = data.name;
  if (data.type !== undefined) out.type = String(data.type).toLowerCase();
  if (data.occupancy !== undefined) out.occupancy = data.occupancy;
  if (data.amenities !== undefined) out.amenities = normalizeAmenities(data.amenities);
  if (data.description !== undefined) out.description = data.description || null;
  if (data.isActive !== undefined) out.isActive = data.isActive ?? true;
  return out;
}

function mapVehicleCategoryOut(row) {
  if (!row) return null;
  return {
    id: row.id,
    tenantId: row.tenantId,
    name: row.name,
    type: row.type,
    occupancy: row.occupancy,
    amenities: row.amenities,
    description: row.description,
    isActive: row.isActive,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    _count: row._count
      ? { vehicles: row._count.vehicles }
      : null,
  };
}

async function createVehicleCategory(data, tenantId) {
  const payload = mapVehicleCategoryIn(data, tenantId);
  const category = await prisma.vehicleCategory.create({ data: payload });
  return mapVehicleCategoryOut(category);
}

async function getVehicleCategoryById(id, tenantId) {
  const category = await prisma.vehicleCategory.findFirst({
    where: { id, tenantId },
    include: { _count: { select: { vehicles: true } } },
  });
  return mapVehicleCategoryOut(category);
}

async function getAllVehicleCategories(tenantId, filters = {}) {
  const where = { tenantId };
  if (filters.search) {
    where.name = { contains: filters.search, mode: "insensitive" };
  }
  if (filters.isActive !== undefined) {
    where.isActive = filters.isActive === "true" || filters.isActive === true;
  }
  if (filters.type) {
    where.type = filters.type;
  }
  const categories = await prisma.vehicleCategory.findMany({
    where,
    include: { _count: { select: { vehicles: true } } },
    orderBy: { name: "asc" },
  });
  return categories.map(mapVehicleCategoryOut);
}

async function updateVehicleCategory(id, data, tenantId) {
  const existing = await prisma.vehicleCategory.findFirst({
    where: { id, tenantId },
  });
  if (!existing) throw new Error("Vehicle category not found.");
  const payload = mapVehicleCategoryIn(data, tenantId);
  const updated = await prisma.vehicleCategory.update({
    where: { id },
    data: payload,
  });
  return mapVehicleCategoryOut(updated);
}

async function deleteVehicleCategory(id, tenantId) {
  const existing = await prisma.vehicleCategory.findFirst({
    where: { id, tenantId },
  });
  if (!existing) throw new Error("Vehicle category not found.");
  await prisma.vehicleCategory.delete({ where: { id } });
  return { id };
}

// ─── Vehicles ────────────────────────────────────────────────────────────────

function normalizePlate(value) {
  if (value == null) return null;
  const compact = String(value)
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  return compact || null;
}

function mapVehicleIn(data = {}, tenantId) {
  const out = { tenantId };
  if (data.categoryId !== undefined) out.categoryId = data.categoryId;
  if (data.name !== undefined) out.name = String(data.name || "").trim();
  if (data.registrationNumber !== undefined) {
    const raw = data.registrationNumber == null ? "" : String(data.registrationNumber).trim();
    out.registrationNumber = raw || null;
  }
  if (data.capacity !== undefined) out.capacity = data.capacity;
  if (data.description !== undefined) out.description = data.description || null;
  if (data.status !== undefined) out.status = String(data.status).toLowerCase();
  return out;
}

function mapVehicleOut(row) {
  if (!row) return null;
  return {
    id: row.id,
    tenantId: row.tenantId,
    categoryId: row.categoryId,
    category: row.category ? { id: row.category.id, name: row.category.name, type: row.category.type } : null,
    name: row.name,
    registrationNumber: row.registrationNumber,
    capacity: row.capacity,
    description: row.description,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    _count: row._count
      ? {
          driverAssignments: row._count.driverAssignments,
          transportAssignments: row._count.transportAssignments,
        }
      : null,
    samePlateDuties: Array.isArray(row.samePlateDuties) ? row.samePlateDuties : [],
  };
}

async function createVehicle(data, tenantId) {
  const payload = mapVehicleIn(data, tenantId);
  const vehicle = await prisma.vehicle.create({
    data: payload,
    include: { category: { select: { id: true, name: true, type: true } } },
  });
  return mapVehicleOut(vehicle);
}

async function getVehicleById(id, tenantId) {
  const vehicle = await prisma.vehicle.findFirst({
    where: { id, tenantId },
    include: {
      category: { select: { id: true, name: true, type: true } },
      _count: { select: { driverAssignments: true, transportAssignments: true } },
    },
  });
  return mapVehicleOut(vehicle);
}

async function getAllVehicles(tenantId, filters = {}) {
  const where = { tenantId };
  if (filters.search) {
    where.OR = [
      { name: { contains: filters.search, mode: "insensitive" } },
      { registrationNumber: { contains: filters.search, mode: "insensitive" } },
    ];
  }
  if (filters.categoryId) {
    where.categoryId = filters.categoryId;
  }
  if (filters.status) {
    where.status = filters.status;
  }
  const vehicles = await prisma.vehicle.findMany({
    where,
    include: {
      category: { select: { id: true, name: true, type: true } },
      _count: { select: { driverAssignments: true, transportAssignments: true } },
    },
    orderBy: { name: "asc" },
  });
  const byPlate = new Map();
  for (const row of vehicles) {
    const plate = normalizePlate(row.registrationNumber);
    if (!plate) continue;
    const list = byPlate.get(plate) || [];
    list.push(row);
    byPlate.set(plate, list);
  }
  return vehicles.map((row) => {
    const plate = normalizePlate(row.registrationNumber);
    const siblings = plate ? byPlate.get(plate) || [] : [];
    return mapVehicleOut({
      ...row,
      samePlateDuties: siblings
        .filter((other) => other.id !== row.id)
        .map((other) => ({ id: other.id, name: other.name })),
    });
  });
}

async function updateVehicle(id, data, tenantId) {
  const existing = await prisma.vehicle.findFirst({
    where: { id, tenantId },
  });
  if (!existing) throw new Error("Vehicle not found.");
  const payload = mapVehicleIn(data, tenantId);
  const updated = await prisma.vehicle.update({
    where: { id },
    data: payload,
    include: { category: { select: { id: true, name: true, type: true } } },
  });

  return mapVehicleOut(updated);
}

async function deleteVehicle(id, tenantId) {
  const existing = await prisma.vehicle.findFirst({
    where: { id, tenantId },
  });
  if (!existing) throw new Error("Vehicle not found.");
  await prisma.vehicle.delete({ where: { id } });
  return { id };
}

// ─── Vehicle Driver Assignments ──────────────────────────────────────────────

function mapDriverAssignmentIn(data = {}, tenantId) {
  const out = { tenantId };
  if (data.vehicleId !== undefined) out.vehicleId = data.vehicleId;
  if (data.driverId !== undefined) out.driverId = data.driverId;
  if (data.isPrimaryDriver !== undefined) out.isPrimaryDriver = data.isPrimaryDriver ?? true;
  if (data.assignedDate !== undefined) out.assignedDate = data.assignedDate ? new Date(data.assignedDate) : new Date();
  if (data.endDate !== undefined) out.endDate = data.endDate ? new Date(data.endDate) : null;
  if (data.status !== undefined) out.status = String(data.status).toLowerCase();
  return out;
}

function mapDriverAssignmentOut(row) {
  if (!row) return null;
  return {
    id: row.id,
    tenantId: row.tenantId,
    vehicleId: row.vehicleId,
    vehicle: row.vehicle ? { id: row.vehicle.id, name: row.vehicle.name, registrationNumber: row.vehicle.registrationNumber } : null,
    driverId: row.driverId,
    driver: row.driver ? { id: row.driver.id, fullName: row.driver.fullName, employeeCode: row.driver.employeeCode } : null,
    isPrimaryDriver: row.isPrimaryDriver,
    assignedDate: row.assignedDate,
    endDate: row.endDate,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

async function assertDriver(tenantId, driverId) {
  if (!driverId) return;
  const staff = await prisma.teacher.findFirst({
    where: { id: driverId, tenantId },
    select: { id: true, employeeType: true },
  });
  if (!staff) throw new Error("Driver not found.");
  if (staff.employeeType !== "driver") {
    throw new Error("Only staff marked as drivers can be assigned to a vehicle.");
  }
}

async function getDrivers(tenantId) {
  return prisma.teacher.findMany({
    where: { tenantId, employeeType: "driver" },
    select: { id: true, fullName: true, employeeCode: true, phone: true },
    orderBy: { fullName: "asc" },
  });
}

async function createDriverAssignment(data, tenantId) {
  const payload = mapDriverAssignmentIn(data, tenantId);
  if (!payload.vehicleId) throw new Error("Vehicle is required.");
  if (!payload.driverId) throw new Error("Driver is required.");
  await assertDriver(tenantId, payload.driverId);
  const assignment = await prisma.vehicleDriverAssignment.create({
    data: payload,
    include: {
      vehicle: { select: { id: true, name: true, registrationNumber: true } },
      driver: { select: { id: true, fullName: true, employeeCode: true } },
    },
  });
  return mapDriverAssignmentOut(assignment);
}

async function getDriverAssignmentById(id, tenantId) {
  const assignment = await prisma.vehicleDriverAssignment.findFirst({
    where: { id, tenantId },
    include: {
      vehicle: { select: { id: true, name: true, registrationNumber: true } },
      driver: { select: { id: true, fullName: true, employeeCode: true } },
    },
  });
  return mapDriverAssignmentOut(assignment);
}

async function getAllDriverAssignments(tenantId, filters = {}) {
  const where = { tenantId };
  if (filters.vehicleId) {
    where.vehicleId = filters.vehicleId;
  }
  if (filters.driverId) {
    where.driverId = filters.driverId;
  }
  if (filters.status) {
    where.status = filters.status;
  }
  const assignments = await prisma.vehicleDriverAssignment.findMany({
    where,
    include: {
      vehicle: { select: { id: true, name: true, registrationNumber: true } },
      driver: { select: { id: true, fullName: true, employeeCode: true } },
    },
    orderBy: { assignedDate: "desc" },
  });
  return assignments.map(mapDriverAssignmentOut);
}

async function updateDriverAssignment(id, data, tenantId) {
  const existing = await prisma.vehicleDriverAssignment.findFirst({
    where: { id, tenantId },
  });
  if (!existing) throw new Error("Driver assignment not found.");
  const payload = mapDriverAssignmentIn(data, tenantId);
  await assertDriver(tenantId, payload.driverId ?? existing.driverId);
  const updated = await prisma.vehicleDriverAssignment.update({
    where: { id },
    data: payload,
    include: {
      vehicle: { select: { id: true, name: true, registrationNumber: true } },
      driver: { select: { id: true, fullName: true, employeeCode: true } },
    },
  });
  return mapDriverAssignmentOut(updated);
}

async function deleteDriverAssignment(id, tenantId) {
  const existing = await prisma.vehicleDriverAssignment.findFirst({
    where: { id, tenantId },
  });
  if (!existing) throw new Error("Driver assignment not found.");
  await prisma.vehicleDriverAssignment.delete({ where: { id } });
  return { id };
}

// ─── Pickup Points ───────────────────────────────────────────────────────────

function mapPickupPointIn(data = {}, tenantId) {
  const out = { tenantId };
  if (data.name !== undefined) out.name = data.name;
  if (data.address !== undefined) out.address = data.address || null;
  if (data.latitude !== undefined) out.latitude = parseFloat(data.latitude);
  if (data.longitude !== undefined) out.longitude = parseFloat(data.longitude);
  if (data.isActive !== undefined) out.isActive = data.isActive ?? true;
  if (data.areaId !== undefined) out.areaId = data.areaId || null;
  return out;
}

const pickupPointRouteInclude = {
  routeStops: {
    select: { route: { select: { id: true, name: true } } },
    take: 1,
  },
};

function mapPickupPointOut(row) {
  if (!row) return null;
  const routed = row.routeStops?.[0]?.route;
  return {
    id: row.id,
    tenantId: row.tenantId,
    name: row.name,
    address: row.address,
    latitude: row.latitude,
    longitude: row.longitude,
    isActive: row.isActive,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    route: routed ? { id: routed.id, name: routed.name } : null,
    areaId: row.areaId || null,
    area: row.area
      ? { id: row.area.id, name: row.area.name, distanceLabel: row.area.distanceLabel || "" }
      : null,
    _count: row._count
      ? { transportAssignments: row._count.transportAssignments }
      : null,
  };
}

async function createPickupPoint(data, tenantId) {
  const payload = mapPickupPointIn(data, tenantId);
  const point = await prisma.pickupPoint.create({ data: payload });
  return mapPickupPointOut(point);
}

async function getPickupPointById(id, tenantId) {
  const point = await prisma.pickupPoint.findFirst({
    where: { id, tenantId },
    include: {
      _count: { select: { transportAssignments: true } },
      area: { select: { id: true, name: true, distanceLabel: true } },
      ...pickupPointRouteInclude,
    },
  });
  return mapPickupPointOut(point);
}

async function getAllPickupPoints(tenantId, filters = {}) {
  const where = { tenantId };
  if (filters.search) {
    where.OR = [
      { name: { contains: filters.search, mode: "insensitive" } },
      { address: { contains: filters.search, mode: "insensitive" } },
    ];
  }
  if (filters.isActive !== undefined) {
    where.isActive = filters.isActive === "true" || filters.isActive === true;
  }
  if (filters.areaId === "none") {
    where.areaId = null;
  } else if (filters.areaId) {
    where.areaId = filters.areaId;
  }
  const points = await prisma.pickupPoint.findMany({
    where,
    include: {
      _count: { select: { transportAssignments: true } },
      area: { select: { id: true, name: true, distanceLabel: true } },
      ...pickupPointRouteInclude,
    },
    orderBy: { name: "asc" },
  });
  return points.map(mapPickupPointOut);
}

async function updatePickupPoint(id, data, tenantId) {
  const existing = await prisma.pickupPoint.findFirst({
    where: { id, tenantId },
  });
  if (!existing) throw new Error("Pickup point not found.");
  const payload = mapPickupPointIn(data, tenantId);
  const updated = await prisma.pickupPoint.update({
    where: { id },
    data: payload,
    include: {
      area: { select: { id: true, name: true, distanceLabel: true } },
      ...pickupPointRouteInclude,
    },
  });
  return mapPickupPointOut(updated);
}

async function deletePickupPoint(id, tenantId) {
  const existing = await prisma.pickupPoint.findFirst({
    where: { id, tenantId },
  });
  if (!existing) throw new Error("Pickup point not found.");
  await prisma.pickupPoint.delete({ where: { id } });
  return { id };
}

function mapPickupAreaOut(row) {
  if (!row) return null;
  return {
    id: row.id,
    tenantId: row.tenantId,
    name: row.name,
    latitude: row.latitude,
    longitude: row.longitude,
    distanceLabel: row.distanceLabel || "",
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    _count: row._count ? { pickupPoints: row._count.pickupPoints } : null,
  };
}

async function createPickupArea(data, tenantId) {
  const name = String(data?.name || "").trim();
  if (!name) throw new Error("Area name is required.");
  const latitude = parseRouteCoordinate(data?.latitude ?? data?.lat, "Latitude");
  const longitude = parseRouteCoordinate(data?.longitude ?? data?.lng, "Longitude");
  try {
    const area = await prisma.pickupArea.create({
      data: {
        tenantId,
        name,
        latitude,
        longitude,
        distanceLabel: String(data?.distanceLabel || "").trim() || null,
      },
      include: { _count: { select: { pickupPoints: true } } },
    });
    return mapPickupAreaOut(area);
  } catch (error) {
    if (isUniqueConstraint(error)) throw new Error("An area with this name already exists.");
    throw new Error(error.message || "Failed to create area.");
  }
}

async function getAllPickupAreas(tenantId) {
  const areas = await prisma.pickupArea.findMany({
    where: { tenantId },
    include: { _count: { select: { pickupPoints: true } } },
    orderBy: { name: "asc" },
  });
  return areas.map(mapPickupAreaOut);
}

async function updatePickupArea(id, data, tenantId) {
  const existing = await prisma.pickupArea.findFirst({ where: { id, tenantId } });
  if (!existing) throw new Error("Area not found.");
  const name = data?.name !== undefined ? String(data.name || "").trim() : existing.name;
  if (!name) throw new Error("Area name is required.");
  const latitude =
    data?.latitude !== undefined || data?.lat !== undefined
      ? parseRouteCoordinate(data.latitude ?? data.lat, "Latitude")
      : existing.latitude;
  const longitude =
    data?.longitude !== undefined || data?.lng !== undefined
      ? parseRouteCoordinate(data.longitude ?? data.lng, "Longitude")
      : existing.longitude;
  try {
    const distanceLabel =
      data?.distanceLabel !== undefined
        ? String(data.distanceLabel || "").trim() || null
        : existing.distanceLabel;
    const area = await prisma.pickupArea.update({
      where: { id },
      data: { name, latitude, longitude, distanceLabel },
      include: { _count: { select: { pickupPoints: true } } },
    });
    return mapPickupAreaOut(area);
  } catch (error) {
    if (isUniqueConstraint(error)) throw new Error("An area with this name already exists.");
    throw new Error(error.message || "Failed to update area.");
  }
}

async function deletePickupArea(id, tenantId) {
  const existing = await prisma.pickupArea.findFirst({ where: { id, tenantId } });
  if (!existing) throw new Error("Area not found.");
  await prisma.pickupArea.delete({ where: { id } });
  return { id };
}

async function assignPickupPointsToArea(id, data, tenantId) {
  const area = await prisma.pickupArea.findFirst({ where: { id, tenantId } });
  if (!area) throw new Error("Area not found.");
  const pickupPointIds = Array.isArray(data?.pickupPointIds) ? data.pickupPointIds.filter(Boolean) : [];
  if (!pickupPointIds.length) throw new Error("Select at least one pickup point.");
  await prisma.pickupPoint.updateMany({
    where: { tenantId, id: { in: pickupPointIds } },
    data: { areaId: id },
  });
  return getAllPickupPoints(tenantId);
}

// ─── Student Transport Assignments ───────────────────────────────────────────

function mapTransportAssignmentIn(data = {}, tenantId) {
  const out = { tenantId };
  if (data.enrollmentId !== undefined) out.enrollmentId = data.enrollmentId;
  if (data.pickupPointId !== undefined) out.pickupPointId = data.pickupPointId;
  if (data.vehicleId !== undefined) out.vehicleId = data.vehicleId || null;
  if (data.categoryId !== undefined) out.categoryId = data.categoryId || null;
  if (data.isActive !== undefined) out.isActive = data.isActive ?? true;
  return out;
}

function mapTransportAssignmentOut(row) {
  if (!row) return null;
  return {
    id: row.id,
    tenantId: row.tenantId,
    enrollmentId: row.enrollmentId,
    enrollment: row.enrollment
      ? {
          id: row.enrollment.id,
          student: row.enrollment.student
            ? { id: row.enrollment.student.id, firstName: row.enrollment.student.firstName, lastName: row.enrollment.student.lastName }
            : null,
          grade: row.enrollment.grade
            ? { id: row.enrollment.grade.id, gradeName: row.enrollment.grade.gradeName, courseId: row.enrollment.grade.courseId }
            : null,
          section: row.enrollment.section ? { id: row.enrollment.section.id, sectionName: row.enrollment.section.sectionName } : null,
        }
      : null,
    pickupPointId: row.pickupPointId,
    pickupPoint: row.pickupPoint
      ? {
          id: row.pickupPoint.id,
          name: row.pickupPoint.name,
          latitude: row.pickupPoint.latitude,
          longitude: row.pickupPoint.longitude,
          areaId: row.pickupPoint.areaId || row.pickupPoint.area?.id || null,
          area: row.pickupPoint.area
            ? {
                id: row.pickupPoint.area.id,
                name: row.pickupPoint.area.name,
                distanceLabel: row.pickupPoint.area.distanceLabel || "",
              }
            : null,
        }
      : null,
    vehicleId: row.vehicleId,
    vehicle: row.vehicle ? { id: row.vehicle.id, name: row.vehicle.name, registrationNumber: row.vehicle.registrationNumber } : null,
    categoryId: row.categoryId,
    category: row.category ? { id: row.category.id, name: row.category.name, type: row.category.type } : null,
    isActive: row.isActive,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

const transportAssignmentInclude = {
  enrollment: {
    select: {
      id: true,
      student: { select: { id: true, firstName: true, lastName: true } },
      grade: { select: { id: true, gradeName: true, courseId: true } },
      section: { select: { id: true, sectionName: true } },
    },
  },
  pickupPoint: {
    select: {
      id: true,
      name: true,
      latitude: true,
      longitude: true,
      areaId: true,
      area: { select: { id: true, name: true, distanceLabel: true } },
    },
  },
  vehicle: { select: { id: true, name: true, registrationNumber: true, categoryId: true } },
  category: { select: { id: true, name: true, type: true } },
};

async function withTransportFee(tenantId, assignment, extra = {}) {
  if (!assignment) return assignment
  const preview = await TransportFee.previewTransportFee(tenantId, {
    pickupPointId: assignment.pickupPointId,
    vehicleId: assignment.vehicleId,
    categoryId: assignment.categoryId,
    enrollmentId: assignment.enrollmentId,
  })
  return { ...assignment, transportFee: { ...preview, ...extra } }
}

async function maybeApplyTransportFee(tenantId, assignment, { apply, previousPricingKey } = {}) {
  const preview = await TransportFee.previewTransportFee(tenantId, {
    pickupPointId: assignment.pickupPointId,
    vehicleId: assignment.vehicleId,
    categoryId: assignment.categoryId,
    enrollmentId: assignment.enrollmentId,
  })
  const nextKey = TransportFee.pricingKey(preview)
  const pricingChanged = !previousPricingKey || previousPricingKey !== nextKey
  let applied = null
  if (apply && pricingChanged && preview.amount !== null) {
    try {
      applied = await TransportFee.applyResolvedTransportFee(tenantId, assignment.enrollmentId, preview)
    } catch (error) {
      return withTransportFee(tenantId, assignment, {
        applied: false,
        applyError: error.message || "Failed to update the transportation fee.",
      })
    }
  }
  return withTransportFee(tenantId, assignment, applied ? { applied: true, ...applied } : { applied: false })
}

function vehicleSeatLimit(vehicle) {
  const cap = Number(vehicle?.capacity);
  if (Number.isFinite(cap) && cap > 0) return cap;
  const occupancy = Number(vehicle?.category?.occupancy);
  if (Number.isFinite(occupancy) && occupancy > 0) return occupancy;
  return 0;
}

async function countActiveOnVehicle(tenantId, vehicleId, excludeAssignmentId) {
  return prisma.studentTransportAssignment.count({
    where: {
      tenantId,
      vehicleId,
      isActive: true,
      ...(excludeAssignmentId ? { id: { not: excludeAssignmentId } } : {}),
    },
  });
}

async function assertVehicleHasSeat(tenantId, vehicleId, excludeAssignmentId) {
  if (!vehicleId) return;
  const vehicle = await prisma.vehicle.findFirst({
    where: { id: vehicleId, tenantId },
    include: { category: { select: { occupancy: true } } },
  });
  if (!vehicle) throw new Error("Vehicle not found.");
  const limit = vehicleSeatLimit(vehicle);
  const used = await countActiveOnVehicle(tenantId, vehicleId, excludeAssignmentId);
  if (used >= limit) {
    throw new Error(
      `This vehicle is full (${used}/${limit} seats). Choose another vehicle or leave it unassigned.`,
    );
  }
}

async function assertVehicleServesPickup(tenantId, vehicleId, pickupPointId) {
  if (!isTransportRoutesEnabled() || !vehicleId) return;
  if (!pickupPointId) throw new Error("Pickup point is required.");

  const stop = await prisma.transportRouteStop.findFirst({
    where: { tenantId, pickupPointId },
    select: { routeId: true, route: { select: { name: true } } },
  });
  if (!stop) {
    throw new Error(
      "This pickup point is not on a route. Leave the vehicle unassigned or add the stop to a route first.",
    );
  }

  const attached = await prisma.transportRouteVehicle.findFirst({
    where: { tenantId, vehicleId, routeId: stop.routeId },
    select: { id: true },
  });
  if (!attached) {
    throw new Error(
      `This vehicle is not on the route that includes this pickup point (${stop.route?.name || "route"}).`,
    );
  }
}

async function assertEnrollmentFree(tenantId, enrollmentId, excludeAssignmentId) {
  if (!enrollmentId) return;
  const existing = await prisma.studentTransportAssignment.findFirst({
    where: {
      tenantId,
      enrollmentId,
      ...(excludeAssignmentId ? { id: { not: excludeAssignmentId } } : {}),
    },
    select: { id: true },
  });
  if (existing) {
    throw new Error("This student already has a transport assignment. Edit that assignment instead.");
  }
}

function isUniqueConstraint(error) {
  return error?.code === "P2002";
}

async function createTransportAssignment(data, tenantId) {
  const payload = mapTransportAssignmentIn(data, tenantId);
  if (!payload.enrollmentId) throw new Error("Student is required.");
  if (!payload.pickupPointId) throw new Error("Pickup point is required.");

  const enrollment = await prisma.studentEnrollment.findFirst({
    where: { id: payload.enrollmentId, tenantId },
    select: { id: true, schoolTransportOptedIn: true },
  });
  if (!enrollment) throw new Error("Student enrollment not found.");
  if (!enrollment.schoolTransportOptedIn) {
    throw new Error("This student has not opted into school transport.");
  }

  const pickup = await prisma.pickupPoint.findFirst({
    where: { id: payload.pickupPointId, tenantId },
    select: { id: true },
  });
  if (!pickup) throw new Error("Pickup point not found.");

  await assertEnrollmentFree(tenantId, payload.enrollmentId);
  await assertVehicleServesPickup(tenantId, payload.vehicleId, payload.pickupPointId);
  if (payload.vehicleId && payload.isActive !== false) {
    await assertVehicleHasSeat(tenantId, payload.vehicleId);
  }

  try {
    const assignment = await prisma.studentTransportAssignment.create({
      data: payload,
      include: transportAssignmentInclude,
    });
    const mapped = mapTransportAssignmentOut(assignment);
    return maybeApplyTransportFee(tenantId, mapped, {
      apply: data.applyTransportFee !== false,
    });
  } catch (error) {
    if (isUniqueConstraint(error)) {
      throw new Error("This student already has a transport assignment. Edit that assignment instead.");
    }
    throw error;
  }
}

async function getTransportAssignmentById(id, tenantId) {
  const assignment = await prisma.studentTransportAssignment.findFirst({
    where: { id, tenantId },
    include: transportAssignmentInclude,
  });
  return withTransportFee(tenantId, mapTransportAssignmentOut(assignment));
}

async function getAllTransportAssignments(tenantId, filters = {}) {
  const activeYear = await prisma.academicYear.findFirst({
    where: { tenantId, status: "active" },
    select: { id: true },
  });

  const enrollmentWhere = {
    tenantId,
    status: "active",
    schoolTransportOptedIn: true,
    ...(activeYear?.id ? { academicYearId: activeYear.id } : {}),
  };
  if (filters.sectionId) enrollmentWhere.sectionId = filters.sectionId;
  if (filters.gradeId) enrollmentWhere.gradeId = filters.gradeId;
  if (filters.courseId) enrollmentWhere.grade = { courseId: filters.courseId };
  if (filters.enrollmentId) enrollmentWhere.id = filters.enrollmentId;

  const enrollments = await prisma.studentEnrollment.findMany({
    where: enrollmentWhere,
    include: {
      student: { select: { id: true, firstName: true, lastName: true } },
      grade: { select: { id: true, gradeName: true, courseId: true } },
      section: { select: { id: true, sectionName: true } },
      transportAssignments: {
        orderBy: { createdAt: "desc" },
        take: 1,
        include: {
          pickupPoint: { select: { id: true, name: true, latitude: true, longitude: true } },
          vehicle: { select: { id: true, name: true, registrationNumber: true } },
          category: { select: { id: true, name: true, type: true } },
        },
      },
    },
    orderBy: [{ rollNumber: "asc" }, { createdAt: "desc" }],
  });

  return enrollments
    .map((enrollment) => {
      const assignment = enrollment.transportAssignments?.[0] || null;
      const vehicleAssigned = !!(assignment?.isActive !== false && assignment?.vehicleId);
      const row = {
        id: assignment?.id || enrollment.id,
        tenantId,
        enrollmentId: enrollment.id,
        assignmentId: assignment?.id || null,
        assignmentStatus: vehicleAssigned ? "assigned" : "unassigned",
        rollNumber: enrollment.rollNumber || null,
        enrollment: {
          id: enrollment.id,
          rollNumber: enrollment.rollNumber || null,
          student: enrollment.student,
          grade: enrollment.grade,
          section: enrollment.section,
        },
        pickupPointId: assignment?.pickupPointId || null,
        pickupPoint: assignment?.pickupPoint || null,
        vehicleId: assignment?.vehicleId || null,
        vehicle: assignment?.vehicle || null,
        categoryId: assignment?.categoryId || null,
        category: assignment?.category || null,
        isActive: assignment ? assignment.isActive : true,
        createdAt: assignment?.createdAt || enrollment.createdAt,
        updatedAt: assignment?.updatedAt || enrollment.updatedAt,
      };
      if (filters.pickupPointId && row.pickupPointId !== filters.pickupPointId) return null;
      if (filters.vehicleId && row.vehicleId !== filters.vehicleId) return null;
      if (filters.categoryId && row.categoryId !== filters.categoryId) return null;
      if (filters.assignmentStatus && row.assignmentStatus !== filters.assignmentStatus) return null;
      return row;
    })
    .filter(Boolean);
}

async function updateTransportAssignment(id, data, tenantId) {
  const existing = await prisma.studentTransportAssignment.findFirst({
    where: { id, tenantId },
  });
  if (!existing) throw new Error("Transport assignment not found.");
  const previousPricing = await TransportFee.resolveTransportPricing(tenantId, {
    pickupPointId: existing.pickupPointId,
    vehicleId: existing.vehicleId,
    categoryId: existing.categoryId,
  });
  const payload = mapTransportAssignmentIn(data, tenantId);

  const nextEnrollmentId = payload.enrollmentId ?? existing.enrollmentId;
  const nextVehicleId = payload.vehicleId !== undefined ? payload.vehicleId : existing.vehicleId;
  const nextPickupPointId = payload.pickupPointId ?? existing.pickupPointId;
  const nextActive = payload.isActive !== undefined ? payload.isActive : existing.isActive;

  if (nextEnrollmentId !== existing.enrollmentId) {
    await assertEnrollmentFree(tenantId, nextEnrollmentId, id);
  }
  await assertVehicleServesPickup(tenantId, nextVehicleId, nextPickupPointId);
  if (nextVehicleId && nextActive) {
    await assertVehicleHasSeat(tenantId, nextVehicleId, id);
  }

  try {
    const updated = await prisma.studentTransportAssignment.update({
      where: { id },
      data: payload,
      include: transportAssignmentInclude,
    });
    return maybeApplyTransportFee(tenantId, mapTransportAssignmentOut(updated), {
      apply: data.applyTransportFee === true,
      previousPricingKey: TransportFee.pricingKey(previousPricing),
    });
  } catch (error) {
    if (isUniqueConstraint(error)) {
      throw new Error("This student already has a transport assignment. Edit that assignment instead.");
    }
    throw error;
  }
}

async function deleteTransportAssignment(id, tenantId) {
  const existing = await prisma.studentTransportAssignment.findFirst({
    where: { id, tenantId },
  });
  if (!existing) throw new Error("Transport assignment not found.");
  await prisma.studentTransportAssignment.delete({ where: { id } });
  return { id };
}

// ─── Auto-Assign Vehicles to Pickup Points ───────────────────────────────────
// Algorithm: For each pickup point, find available vehicles (not fully assigned)
// and assign them based on capacity. This is a simple greedy approach.

async function autoAssignVehicles(tenantId) {
  const routesEnabled = isTransportRoutesEnabled();

  const vehicles = await prisma.vehicle.findMany({
    where: { tenantId, status: "active" },
    include: {
      category: { select: { occupancy: true } },
      ...(routesEnabled ? { routeVehicles: { select: { routeId: true } } } : {}),
    },
    orderBy: { name: "asc" },
  });

  const remainingByVehicle = new Map();
  for (const vehicle of vehicles) {
    const used = await countActiveOnVehicle(tenantId, vehicle.id);
    remainingByVehicle.set(vehicle.id, Math.max(0, vehicleSeatLimit(vehicle) - used));
  }

  const unassigned = await prisma.studentTransportAssignment.findMany({
    where: { tenantId, isActive: true, vehicleId: null },
    include: { pickupPoint: { select: { id: true, name: true } } },
    orderBy: [{ pickupPointId: "asc" }, { createdAt: "asc" }],
  });

  if (unassigned.length === 0) {
    return { message: "No students waiting for a vehicle.", assignments: [], skipped: [] };
  }

  const withSeats = vehicles.filter((vehicle) => remainingByVehicle.get(vehicle.id) > 0);
  if (withSeats.length === 0) {
    return { message: "No vehicles with free seats.", assignments: [], skipped: [] };
  }

  let routeByPickup = new Map();
  if (routesEnabled) {
    const pickupIds = [...new Set(unassigned.map((row) => row.pickupPointId))];
    const stops = await prisma.transportRouteStop.findMany({
      where: { tenantId, pickupPointId: { in: pickupIds } },
      select: { pickupPointId: true, routeId: true },
    });
    routeByPickup = new Map(stops.map((stop) => [stop.pickupPointId, stop.routeId]));
  }

  const vehicleRouteId = (vehicle) => vehicle.routeVehicles?.[0]?.routeId || null;

  const assignments = [];
  const skipped = [];
  const lastVehicleForPoint = new Map();

  for (const row of unassigned) {
    let candidates = withSeats.filter((vehicle) => remainingByVehicle.get(vehicle.id) > 0);

    if (routesEnabled) {
      const routeId = routeByPickup.get(row.pickupPointId);
      if (!routeId) {
        skipped.push({
          assignmentId: row.id,
          pickupPointId: row.pickupPointId,
          pickupPointName: row.pickupPoint?.name || "",
          reason: "pickup_not_on_route",
        });
        continue;
      }
      candidates = candidates.filter((vehicle) => vehicleRouteId(vehicle) === routeId);
    }

    const preferredId = lastVehicleForPoint.get(row.pickupPointId);
    const vehicle =
      (preferredId && remainingByVehicle.get(preferredId) > 0
        ? candidates.find((item) => item.id === preferredId)
        : null) || candidates.find((item) => remainingByVehicle.get(item.id) > 0);

    if (!vehicle) {
      if (routesEnabled) {
        skipped.push({
          assignmentId: row.id,
          pickupPointId: row.pickupPointId,
          pickupPointName: row.pickupPoint?.name || "",
          reason: "no_seats",
        });
        continue;
      }
      break;
    }

    await prisma.studentTransportAssignment.update({
      where: { id: row.id },
      data: { vehicleId: vehicle.id },
    });
    remainingByVehicle.set(vehicle.id, remainingByVehicle.get(vehicle.id) - 1);
    lastVehicleForPoint.set(row.pickupPointId, vehicle.id);
    assignments.push({
      pickupPointId: row.pickupPointId,
      pickupPointName: row.pickupPoint?.name || "",
      vehicleId: vehicle.id,
      vehicleName: vehicle.name,
      studentId: row.id,
    });
  }

  const leftover = unassigned.length - assignments.length;
  const notOnRoute = skipped.filter((row) => row.reason === "pickup_not_on_route").length;
  let message;
  if (!leftover) {
    message = `Auto-assignment completed. ${assignments.length} student(s) assigned to vehicles.`;
  } else if (notOnRoute && notOnRoute === leftover) {
    message = `Assigned ${assignments.length} student(s). ${leftover} still waiting — pickup_not_on_route.`;
  } else if (notOnRoute) {
    message = `Assigned ${assignments.length} student(s). ${leftover} still waiting — ${notOnRoute} pickup_not_on_route, vehicles are full for the rest.`;
  } else {
    message = `Assigned ${assignments.length} student(s). ${leftover} still waiting — vehicles are full.`;
  }

  return { message, assignments, skipped };
}

// ─── Find Nearest Pickup Point ───────────────────────────────────────────────
// Uses the Haversine formula to calculate distance between coordinates.

function haversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

async function findNearestPickupPoint(tenantId, latitude, longitude) {
  const points = await prisma.pickupPoint.findMany({
    where: { tenantId, isActive: true },
    include: {
      _count: { select: { transportAssignments: true } },
    },
  });

  if (points.length === 0) {
    return null;
  }

  let nearest = null;
  let minDistance = Infinity;

  for (const point of points) {
    const distance = haversineDistance(
      latitude,
      longitude,
      point.latitude,
      point.longitude
    );
    if (distance < minDistance) {
      minDistance = distance;
      nearest = {
        ...point,
        distance: Math.round(distance * 1000) / 1000, // distance in km, rounded to 3 decimals
      };
    }
  }

  return nearest;
}

// ─── Check Vehicle Availability ──────────────────────────────────────────────

async function checkVehicleAvailability(tenantId, vehicleId) {
  const vehicle = await prisma.vehicle.findFirst({
    where: { id: vehicleId, tenantId },
    include: { category: { select: { id: true, name: true, occupancy: true } } },
  });

  if (!vehicle) {
    throw new Error("Vehicle not found.");
  }

  const occupancy = vehicleSeatLimit(vehicle);
  const assignedCount = await countActiveOnVehicle(tenantId, vehicleId);
  const availableSeats = occupancy - assignedCount;

  return {
    vehicleId: vehicle.id,
    vehicleName: vehicle.name,
    totalCapacity: occupancy,
    assignedCount,
    availableSeats: Math.max(0, availableSeats),
    isFull: availableSeats <= 0,
  };
}

async function reportVehicleDelay(tenantId, vehicleId, { delayMinutes, remarks } = {}) {
  const vehicle = await prisma.vehicle.findFirst({
    where: { id: vehicleId, tenantId },
    select: { id: true, name: true, registrationNumber: true },
  });
  if (!vehicle) throw new Error("Vehicle not found.");

  const minutes =
    delayMinutes == null || delayMinutes === ""
      ? null
      : Number(delayMinutes);
  if (minutes != null && (!Number.isFinite(minutes) || minutes < 0)) {
    throw new Error("Delay minutes must be a number 0 or greater.");
  }

  const { notifyBusDelayed } = await import("./transport-notifications.js");
  const result = await notifyBusDelayed({
    tenantId,
    vehicleId,
    routeLabel: vehicle.name || vehicle.registrationNumber,
    delayMinutes: minutes,
    remarks: remarks ? String(remarks).trim() : null,
  });

  return {
    vehicleId: vehicle.id,
    vehicleName: vehicle.name,
    fired: Boolean(result?.fired ?? result),
    reason: result?.reason || null,
    notified: result?.userIds?.length || result?.notified || null,
  };
}

async function getMyRoster(tenantId, vehicleIds) {
  const ids = [...new Set((vehicleIds || []).filter(Boolean))];
  if (!ids.length) return [];

  const vehicles = await prisma.vehicle.findMany({
    where: { tenantId, id: { in: ids } },
    include: {
      category: { select: { id: true, name: true, type: true } },
      driverAssignments: {
        where: {
          status: "active",
          OR: [{ endDate: null }, { endDate: { gte: new Date() } }],
        },
        include: {
          driver: { select: { id: true, fullName: true, employeeCode: true, phone: true } },
        },
        orderBy: { isPrimaryDriver: "desc" },
      },
      transportAssignments: {
        where: { isActive: true },
        include: {
          enrollment: {
            select: {
              id: true,
              rollNumber: true,
              student: { select: { id: true, firstName: true, lastName: true } },
              grade: { select: { id: true, gradeName: true } },
              section: { select: { id: true, sectionName: true } },
            },
          },
          pickupPoint: { select: { id: true, name: true, address: true } },
        },
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: { name: "asc" },
  });

  const [trips, routeLinks] = await Promise.all([
    prisma.transportTrip.findMany({
      where: { tenantId, vehicleId: { in: ids }, status: "in_progress" },
    }),
    prisma.transportRouteVehicle.findMany({
      where: { tenantId, vehicleId: { in: ids } },
      include: {
        route: {
          select: {
            id: true,
            name: true,
            pickupDepartAt: true,
            dropDepartAt: true,
            stops: {
              orderBy: { sequence: "asc" },
              select: {
                pickupPointId: true,
                sequence: true,
                pickupArriveAt: true,
                dropArriveAt: true,
                pickupPoint: { select: { name: true } },
              },
            },
          },
        },
      },
    }),
  ]);
  const tripByVehicle = new Map(trips.map((trip) => [trip.vehicleId, trip]));
  const routeByVehicle = new Map(
    routeLinks.map((row) => {
      if (!row.route) return [row.vehicleId, null];
      return [
        row.vehicleId,
        {
          id: row.route.id,
          name: row.route.name,
          pickupDepartAt: row.route.pickupDepartAt ?? null,
          dropDepartAt: row.route.dropDepartAt ?? null,
          stops: (row.route.stops || []).map((stop) => ({
            pickupPointId: stop.pickupPointId,
            name: stop.pickupPoint?.name || "Stop",
            sequence: stop.sequence,
            pickupArriveAt: stop.pickupArriveAt ?? null,
            dropArriveAt: stop.dropArriveAt ?? null,
          })),
        },
      ];
    }),
  );

  return vehicles.map((vehicle) => {
    const trip = tripByVehicle.get(vehicle.id);
    const route = routeByVehicle.get(vehicle.id) || null;
    const stopByPickup = new Map((route?.stops || []).map((stop) => [stop.pickupPointId, stop]));
    return {
      id: vehicle.id,
      name: vehicle.name,
      registrationNumber: vehicle.registrationNumber,
      capacity: vehicle.capacity,
      status: vehicle.status,
      category: vehicle.category,
      drivers: vehicle.driverAssignments.map((row) => ({
        id: row.driver?.id,
        fullName: row.driver?.fullName,
        employeeCode: row.driver?.employeeCode,
        phone: row.driver?.phone,
        isPrimaryDriver: row.isPrimaryDriver,
      })),
      students: vehicle.transportAssignments.map((row) => {
        const stop = row.pickupPoint?.id ? stopByPickup.get(row.pickupPoint.id) : null;
        return {
          assignmentId: row.id,
          enrollmentId: row.enrollmentId,
          studentName: row.enrollment?.student
            ? `${row.enrollment.student.firstName || ""} ${row.enrollment.student.lastName || ""}`.trim()
            : "—",
          rollNumber: row.enrollment?.rollNumber || null,
          gradeName: row.enrollment?.grade?.gradeName || null,
          sectionName: row.enrollment?.section?.sectionName || null,
          pickupPoint: row.pickupPoint?.name || null,
          pickupArriveAt: stop?.pickupArriveAt ?? null,
          dropArriveAt: stop?.dropArriveAt ?? null,
        };
      }),
      currentTrip: trip
        ? {
            id: trip.id,
            status: "in_progress",
            direction: trip.direction || "pickup",
            startedAt: trip.startedAt,
            lastLatitude: trip.lastLatitude,
            lastLongitude: trip.lastLongitude,
            lastPingAt: trip.lastPingAt,
          }
        : null,
      route,
    };
  });
}

// ─── Transport Routes ────────────────────────────────────────────────────────

const routeStopInclude = {
  pickupPoint: {
    select: { id: true, name: true, address: true, latitude: true, longitude: true, isActive: true },
  },
};

const routeVehicleInclude = {
  vehicle: {
    include: { category: { select: { occupancy: true } } },
  },
};

function mapRouteStopOut(row) {
  if (!row) return null;
  return {
    id: row.id,
    tenantId: row.tenantId,
    routeId: row.routeId,
    pickupPointId: row.pickupPointId,
    sequence: row.sequence,
    encodedPolyline: row.encodedPolyline,
    distanceMeters: row.distanceMeters,
    durationSeconds: row.durationSeconds,
    isRoutable: row.isRoutable,
    pickupArriveAt: row.pickupArriveAt ?? null,
    dropArriveAt: row.dropArriveAt ?? null,
    pickupPoint: row.pickupPoint
      ? {
          id: row.pickupPoint.id,
          name: row.pickupPoint.name,
          address: row.pickupPoint.address,
          latitude: row.pickupPoint.latitude,
          longitude: row.pickupPoint.longitude,
          isActive: row.pickupPoint.isActive,
        }
      : null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapRouteVehicleOut(row) {
  if (!row) return null;
  return {
    id: row.id,
    tenantId: row.tenantId,
    routeId: row.routeId,
    vehicleId: row.vehicleId,
    createdAt: row.createdAt,
    vehicle: row.vehicle
      ? {
          id: row.vehicle.id,
          name: row.vehicle.name,
          registrationNumber: row.vehicle.registrationNumber,
          capacity: row.vehicle.capacity,
          status: row.vehicle.status,
          category: row.vehicle.category
            ? { occupancy: row.vehicle.category.occupancy }
            : null,
        }
      : null,
  };
}

function mapRouteOut(row, extras = {}) {
  if (!row) return null;
  return {
    id: row.id,
    tenantId: row.tenantId,
    name: row.name,
    status: row.status,
    startName: row.startName,
    startAddress: row.startAddress,
    startLatitude: row.startLatitude,
    startLongitude: row.startLongitude,
    startPickupPointId: row.startPickupPointId,
    startPickupPoint: row.startPickupPoint
      ? { id: row.startPickupPoint.id, name: row.startPickupPoint.name }
      : null,
    encodedPolyline: row.encodedPolyline,
    distanceMeters: row.distanceMeters,
    durationSeconds: row.durationSeconds,
    pickupDepartAt: row.pickupDepartAt ?? null,
    dropDepartAt: row.dropDepartAt ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    stops: Array.isArray(row.stops) ? row.stops.map(mapRouteStopOut) : undefined,
    vehicles: Array.isArray(row.vehicles) ? row.vehicles.map(mapRouteVehicleOut) : undefined,
    _count: row._count
      ? { stops: row._count.stops, vehicles: row._count.vehicles }
      : null,
    ...extras,
  };
}

function parseRouteCoordinate(value, kind) {
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error(`${kind} is required.`);
  if (kind === "Latitude" && (n < -90 || n > 90)) {
    throw new Error("Latitude must be between -90 and 90.");
  }
  if (kind === "Longitude" && (n < -180 || n > 180)) {
    throw new Error("Longitude must be between -180 and 180.");
  }
  return n;
}

function roundKm(km) {
  return Math.round(km * 1000) / 1000;
}

export function suggestNextStops({ lastLat, lastLng, unusedPoints, take = 3 }) {
  return unusedPoints
    .map((point) => ({
      ...point,
      distanceKm: roundKm(haversineDistance(lastLat, lastLng, point.latitude, point.longitude)),
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, take);
}

export function farStopWarning({ chosenKm, nearestKm }) {
  if (nearestKm == null) return null;
  const extra = chosenKm - nearestKm;
  if (chosenKm >= 2 * nearestKm || extra >= 1) {
    return { nearestKm, chosenKm, extraKm: extra };
  }
  return null;
}

function uniqueRouteError(error, fallback) {
  if (!isUniqueConstraint(error)) return null;
  const target = error.meta?.target;
  const name = Array.isArray(target) ? target.join(",") : String(target || "");
  if (name.includes("uniqueTransportRouteNamePerTenant") || name.includes("name")) {
    return "A route with this name already exists.";
  }
  if (name.includes("uniquePickupPointOnOneRoute") || name.includes("pickupPointId")) {
    return "This pickup point is already on a route.";
  }
  if (name.includes("uniqueVehicleOnOneRoute") || name.includes("vehicleId")) {
    return "This vehicle is already assigned to a route.";
  }
  return fallback;
}

async function assertStartPickupUsable(tenantId, startPickupPointId, routeId) {
  if (!startPickupPointId) return;
  const pickup = await prisma.pickupPoint.findFirst({
    where: { id: startPickupPointId, tenantId },
    select: { id: true },
  });
  if (!pickup) throw new Error("Start pickup point not found.");

  const stop = await prisma.transportRouteStop.findFirst({
    where: { tenantId, pickupPointId: startPickupPointId },
    include: { route: { select: { id: true, name: true } } },
  });
  if (stop && stop.routeId !== routeId) {
    throw new Error(`That pickup is already a stop on ${stop.route?.name || "another route"}.`);
  }
}

function lastVertex(route) {
  const stops = [...(route.stops || [])].sort((a, b) => a.sequence - b.sequence);
  const last = stops[stops.length - 1];
  if (last?.pickupPoint) {
    return {
      latitude: last.pickupPoint.latitude,
      longitude: last.pickupPoint.longitude,
      from: "stop",
    };
  }
  return {
    latitude: route.startLatitude,
    longitude: route.startLongitude,
    from: "start",
  };
}

async function unusedActivePickupPoints(tenantId) {
  return prisma.pickupPoint.findMany({
    where: { tenantId, isActive: true, routeStops: { none: {} } },
    select: {
      id: true,
      name: true,
      address: true,
      latitude: true,
      longitude: true,
    },
    orderBy: { name: "asc" },
  });
}

function farWarningPayload(origin, chosen, unusedPoints) {
  const others = unusedPoints.filter((point) => point.id !== chosen.id);
  const nearest = others.length
    ? suggestNextStops({
        lastLat: origin.latitude,
        lastLng: origin.longitude,
        unusedPoints: others,
        take: 1,
      })[0]
    : null;
  const chosenKm = roundKm(
    haversineDistance(origin.latitude, origin.longitude, chosen.latitude, chosen.longitude),
  );
  const warning = farStopWarning({
    chosenKm,
    nearestKm: nearest ? nearest.distanceKm : null,
  });
  if (!warning || !nearest) return null;
  return { nearerName: nearest.name, nearerKm: warning.nearestKm, chosenKm: warning.chosenKm };
}

async function refreshRouteTotals(routeId, tenantId) {
  const hops = await prisma.transportRouteStop.findMany({
    where: { tenantId, routeId },
    select: { distanceMeters: true, durationSeconds: true },
  });
  const distanceMeters = hops.reduce((sum, hop) => sum + (hop.distanceMeters || 0), 0);
  const durationSeconds = hops.reduce((sum, hop) => sum + (hop.durationSeconds || 0), 0);
  await prisma.transportRoute.update({
    where: { id: routeId },
    data: {
      encodedPolyline: null,
      distanceMeters: hops.length ? distanceMeters : null,
      durationSeconds: hops.length ? durationSeconds : null,
    },
  });
}

async function loadRouteOrThrow(id, tenantId, { withStops = false, withVehicles = false } = {}) {
  const route = await prisma.transportRoute.findFirst({
    where: { id, tenantId },
    include: {
      startPickupPoint: { select: { id: true, name: true } },
      ...(withStops
        ? { stops: { orderBy: { sequence: "asc" }, include: routeStopInclude } }
        : {}),
      ...(withVehicles ? { vehicles: { include: routeVehicleInclude } } : {}),
    },
  });
  if (!route) throw new Error("Route not found.");
  return route;
}

async function createRoute(data, tenantId) {
  const name = String(data?.name || "").trim();
  const startName = String(data?.startName || "").trim();
  if (!name) throw new Error("Route name is required.");
  if (!startName) throw new Error("Start name is required.");

  const startLatitude = parseRouteCoordinate(data.startLatitude ?? data.startLat, "Latitude");
  const startLongitude = parseRouteCoordinate(data.startLongitude ?? data.startLng, "Longitude");
  const startPickupPointId = data.startPickupPointId || null;
  const status = data.status ? String(data.status).toLowerCase() : "draft";
  if (!VALID_ROUTE_STATUSES.includes(status)) {
    throw new Error("Invalid route status.");
  }

  await assertStartPickupUsable(tenantId, startPickupPointId, null);

  try {
    const route = await prisma.transportRoute.create({
      data: {
        tenantId,
        name,
        status,
        startName,
        startAddress: data.startAddress || null,
        startLatitude,
        startLongitude,
        startPickupPointId,
      },
      include: {
        startPickupPoint: { select: { id: true, name: true } },
        _count: { select: { stops: true, vehicles: true } },
      },
    });
    return mapRouteOut(route);
  } catch (error) {
    throw new Error(uniqueRouteError(error, "Failed to create route.") || error.message);
  }
}

async function getAllRoutes(tenantId, filters = {}) {
  const where = { tenantId };
  if (filters.search) {
    where.name = { contains: filters.search, mode: "insensitive" };
  }
  if (filters.status) {
    where.status = String(filters.status).toLowerCase();
  }
  const routes = await prisma.transportRoute.findMany({
    where,
    include: { _count: { select: { stops: true, vehicles: true } } },
    orderBy: { name: "asc" },
  });
  return routes.map((row) => mapRouteOut(row));
}

async function computeRouteDemand(tenantId, route) {
  const pickupPointIds = (route.stops || []).map((stop) => stop.pickupPointId);
  const activeStudents = pickupPointIds.length
    ? await prisma.studentTransportAssignment.count({
        where: { tenantId, isActive: true, pickupPointId: { in: pickupPointIds } },
      })
    : 0;
  const attachedSeats = (route.vehicles || []).reduce(
    (sum, row) => sum + vehicleSeatLimit(row.vehicle),
    0,
  );
  return {
    activeStudents,
    attachedSeats,
    demandBuses: attachedSeats > 0 ? Math.ceil(activeStudents / attachedSeats) : 0,
  };
}

async function getRouteById(id, tenantId) {
  const route = await prisma.transportRoute.findFirst({
    where: { id, tenantId },
    include: {
      startPickupPoint: { select: { id: true, name: true } },
      stops: { orderBy: { sequence: "asc" }, include: routeStopInclude },
      vehicles: { include: routeVehicleInclude },
      _count: { select: { stops: true, vehicles: true } },
    },
  });
  if (!route) return null;
  const demand = await computeRouteDemand(tenantId, route);
  return mapRouteOut(route, { demand });
}

async function updateRoute(id, data, tenantId) {
  const existing = await loadRouteOrThrow(id, tenantId, { withStops: true });
  const payload = {};

  if (data.name !== undefined) {
    const name = String(data.name || "").trim();
    if (!name) throw new Error("Route name is required.");
    payload.name = name;
  }
  if (data.status !== undefined) {
    const status = String(data.status).toLowerCase();
    if (!VALID_ROUTE_STATUSES.includes(status)) {
      throw new Error("Invalid route status.");
    }
    payload.status = status;
  }
  if (data.startName !== undefined) {
    const startName = String(data.startName || "").trim();
    if (!startName) throw new Error("Start name is required.");
    payload.startName = startName;
  }
  if (data.startAddress !== undefined) payload.startAddress = data.startAddress || null;
  if (data.startLatitude !== undefined || data.startLat !== undefined) {
    payload.startLatitude = parseRouteCoordinate(data.startLatitude ?? data.startLat, "Latitude");
  }
  if (data.startLongitude !== undefined || data.startLng !== undefined) {
    payload.startLongitude = parseRouteCoordinate(data.startLongitude ?? data.startLng, "Longitude");
  }
  if (data.startPickupPointId !== undefined) {
    payload.startPickupPointId = data.startPickupPointId || null;
    await assertStartPickupUsable(tenantId, payload.startPickupPointId, id);
  }
  if (data.pickupDepartAt !== undefined) {
    payload.pickupDepartAt = parseClockMinutes(data.pickupDepartAt, "Pickup departure");
  }
  if (data.dropDepartAt !== undefined) {
    payload.dropDepartAt = parseClockMinutes(data.dropDepartAt, "Drop departure");
  }

  const stopTimeUpdates = Array.isArray(data.stops)
    ? data.stops.map((row, index) => {
        if (!row?.id) throw new Error(`Stop ${index + 1} is missing an id.`);
        return {
          id: String(row.id),
          pickupArriveAt:
            row.pickupArriveAt !== undefined
              ? parseClockMinutes(row.pickupArriveAt, "Pickup arrival")
              : undefined,
          dropArriveAt:
            row.dropArriveAt !== undefined
              ? parseClockMinutes(row.dropArriveAt, "Drop arrival")
              : undefined,
        };
      })
    : null;

  if (stopTimeUpdates) {
    const existingById = new Map((existing.stops || []).map((stop) => [stop.id, stop]));
    for (const row of stopTimeUpdates) {
      if (!existingById.has(row.id)) {
        throw new Error("One of the stops does not belong to this route.");
      }
    }
    const merged = [...(existing.stops || [])]
      .sort((a, b) => a.sequence - b.sequence)
      .map((stop) => {
        const patch = stopTimeUpdates.find((row) => row.id === stop.id);
        return {
          id: stop.id,
          sequence: stop.sequence,
          pickupArriveAt:
            patch && patch.pickupArriveAt !== undefined ? patch.pickupArriveAt : stop.pickupArriveAt,
          dropArriveAt:
            patch && patch.dropArriveAt !== undefined ? patch.dropArriveAt : stop.dropArriveAt,
        };
      });
    assertPickupTimesInOrder(merged);
    assertDropTimesInOrder(merged);

    const pickupDepart =
      payload.pickupDepartAt !== undefined ? payload.pickupDepartAt : existing.pickupDepartAt;
    const firstPickup = merged.find((stop) => stop.pickupArriveAt != null)?.pickupArriveAt;
    if (pickupDepart != null && firstPickup != null && pickupDepart > firstPickup) {
      throw new Error("Pickup departure cannot be after the first stop arrival.");
    }

    const dropDepart = payload.dropDepartAt !== undefined ? payload.dropDepartAt : existing.dropDepartAt;
    const firstDrop = [...merged].reverse().find((stop) => stop.dropArriveAt != null)?.dropArriveAt;
    if (dropDepart != null && firstDrop != null && dropDepart > firstDrop) {
      throw new Error("Drop departure cannot be after the first drop-off arrival.");
    }
  }

  const startMoved =
    (payload.startLatitude !== undefined && payload.startLatitude !== existing.startLatitude) ||
    (payload.startLongitude !== undefined && payload.startLongitude !== existing.startLongitude);

  try {
    if (startMoved) {
      const firstStop = [...existing.stops].sort((a, b) => a.sequence - b.sequence)[0];
      if (firstStop) {
        await prisma.transportRouteStop.update({
          where: { id: firstStop.id },
          data: {
            encodedPolyline: null,
            distanceMeters: null,
            durationSeconds: null,
          },
        });
      }
      payload.encodedPolyline = null;
    }

    await prisma.$transaction(async (tx) => {
      if (Object.keys(payload).length) {
        await tx.transportRoute.update({
          where: { id },
          data: payload,
        });
      }
      if (stopTimeUpdates) {
        for (const row of stopTimeUpdates) {
          const data = {};
          if (row.pickupArriveAt !== undefined) data.pickupArriveAt = row.pickupArriveAt;
          if (row.dropArriveAt !== undefined) data.dropArriveAt = row.dropArriveAt;
          if (Object.keys(data).length) {
            await tx.transportRouteStop.update({
              where: { id: row.id },
              data,
            });
          }
        }
      }
    });
    return getRouteById(id, tenantId);
  } catch (error) {
    throw new Error(uniqueRouteError(error, "Failed to update route.") || error.message);
  }
}

async function deleteRoute(id, tenantId) {
  await loadRouteOrThrow(id, tenantId);

  const inProgress = await prisma.transportTrip.findFirst({
    where: { tenantId, routeId: id, status: "in_progress" },
    select: { id: true },
  });
  if (inProgress) {
    throw new Error("Cannot delete a route with a trip in progress.");
  }

  await prisma.transportRoute.delete({ where: { id } });
  return { id };
}

async function getRouteSuggestions(id, tenantId) {
  const route = await loadRouteOrThrow(id, tenantId, { withStops: true });
  const origin = lastVertex(route);
  const unused = await unusedActivePickupPoints(tenantId);
  return suggestNextStops({
    lastLat: origin.latitude,
    lastLng: origin.longitude,
    unusedPoints: unused,
    take: 3,
  }).map((point) => ({
    id: point.id,
    name: point.name,
    address: point.address,
    latitude: point.latitude,
    longitude: point.longitude,
    distanceKm: point.distanceKm,
  }));
}

async function loadHopContext(routeId, tenantId, pickupPointId) {
  if (!pickupPointId) throw new Error("Pickup point is required.");
  const route = await loadRouteOrThrow(routeId, tenantId, { withStops: true });
  const pickup = await prisma.pickupPoint.findFirst({
    where: { id: pickupPointId, tenantId },
    select: { id: true, name: true, address: true, latitude: true, longitude: true, isActive: true },
  });
  if (!pickup) throw new Error("Pickup point not found.");

  const existing = await prisma.transportRouteStop.findFirst({
    where: { tenantId, pickupPointId },
    include: { route: { select: { id: true, name: true } } },
  });
  if (existing) {
    const routeName = existing.route?.name || "another route";
    throw new Error(
      existing.routeId === routeId
        ? "This pickup point is already a stop on this route."
        : `This pickup point is already on ${routeName}.`,
    );
  }

  const origin = lastVertex(route);
  const unused = await unusedActivePickupPoints(tenantId);
  return { route, pickup, origin, unused };
}

async function computeHopForRoute(routeId, tenantId, pickup, origin) {
  const started = Date.now();
  const hop = await computeDriveHop({
    origin: { latitude: origin.latitude, longitude: origin.longitude },
    destination: { latitude: pickup.latitude, longitude: pickup.longitude },
  });
  logger.info("transport.routes.compute_hop", {
    tenantId,
    routeId,
    from: origin.from,
    toPickupPointId: pickup.id,
    ok: hop.ok,
    distanceMeters: hop.distanceMeters,
    durationMs: Date.now() - started,
    googleStatus: hop.error,
  });
  return hop;
}

async function previewHop(id, data, tenantId) {
  const { pickup, origin, unused } = await loadHopContext(id, tenantId, data?.pickupPointId);
  const hop = await computeHopForRoute(id, tenantId, pickup, origin);
  const warning = farWarningPayload(origin, pickup, unused);
  if (!hop.ok) {
    return {
      ok: false,
      encodedPolyline: null,
      distanceMeters: null,
      durationSeconds: null,
      warning,
      error: hop.error || "NO_ROUTE",
    };
  }
  return {
    ok: true,
    encodedPolyline: hop.encodedPolyline,
    distanceMeters: hop.distanceMeters,
    durationSeconds: hop.durationSeconds,
    warning,
    error: null,
  };
}

async function addStop(id, data, tenantId) {
  const { pickup, origin, unused } = await loadHopContext(id, tenantId, data?.pickupPointId);
  const hop = await computeHopForRoute(id, tenantId, pickup, origin);
  const warning = farWarningPayload(origin, pickup, unused);
  const maxSeq = await prisma.transportRouteStop.aggregate({
    where: { tenantId, routeId: id },
    _max: { sequence: true },
  });

  try {
    const stop = await prisma.transportRouteStop.create({
      data: {
        tenantId,
        routeId: id,
        pickupPointId: pickup.id,
        sequence: (maxSeq._max.sequence || 0) + 1,
        encodedPolyline: hop.ok ? hop.encodedPolyline : null,
        distanceMeters: hop.ok ? hop.distanceMeters : null,
        durationSeconds: hop.ok ? hop.durationSeconds : null,
        isRoutable: Boolean(hop.ok),
      },
      include: routeStopInclude,
    });
    await refreshRouteTotals(id, tenantId);
    return { ...mapRouteStopOut(stop), warning };
  } catch (error) {
    throw new Error(uniqueRouteError(error, "Failed to add stop.") || error.message);
  }
}

async function removeStop(routeId, stopId, tenantId) {
  const stop = await prisma.transportRouteStop.findFirst({
    where: { id: stopId, routeId, tenantId },
  });
  if (!stop) throw new Error("Stop not found.");

  await prisma.$transaction(async (tx) => {
    await tx.transportRouteStop.delete({ where: { id: stopId } });
    const remaining = await tx.transportRouteStop.findMany({
      where: { tenantId, routeId },
      orderBy: { sequence: "asc" },
    });
    for (let i = 0; i < remaining.length; i += 1) {
      await tx.transportRouteStop.update({
        where: { id: remaining[i].id },
        data: { sequence: -(i + 1) },
      });
    }
    for (let i = 0; i < remaining.length; i += 1) {
      const dropHop = remaining[i].sequence === stop.sequence + 1;
      await tx.transportRouteStop.update({
        where: { id: remaining[i].id },
        data: {
          sequence: i + 1,
          ...(dropHop
            ? { encodedPolyline: null, distanceMeters: null, durationSeconds: null }
            : {}),
        },
      });
    }
    await tx.transportRoute.update({
      where: { id: routeId },
      data: { encodedPolyline: null, distanceMeters: null, durationSeconds: null },
    });
  });

  await refreshRouteTotals(routeId, tenantId);
  return { id: stopId };
}

async function attachVehicle(routeId, data, tenantId) {
  await loadRouteOrThrow(routeId, tenantId);
  const vehicleId = data?.vehicleId;
  if (!vehicleId) throw new Error("Vehicle is required.");

  const vehicle = await prisma.vehicle.findFirst({
    where: { id: vehicleId, tenantId },
    select: { id: true },
  });
  if (!vehicle) throw new Error("Vehicle not found.");

  const existing = await prisma.transportRouteVehicle.findFirst({
    where: { tenantId, vehicleId },
    include: { route: { select: { id: true, name: true } } },
  });
  if (existing) {
    if (existing.routeId === routeId) {
      throw new Error("This vehicle is already on this route.");
    }
    throw new Error(`This vehicle is already assigned to ${existing.route?.name || "another route"}.`);
  }

  try {
    const row = await prisma.transportRouteVehicle.create({
      data: { tenantId, routeId, vehicleId },
      include: routeVehicleInclude,
    });
    return mapRouteVehicleOut(row);
  } catch (error) {
    throw new Error(uniqueRouteError(error, "Failed to attach vehicle.") || error.message);
  }
}

async function detachVehicle(routeId, vehicleId, tenantId) {
  const row = await prisma.transportRouteVehicle.findFirst({
    where: { tenantId, routeId, vehicleId },
  });
  if (!row) throw new Error("Vehicle is not on this route.");

  const inProgress = await prisma.transportTrip.findFirst({
    where: { tenantId, vehicleId, status: "in_progress" },
    select: { id: true },
  });
  if (inProgress) {
    throw new Error("Cannot detach a vehicle with a trip in progress.");
  }

  await prisma.transportRouteVehicle.delete({ where: { id: row.id } });
  return { id: row.id, vehicleId };
}

export default {
  // Vehicle Categories
  createVehicleCategory,
  getVehicleCategoryById,
  getAllVehicleCategories,
  updateVehicleCategory,
  deleteVehicleCategory,

  // Vehicles
  createVehicle,
  getVehicleById,
  getAllVehicles,
  updateVehicle,
  deleteVehicle,

  // Driver Assignments
  createDriverAssignment,
  getDriverAssignmentById,
  getAllDriverAssignments,
  updateDriverAssignment,
  deleteDriverAssignment,
  getDrivers,

  // Pickup Points
  createPickupPoint,
  getPickupPointById,
  getAllPickupPoints,
  updatePickupPoint,
  deletePickupPoint,
  createPickupArea,
  getAllPickupAreas,
  updatePickupArea,
  deletePickupArea,
  assignPickupPointsToArea,
  getTransportFeeChart: TransportFee.getTransportFeeChart,
  saveTransportFeeChart: TransportFee.saveTransportFeeChart,
  previewTransportFee: TransportFee.previewTransportFee,

  // Transport Assignments
  createTransportAssignment,
  getTransportAssignmentById,
  getAllTransportAssignments,
  updateTransportAssignment,
  deleteTransportAssignment,

  // Smart Features
  autoAssignVehicles,
  findNearestPickupPoint,
  checkVehicleAvailability,
  reportVehicleDelay,
  getMyRoster,

  // Routes
  createRoute,
  getAllRoutes,
  getRouteById,
  updateRoute,
  deleteRoute,
  getRouteSuggestions,
  previewHop,
  addStop,
  removeStop,
  attachVehicle,
  detachVehicle,
};
