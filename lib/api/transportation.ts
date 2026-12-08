import { apiClient } from "./client"

// ─── Types ───────────────────────────────────────────────────────────────────

export interface VehicleCategory {
  id: string;
  tenantId: string;
  name: string;
  type: string;
  occupancy: number;
  amenities: string | null;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: { vehicles: number } | null;
}

export interface Vehicle {
  id: string;
  tenantId: string;
  categoryId: string;
  category: { id: string; name: string; type: string } | null;
  name: string;
  registrationNumber: string | null;
  capacity: number;
  description: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
  _count?: { driverAssignments: number; transportAssignments: number } | null;
  samePlateDuties?: Array<{ id: string; name: string }>;
}

export interface DriverAssignment {
  id: string;
  tenantId: string;
  vehicleId: string;
  vehicle: { id: string; name: string; registrationNumber: string } | null;
  driverId: string;
  driver: { id: string; fullName: string; employeeCode: string } | null;
  isPrimaryDriver: boolean;
  assignedDate: string;
  endDate: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface PickupArea {
  id: string;
  tenantId: string;
  name: string;
  latitude: number;
  longitude: number;
  distanceLabel?: string;
  createdAt?: string;
  updatedAt?: string;
  _count?: { pickupPoints: number } | null;
}

export interface TransportFeeRate {
  areaId: string;
  categoryId: string;
  annualAmount: number;
}

export interface TransportFeeChart {
  areas: Array<{
    id: string;
    name: string;
    distanceLabel: string;
    pickupPointCount: number;
  }>;
  categories: Array<{ id: string; name: string; type: string }>;
  rates: TransportFeeRate[];
}

export interface TransportFeePreview {
  area: { id: string; name: string; distanceLabel?: string } | null;
  category: { id: string; name: string; type?: string } | null;
  pickupPoint?: { id: string; name: string } | null;
  amount: number | null;
  reason: "no_area" | "no_category" | "no_rate" | null;
  currentAmount?: number;
  paid?: number;
  studentFeeId?: string | null;
  willChange?: boolean;
  applied?: boolean;
  previousAmount?: number;
  newAmount?: number;
  balance?: number;
  applyError?: string;
}

export type PickupAreaInput = {
  name: string;
  latitude: number;
  longitude: number;
};

export interface PickupPoint {
  id: string;
  tenantId: string;
  name: string;
  address: string | null;
  latitude: number;
  longitude: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  areaId?: string | null;
  area?: { id: string; name: string; distanceLabel?: string } | null;
  route?: { id: string; name: string } | null;
  _count?: { transportAssignments: number } | null;
}

export interface TransportAssignment {
  id: string;
  tenantId: string;
  enrollmentId: string;
  assignmentId?: string | null;
  assignmentStatus?: "assigned" | "unassigned";
  rollNumber?: string | null;
  enrollment: {
    id: string;
    rollNumber?: string | null;
    student: { id: string; firstName: string; lastName: string } | null;
    grade: { id: string; gradeName: string; courseId?: string } | null;
    section: { id: string; sectionName: string } | null;
  } | null;
  pickupPointId: string | null;
  pickupPoint: {
    id: string
    name: string
    latitude: number
    longitude: number
    areaId?: string | null
    area?: { id: string; name: string; distanceLabel?: string } | null
  } | null;
  vehicleId: string | null;
  vehicle: { id: string; name: string; registrationNumber: string } | null;
  categoryId: string | null;
  category: { id: string; name: string; type: string } | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  transportFee?: TransportFeePreview;
}

export interface TransportDriver {
  id: string;
  fullName: string;
  employeeCode: string | null;
  phone: string | null;
}

export interface VehicleAvailability {
  vehicleId: string;
  vehicleName: string;
  totalCapacity: number;
  assignedCount: number;
  availableSeats: number;
  isFull: boolean;
}

export interface NearestPickupPoint extends PickupPoint {
  distance: number;
}

export interface AutoAssignResult {
  message: string;
  assignments: Array<{
    pickupPointId: string;
    pickupPointName: string;
    vehicleId: string;
    vehicleName: string;
    studentId: string;
  }>;
  skipped?: Array<{
    assignmentId: string;
    pickupPointId: string;
    pickupPointName: string;
    reason: "pickup_not_on_route" | "no_seats" | string;
  }>;
}

export type TransportRouteStatus = "draft" | "active" | "inactive";

export interface FarStopWarning {
  nearerName: string;
  nearerKm: number;
  chosenKm: number;
}

export interface TransportRouteStop {
  id: string;
  tenantId: string;
  routeId: string;
  pickupPointId: string;
  sequence: number;
  encodedPolyline: string | null;
  distanceMeters: number | null;
  durationSeconds: number | null;
  isRoutable: boolean;
  pickupArriveAt: number | null;
  dropArriveAt: number | null;
  pickupPoint: {
    id: string;
    name: string;
    address: string | null;
    latitude: number;
    longitude: number;
    isActive: boolean;
  } | null;
  createdAt?: string;
  updatedAt?: string;
  warning?: FarStopWarning | null;
}

export interface TransportRouteVehicle {
  id: string;
  tenantId: string;
  routeId: string;
  vehicleId: string;
  createdAt?: string;
  vehicle: {
    id: string;
    name: string;
    registrationNumber: string | null;
    capacity: number;
    status: string;
    category?: { occupancy: number } | null;
  } | null;
}

export interface TransportRouteDemand {
  activeStudents: number;
  attachedSeats: number;
  demandBuses: number;
}

export interface TransportRoute {
  id: string;
  tenantId: string;
  name: string;
  status: TransportRouteStatus | string;
  startName: string;
  startAddress: string | null;
  startLatitude: number;
  startLongitude: number;
  startPickupPointId: string | null;
  startPickupPoint?: { id: string; name: string } | null;
  encodedPolyline: string | null;
  distanceMeters: number | null;
  durationSeconds: number | null;
  pickupDepartAt?: number | null;
  dropDepartAt?: number | null;
  createdAt: string;
  updatedAt: string;
  stops?: TransportRouteStop[];
  vehicles?: TransportRouteVehicle[];
  demand?: TransportRouteDemand;
  _count?: { stops: number; vehicles: number } | null;
}

export interface RouteStopSuggestion {
  id: string;
  name: string;
  address: string | null;
  latitude: number;
  longitude: number;
  distanceKm: number;
}

export interface PreviewHopResult {
  ok: boolean;
  encodedPolyline: string | null;
  distanceMeters: number | null;
  durationSeconds: number | null;
  warning: FarStopWarning | null;
  error?: string | null;
}

export interface CreateTransportRouteInput {
  name: string;
  startName: string;
  startAddress?: string | null;
  startLatitude: number;
  startLongitude: number;
  startPickupPointId?: string | null;
  status?: TransportRouteStatus | string;
}

export interface UpdateTransportRouteInput {
  name?: string;
  status?: TransportRouteStatus | string;
  startName?: string;
  startAddress?: string | null;
  startLatitude?: number;
  startLongitude?: number;
  startPickupPointId?: string | null;
  pickupDepartAt?: number | null;
  dropDepartAt?: number | null;
  stops?: Array<{
    id: string;
    pickupArriveAt?: number | null;
    dropArriveAt?: number | null;
  }>;
}

// ─── Vehicle Categories ──────────────────────────────────────────────────────

export const getVehicleCategories = async (params?: Record<string, string>) => {
  const searchParams = new URLSearchParams(params || {});
  const query = searchParams.toString();
  return apiClient.get<{ status: string; data: { columns: any[]; rows: VehicleCategory[] }; message: string }>(
    `/transportation/vehicle-categories${query ? `?${query}` : ""}`
  );
};

export const getVehicleCategory = async (id: string) => {
  return apiClient.get<{ status: string; data: VehicleCategory; message: string }>(`/transportation/vehicle-categories/${id}`);
};

export const createVehicleCategory = async (data: Partial<VehicleCategory>) => {
  return apiClient.post<{ status: string; data: VehicleCategory; message: string }>("/transportation/vehicle-categories", data);
};

export const updateVehicleCategory = async (id: string, data: Partial<VehicleCategory>) => {
  return apiClient.put<{ status: string; data: VehicleCategory; message: string }>(`/transportation/vehicle-categories/${id}`, data);
};

export const deleteVehicleCategory = async (id: string) => {
  return apiClient.delete<{ status: string; data: null; message: string }>(`/transportation/vehicle-categories/${id}`);
};

// ─── Vehicles ────────────────────────────────────────────────────────────────

export const getVehicles = async (params?: Record<string, string>) => {
  const searchParams = new URLSearchParams(params || {});
  const query = searchParams.toString();
  return apiClient.get<{ status: string; data: { columns: any[]; rows: Vehicle[] }; message: string }>(
    `/transportation/vehicles${query ? `?${query}` : ""}`
  );
};

export const getVehicle = async (id: string) => {
  return apiClient.get<{ status: string; data: Vehicle; message: string }>(`/transportation/vehicles/${id}`);
};

export const createVehicle = async (data: Partial<Vehicle>) => {
  return apiClient.post<{ status: string; data: Vehicle; message: string }>("/transportation/vehicles", data);
};

export const updateVehicle = async (id: string, data: Partial<Vehicle>) => {
  return apiClient.put<{ status: string; data: Vehicle; message: string }>(`/transportation/vehicles/${id}`, data);
};

export const deleteVehicle = async (id: string) => {
  return apiClient.delete<{ status: string; data: null; message: string }>(`/transportation/vehicles/${id}`);
};

// ─── Driver Assignments ──────────────────────────────────────────────────────

export const getDriverAssignments = async (params?: Record<string, string>) => {
  const searchParams = new URLSearchParams(params || {});
  const query = searchParams.toString();
  return apiClient.get<{ status: string; data: { columns: any[]; rows: DriverAssignment[] }; message: string }>(
    `/transportation/driver-assignments${query ? `?${query}` : ""}`
  );
};

export const getDriverAssignment = async (id: string) => {
  return apiClient.get<{ status: string; data: DriverAssignment; message: string }>(`/transportation/driver-assignments/${id}`);
};

export const createDriverAssignment = async (data: Partial<DriverAssignment>) => {
  return apiClient.post<{ status: string; data: DriverAssignment; message: string }>("/transportation/driver-assignments", data);
};

export const updateDriverAssignment = async (id: string, data: Partial<DriverAssignment>) => {
  return apiClient.put<{ status: string; data: DriverAssignment; message: string }>(`/transportation/driver-assignments/${id}`, data);
};

export const deleteDriverAssignment = async (id: string) => {
  return apiClient.delete<{ status: string; data: null; message: string }>(`/transportation/driver-assignments/${id}`);
};

// ─── Pickup Points ───────────────────────────────────────────────────────────

export const getPickupPoints = async (params?: Record<string, string>) => {
  const searchParams = new URLSearchParams(params || {});
  const query = searchParams.toString();
  return apiClient.get<{ status: string; data: { columns: any[]; rows: PickupPoint[] }; message: string }>(
    `/transportation/pickup-points${query ? `?${query}` : ""}`
  );
};

export const getPickupPoint = async (id: string) => {
  return apiClient.get<{ status: string; data: PickupPoint; message: string }>(`/transportation/pickup-points/${id}`);
};

export const createPickupPoint = async (data: Partial<PickupPoint>) => {
  return apiClient.post<{ status: string; data: PickupPoint; message: string }>("/transportation/pickup-points", data);
};

export const updatePickupPoint = async (id: string, data: Partial<PickupPoint>) => {
  return apiClient.put<{ status: string; data: PickupPoint; message: string }>(`/transportation/pickup-points/${id}`, data);
};

export const deletePickupPoint = async (id: string) => {
  return apiClient.delete<{ status: string; data: null; message: string }>(`/transportation/pickup-points/${id}`);
};

export const getPickupAreas = async () => {
  return apiClient.get<{ status: string; data: PickupArea[]; message: string }>("/transportation/pickup-areas");
};

export const createPickupArea = async (data: PickupAreaInput) => {
  return apiClient.post<{ status: string; data: PickupArea; message: string }>("/transportation/pickup-areas", data);
};

export const updatePickupArea = async (id: string, data: Partial<PickupAreaInput>) => {
  return apiClient.put<{ status: string; data: PickupArea; message: string }>(`/transportation/pickup-areas/${id}`, data);
};

export const deletePickupArea = async (id: string) => {
  return apiClient.delete<{ status: string; data: null; message: string }>(`/transportation/pickup-areas/${id}`);
};

export const assignPickupPointsToArea = async (id: string, pickupPointIds: string[]) => {
  return apiClient.post<{ status: string; data: PickupPoint[]; message: string }>(
    `/transportation/pickup-areas/${id}/points`,
    { pickupPointIds },
  );
};

// ─── Transport Assignments ───────────────────────────────────────────────────

export const getTransportFeeChart = async () => {
  return apiClient.get<{ status: string; data: TransportFeeChart; message: string }>(
    "/transportation/fee-rates",
  );
};

export const saveTransportFeeChart = async (data: {
  areas?: Array<{ id: string; distanceLabel?: string }>;
  rates?: Array<{ areaId: string; categoryId: string; annualAmount: number | string | null }>;
}) => {
  return apiClient.put<{ status: string; data: TransportFeeChart; message: string }>(
    "/transportation/fee-rates",
    data,
  );
};

export const previewTransportFee = async (params: {
  pickupPointId?: string;
  vehicleId?: string;
  categoryId?: string;
  enrollmentId?: string;
}) => {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value) searchParams.set(key, value);
  });
  const query = searchParams.toString();
  return apiClient.get<{ status: string; data: TransportFeePreview; message: string }>(
    `/transportation/fee-rates/preview${query ? `?${query}` : ""}`,
  );
};

export const getTransportAssignments = async (params?: Record<string, string>) => {
  const searchParams = new URLSearchParams(params || {});
  const query = searchParams.toString();
  return apiClient.get<{ status: string; data: { columns: any[]; rows: TransportAssignment[] }; message: string }>(
    `/transportation/assignments${query ? `?${query}` : ""}`
  );
};

export const getTransportAssignment = async (id: string) => {
  return apiClient.get<{ status: string; data: TransportAssignment; message: string }>(`/transportation/assignments/${id}`);
};

export const createTransportAssignment = async (
  data: Partial<TransportAssignment> & { applyTransportFee?: boolean },
) => {
  return apiClient.post<{ status: string; data: TransportAssignment; message: string }>("/transportation/assignments", data);
};

export const updateTransportAssignment = async (
  id: string,
  data: Partial<TransportAssignment> & { applyTransportFee?: boolean },
) => {
  return apiClient.put<{ status: string; data: TransportAssignment; message: string }>(`/transportation/assignments/${id}`, data);
};

export const deleteTransportAssignment = async (id: string) => {
  return apiClient.delete<{ status: string; data: null; message: string }>(`/transportation/assignments/${id}`);
};

// ─── Smart Features ──────────────────────────────────────────────────────────

export const getTransportDrivers = async () => {
  return apiClient.get<{ status: string; data: TransportDriver[]; message: string }>(
    "/transportation/drivers",
  );
};

export const autoAssignVehicles = async () => {
  return apiClient.post<{ status: string; data: AutoAssignResult; message: string }>("/transportation/auto-assign");
};

export const findNearestPickupPoint = async (latitude: number, longitude: number) => {
  return apiClient.get<{ status: string; data: NearestPickupPoint; message: string }>(
    `/transportation/nearest-pickup-point?latitude=${latitude}&longitude=${longitude}`
  );
};

export const checkVehicleAvailability = async (vehicleId: string) => {
  return apiClient.get<{ status: string; data: VehicleAvailability; message: string }>(
    `/transportation/vehicles/${vehicleId}/availability`
  );
};

export const reportVehicleDelay = (vehicleId: string, data: { delayMinutes?: number | null; remarks?: string | null }) =>
  apiClient.post<{ status: string; data: { vehicleId: string; vehicleName: string; fired: boolean }; message: string }>(
    `/transportation/vehicles/${vehicleId}/delay`,
    data,
  );

export interface TransportRosterStudent {
  assignmentId: string;
  enrollmentId: string;
  studentName: string;
  rollNumber: string | null;
  gradeName: string | null;
  sectionName: string | null;
  pickupPoint: string | null;
  pickupArriveAt?: number | null;
  dropArriveAt?: number | null;
}

export interface TransportCurrentTrip {
  id: string;
  status: "in_progress" | "ended" | string;
  direction?: "pickup" | "drop" | string;
  startedAt: string;
  lastLatitude: number | null;
  lastLongitude: number | null;
  lastPingAt: string | null;
  encodedPolyline?: string | null;
  signal?: "live" | "lost" | "none";
}

export interface TransportRouteTimetableStop {
  pickupPointId: string;
  name: string;
  sequence: number;
  pickupArriveAt: number | null;
  dropArriveAt: number | null;
}

export interface TransportRosterVehicle {
  id: string;
  name: string;
  registrationNumber: string | null;
  capacity: number;
  status: string;
  category: { id: string; name: string; type: string } | null;
  drivers: Array<{
    id?: string;
    fullName?: string;
    employeeCode?: string | null;
    phone?: string | null;
    isPrimaryDriver?: boolean;
  }>;
  students: TransportRosterStudent[];
  currentTrip?: TransportCurrentTrip | null;
  route?: {
    id: string;
    name: string;
    pickupDepartAt?: number | null;
    dropDepartAt?: number | null;
    stops?: TransportRouteTimetableStop[];
  } | null;
}

export const getMyRoster = () =>
  apiClient.get<{ status: string; data: TransportRosterVehicle[]; message: string }>(
    "/transportation/my-roster",
  );

// ─── Routes ──────────────────────────────────────────────────────────────────

export const getRoutes = async (params?: Record<string, string>) => {
  const searchParams = new URLSearchParams(params || {});
  const query = searchParams.toString();
  return apiClient.get<{ status: string; data: { columns: any[]; rows: TransportRoute[] }; message: string }>(
    `/transportation/routes${query ? `?${query}` : ""}`,
  );
};

export const getRoute = async (id: string) => {
  return apiClient.get<{ status: string; data: TransportRoute; message: string }>(
    `/transportation/routes/${id}`,
  );
};

export const createRoute = async (data: CreateTransportRouteInput) => {
  return apiClient.post<{ status: string; data: TransportRoute; message: string }>(
    "/transportation/routes",
    data,
  );
};

export const updateRoute = async (id: string, data: UpdateTransportRouteInput) => {
  return apiClient.put<{ status: string; data: TransportRoute; message: string }>(
    `/transportation/routes/${id}`,
    data,
  );
};

export const deleteRoute = async (id: string) => {
  return apiClient.delete<{ status: string; data: null; message: string }>(
    `/transportation/routes/${id}`,
  );
};

export const getRouteSuggestions = async (id: string) => {
  return apiClient.get<{ status: string; data: RouteStopSuggestion[]; message: string }>(
    `/transportation/routes/${id}/suggestions`,
  );
};

export const previewHop = async (id: string, data: { pickupPointId: string }) => {
  return apiClient.post<{ status: string; data: PreviewHopResult; message: string }>(
    `/transportation/routes/${id}/preview-hop`,
    data,
  );
};

export const addRouteStop = async (
  id: string,
  data: { pickupPointId: string; confirmFar?: boolean },
) => {
  return apiClient.post<{ status: string; data: TransportRouteStop; message: string }>(
    `/transportation/routes/${id}/stops`,
    data,
  );
};

export const removeRouteStop = async (id: string, stopId: string) => {
  return apiClient.delete<{ status: string; data: null; message: string }>(
    `/transportation/routes/${id}/stops/${stopId}`,
  );
};

export const attachRouteVehicle = async (id: string, data: { vehicleId: string }) => {
  return apiClient.post<{ status: string; data: TransportRouteVehicle; message: string }>(
    `/transportation/routes/${id}/vehicles`,
    data,
  );
};

export const detachRouteVehicle = async (id: string, vehicleId: string) => {
  return apiClient.delete<{ status: string; data: null; message: string }>(
    `/transportation/routes/${id}/vehicles/${vehicleId}`,
  );
};

export const startTrip = async (vehicleId: string, data?: { direction?: "pickup" | "drop" }) => {
  return apiClient.post<{ status: string; data: TransportCurrentTrip; message: string }>(
    `/transportation/vehicles/${vehicleId}/trips`,
    data || {},
  );
};

export const getCurrentTrip = async (vehicleId: string) => {
  return apiClient.get<{ status: string; data: TransportCurrentTrip | null; message: string }>(
    `/transportation/vehicles/${vehicleId}/trips/current`,
  );
};

export const pingTrip = async (
  vehicleId: string,
  data: { latitude: number; longitude: number; accuracy?: number | null },
) => {
  return apiClient.post<{ status: string; data: TransportCurrentTrip; message: string }>(
    `/transportation/vehicles/${vehicleId}/trips/current/ping`,
    data,
  );
};

export const endTrip = async (vehicleId: string) => {
  return apiClient.post<{ status: string; data: TransportCurrentTrip; message: string }>(
    `/transportation/vehicles/${vehicleId}/trips/current/end`,
  );
};
