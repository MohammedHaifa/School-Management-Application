"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import {
  getVehicleCategories,
  getVehicleCategory,
  createVehicleCategory,
  updateVehicleCategory,
  deleteVehicleCategory,
  getVehicles,
  getVehicle,
  createVehicle,
  updateVehicle,
  deleteVehicle,
  getDriverAssignments,
  getDriverAssignment,
  createDriverAssignment,
  updateDriverAssignment,
  deleteDriverAssignment,
  getPickupPoints,
  getPickupPoint,
  createPickupPoint,
  updatePickupPoint,
  deletePickupPoint,
  getPickupAreas,
  createPickupArea,
  updatePickupArea,
  deletePickupArea,
  assignPickupPointsToArea,
  getTransportAssignments,
  getTransportAssignment,
  createTransportAssignment,
  updateTransportAssignment,
  deleteTransportAssignment,
  getTransportFeeChart,
  saveTransportFeeChart,
  previewTransportFee,
  autoAssignVehicles,
  findNearestPickupPoint,
  checkVehicleAvailability,
  getTransportDrivers,
  reportVehicleDelay,
  getMyRoster,
  getRoutes,
  getRoute,
  createRoute,
  updateRoute,
  deleteRoute,
  getRouteSuggestions,
  previewHop,
  addRouteStop,
  removeRouteStop,
  attachRouteVehicle,
  detachRouteVehicle,
  startTrip,
  getCurrentTrip,
  pingTrip,
  endTrip,
  type VehicleCategory,
  type Vehicle,
  type DriverAssignment,
  type PickupPoint,
  type TransportAssignment,
  type CreateTransportRouteInput,
  type UpdateTransportRouteInput,
  type PickupAreaInput,
} from "@/lib/api/transportation"
import { isPublicTransportLiveEnabled, isPublicTransportRoutesEnabled } from "@/lib/transport/public-flags"
import { toast } from "@/components/ui/sonner"

// ─── Vehicle Categories ──────────────────────────────────────────────────────

export function useVehicleCategories(params?: Record<string, string>) {
  return useQuery({
    queryKey: ["vehicle-categories", params],
    queryFn: async () => {
      const response = await getVehicleCategories(params)
      return response.data?.rows || []
    },
  })
}

export function useVehicleCategory(id: string) {
  return useQuery({
    queryKey: ["vehicle-category", id],
    queryFn: async () => {
      const response = await getVehicleCategory(id)
      return response.data
    },
    enabled: !!id,
  })
}

export function useCreateVehicleCategory() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: Partial<VehicleCategory>) => createVehicleCategory(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["vehicle-categories"] })
      toast.success("Vehicle category created successfully")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to create vehicle category")
    },
  })
}

export function useUpdateVehicleCategory() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<VehicleCategory> }) =>
      updateVehicleCategory(id, data),
    onSuccess: (_data, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["vehicle-categories"] })
      queryClient.invalidateQueries({ queryKey: ["vehicle-category", id] })
      toast.success("Vehicle category updated successfully")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to update vehicle category")
    },
  })
}

export function useDeleteVehicleCategory() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => deleteVehicleCategory(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["vehicle-categories"] })
      toast.success("Vehicle category deleted successfully")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to delete vehicle category")
    },
  })
}

// ─── Vehicles ────────────────────────────────────────────────────────────────

export function useVehicles(params?: Record<string, string>) {
  return useQuery({
    queryKey: ["vehicles", params],
    queryFn: async () => {
      const response = await getVehicles(params)
      return response.data?.rows || []
    },
  })
}

export function useVehicle(id: string) {
  return useQuery({
    queryKey: ["vehicle", id],
    queryFn: async () => {
      const response = await getVehicle(id)
      return response.data
    },
    enabled: !!id,
  })
}

export function useCreateVehicle() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: Partial<Vehicle>) => createVehicle(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["vehicles"] })
      toast.success("Vehicle created successfully")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to create vehicle")
    },
  })
}

export function useUpdateVehicle() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Vehicle> }) =>
      updateVehicle(id, data),
    onSuccess: (_data, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["vehicles"] })
      queryClient.invalidateQueries({ queryKey: ["vehicle", id] })
      toast.success("Vehicle updated successfully")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to update vehicle")
    },
  })
}

export function useDeleteVehicle() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => deleteVehicle(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["vehicles"] })
      toast.success("Vehicle deleted successfully")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to delete vehicle")
    },
  })
}

// ─── Driver Assignments ──────────────────────────────────────────────────────

export function useDriverAssignments(params?: Record<string, string>) {
  return useQuery({
    queryKey: ["driver-assignments", params],
    queryFn: async () => {
      const response = await getDriverAssignments(params)
      return response.data?.rows || []
    },
  })
}

export function useDriverAssignment(id: string) {
  return useQuery({
    queryKey: ["driver-assignment", id],
    queryFn: async () => {
      const response = await getDriverAssignment(id)
      return response.data
    },
    enabled: !!id,
  })
}

export function useCreateDriverAssignment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: Partial<DriverAssignment>) => createDriverAssignment(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["driver-assignments"] })
      toast.success("Driver assignment created successfully")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to create driver assignment")
    },
  })
}

export function useUpdateDriverAssignment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<DriverAssignment> }) =>
      updateDriverAssignment(id, data),
    onSuccess: (_data, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["driver-assignments"] })
      queryClient.invalidateQueries({ queryKey: ["driver-assignment", id] })
      toast.success("Driver assignment updated successfully")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to update driver assignment")
    },
  })
}

export function useDeleteDriverAssignment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => deleteDriverAssignment(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["driver-assignments"] })
      toast.success("Driver assignment deleted successfully")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to delete driver assignment")
    },
  })
}

// ─── Pickup Points ───────────────────────────────────────────────────────────

export function usePickupPoints(params?: Record<string, string>) {
  return useQuery({
    queryKey: ["pickup-points", params],
    queryFn: async () => {
      const response = await getPickupPoints(params)
      return response.data?.rows || []
    },
  })
}

export function usePickupPoint(id: string) {
  return useQuery({
    queryKey: ["pickup-point", id],
    queryFn: async () => {
      const response = await getPickupPoint(id)
      return response.data
    },
    enabled: !!id,
  })
}

export function useCreatePickupPoint() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: Partial<PickupPoint>) => createPickupPoint(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pickup-points"] })
      toast.success("Pickup point created successfully")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to create pickup point")
    },
  })
}

export function useUpdatePickupPoint() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<PickupPoint> }) =>
      updatePickupPoint(id, data),
    onSuccess: (_data, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["pickup-points"] })
      queryClient.invalidateQueries({ queryKey: ["pickup-point", id] })
      toast.success("Pickup point updated successfully")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to update pickup point")
    },
  })
}

export function useDeletePickupPoint() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => deletePickupPoint(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pickup-points"] })
      toast.success("Pickup point deleted successfully")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to delete pickup point")
    },
  })
}

export function usePickupAreas() {
  return useQuery({
    queryKey: ["pickup-areas"],
    queryFn: async () => {
      const response = await getPickupAreas()
      return response.data || []
    },
  })
}

export function useCreatePickupArea() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: PickupAreaInput) => createPickupArea(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pickup-areas"] })
      toast.success("Area created")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to create area")
    },
  })
}

export function useUpdatePickupArea() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<PickupAreaInput> }) => updatePickupArea(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pickup-areas"] })
      queryClient.invalidateQueries({ queryKey: ["pickup-points"] })
      toast.success("Area updated")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to update area")
    },
  })
}

export function useDeletePickupArea() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deletePickupArea(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pickup-areas"] })
      queryClient.invalidateQueries({ queryKey: ["pickup-points"] })
      toast.success("Area deleted")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to delete area")
    },
  })
}

export function useAssignPickupPointsToArea() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, pickupPointIds }: { id: string; pickupPointIds: string[] }) =>
      assignPickupPointsToArea(id, pickupPointIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pickup-areas"] })
      queryClient.invalidateQueries({ queryKey: ["pickup-points"] })
      toast.success("Pickup points added to area")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to add pickup points")
    },
  })
}

export function useTransportFeeChart() {
  return useQuery({
    queryKey: ["transport-fee-chart"],
    queryFn: async () => {
      const response = await getTransportFeeChart()
      return response.data
    },
  })
}

export function useSaveTransportFeeChart() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: saveTransportFeeChart,
    onSuccess: (response) => {
      queryClient.setQueryData(["transport-fee-chart"], response.data)
      toast.success("Transport fee chart saved")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to save transport fee chart")
    },
  })
}

export function useTransportFeePreview(
  params: { pickupPointId?: string; vehicleId?: string; categoryId?: string; enrollmentId?: string },
  enabled = true,
) {
  return useQuery({
    queryKey: ["transport-fee-preview", params],
    queryFn: async () => {
      const response = await previewTransportFee(params)
      return response.data
    },
    enabled:
      enabled &&
      Boolean(params.enrollmentId || (params.pickupPointId && (params.vehicleId || params.categoryId))),
  })
}

// ─── Transport Assignments ───────────────────────────────────────────────────

export function useTransportAssignments(params?: Record<string, string>) {
  return useQuery({
    queryKey: ["transport-assignments", params],
    queryFn: async () => {
      const response = await getTransportAssignments(params)
      return response.data?.rows || []
    },
  })
}

export function useTransportAssignment(id: string) {
  return useQuery({
    queryKey: ["transport-assignment", id],
    queryFn: async () => {
      const response = await getTransportAssignment(id)
      return response.data
    },
    enabled: !!id,
  })
}

export function useCreateTransportAssignment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: Partial<TransportAssignment> & { applyTransportFee?: boolean }) =>
      createTransportAssignment(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transport-assignments"] })
      queryClient.invalidateQueries({ queryKey: ["student-fees"] })
      queryClient.invalidateQueries({ queryKey: ["transport-fee-preview"] })
      toast.success("Transport assignment created successfully")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to create transport assignment")
    },
  })
}

export function useUpdateTransportAssignment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string
      data: Partial<TransportAssignment> & { applyTransportFee?: boolean }
    }) => updateTransportAssignment(id, data),
    onSuccess: (_data, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["transport-assignments"] })
      queryClient.invalidateQueries({ queryKey: ["transport-assignment", id] })
      queryClient.invalidateQueries({ queryKey: ["student-fees"] })
      queryClient.invalidateQueries({ queryKey: ["transport-fee-preview"] })
      toast.success("Transport assignment updated successfully")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to update transport assignment")
    },
  })
}

export function useDeleteTransportAssignment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => deleteTransportAssignment(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transport-assignments"] })
      toast.success("Transport assignment deleted successfully")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to delete transport assignment")
    },
  })
}

export function useTransportDrivers() {
  return useQuery({
    queryKey: ["transport-drivers"],
    queryFn: async () => {
      const response = await getTransportDrivers()
      return response.data || []
    },
  })
}

// ─── Special Features ────────────────────────────────────────────────────────

export function useAutoAssignVehicles() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => autoAssignVehicles(),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ["transport-assignments"] })
      toast.success(response.message || "Vehicles auto-assigned successfully")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to auto-assign vehicles")
    },
  })
}

export function useNearestPickupPoint(latitude: number, longitude: number) {
  return useQuery({
    queryKey: ["nearest-pickup-point", latitude, longitude],
    queryFn: async () => {
      return await findNearestPickupPoint(latitude, longitude)
    },
    enabled: !!latitude && !!longitude,
  })
}

export function useMyRoster() {
  return useQuery({
    queryKey: ["transport-roster"],
    queryFn: async () => {
      const response = await getMyRoster()
      return response.data || []
    },
  })
}

export function useReportVehicleDelay() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      vehicleId,
      delayMinutes,
      remarks,
    }: {
      vehicleId: string
      delayMinutes?: number | null
      remarks?: string | null
    }) => reportVehicleDelay(vehicleId, { delayMinutes, remarks }),
    onSuccess: (_data, { vehicleId }) => {
      queryClient.invalidateQueries({ queryKey: ["vehicle", vehicleId] })
      queryClient.invalidateQueries({ queryKey: ["transport-roster"] })
      toast.success("Parents on this vehicle have been notified")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to notify parents")
    },
  })
}

export function useVehicleAvailability(vehicleId: string) {
  return useQuery({
    queryKey: ["vehicle-availability", vehicleId],
    queryFn: async () => {
      return await checkVehicleAvailability(vehicleId)
    },
    enabled: !!vehicleId,
  })
}

// ─── Routes ──────────────────────────────────────────────────────────────────

export function useRoutes(params?: Record<string, string>) {
  return useQuery({
    queryKey: ["transport-routes", params],
    queryFn: async () => {
      const response = await getRoutes(params)
      return response.data?.rows || []
    },
    enabled: isPublicTransportRoutesEnabled(),
  })
}

export function useRoute(id: string) {
  return useQuery({
    queryKey: ["transport-route", id],
    queryFn: async () => {
      const response = await getRoute(id)
      return response.data
    },
    enabled: isPublicTransportRoutesEnabled() && !!id,
  })
}

export function useCreateRoute() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateTransportRouteInput) => createRoute(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transport-routes"] })
      toast.success("Route created successfully")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to create route")
    },
  })
}

export function useUpdateRoute() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateTransportRouteInput }) =>
      updateRoute(id, data),
    onSuccess: (_data, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["transport-routes"] })
      queryClient.invalidateQueries({ queryKey: ["transport-route", id] })
      toast.success("Route updated successfully")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to update route")
    },
  })
}

export function useDeleteRoute() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => deleteRoute(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transport-routes"] })
      toast.success("Route deleted successfully")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to delete route")
    },
  })
}

export function useRouteSuggestions(id: string) {
  return useQuery({
    queryKey: ["transport-route-suggestions", id],
    queryFn: async () => {
      const response = await getRouteSuggestions(id)
      return response.data || []
    },
    enabled: isPublicTransportRoutesEnabled() && !!id,
  })
}

export function usePreviewHop() {
  return useMutation({
    mutationFn: ({ id, pickupPointId }: { id: string; pickupPointId: string }) =>
      previewHop(id, { pickupPointId }),
    onError: (error: Error) => {
      toast.error(error.message || "Failed to preview hop")
    },
  })
}

export function useAddRouteStop() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      id,
      pickupPointId,
      confirmFar,
    }: {
      id: string
      pickupPointId: string
      confirmFar?: boolean
    }) => addRouteStop(id, { pickupPointId, confirmFar }),
    onSuccess: (_data, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["transport-routes"] })
      queryClient.invalidateQueries({ queryKey: ["transport-route", id] })
      queryClient.invalidateQueries({ queryKey: ["transport-route-suggestions", id] })
      queryClient.invalidateQueries({ queryKey: ["pickup-points"] })
      toast.success("Stop added to route")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to add stop")
    },
  })
}

export function useRemoveRouteStop() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, stopId }: { id: string; stopId: string }) => removeRouteStop(id, stopId),
    onSuccess: (_data, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["transport-routes"] })
      queryClient.invalidateQueries({ queryKey: ["transport-route", id] })
      queryClient.invalidateQueries({ queryKey: ["transport-route-suggestions", id] })
      queryClient.invalidateQueries({ queryKey: ["pickup-points"] })
      toast.success("Stop removed from route")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to remove stop")
    },
  })
}

export function useAttachRouteVehicle() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, vehicleId }: { id: string; vehicleId: string }) =>
      attachRouteVehicle(id, { vehicleId }),
    onSuccess: (_data, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["transport-routes"] })
      queryClient.invalidateQueries({ queryKey: ["transport-route", id] })
      queryClient.invalidateQueries({ queryKey: ["vehicles"] })
      toast.success("Vehicle attached to route")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to attach vehicle")
    },
  })
}

export function useDetachRouteVehicle() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, vehicleId }: { id: string; vehicleId: string }) =>
      detachRouteVehicle(id, vehicleId),
    onSuccess: (_data, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["transport-routes"] })
      queryClient.invalidateQueries({ queryKey: ["transport-route", id] })
      queryClient.invalidateQueries({ queryKey: ["vehicles"] })
      toast.success("Vehicle detached from route")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to detach vehicle")
    },
  })
}

export function useCurrentTrip(vehicleId: string) {
  return useQuery({
    queryKey: ["transport-trip-current", vehicleId],
    queryFn: async () => {
      const response = await getCurrentTrip(vehicleId)
      return response.data
    },
    enabled: isPublicTransportLiveEnabled() && !!vehicleId,
  })
}

export function useStartTrip() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ vehicleId, direction }: { vehicleId: string; direction?: "pickup" | "drop" }) =>
      startTrip(vehicleId, direction ? { direction } : undefined),
    onSuccess: (_data, { vehicleId }) => {
      queryClient.invalidateQueries({ queryKey: ["transport-roster"] })
      queryClient.invalidateQueries({ queryKey: ["transport-trip-current", vehicleId] })
      toast.success("Trip started")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to start trip")
    },
  })
}

export function usePingTrip() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      vehicleId,
      latitude,
      longitude,
      accuracy,
    }: {
      vehicleId: string
      latitude: number
      longitude: number
      accuracy?: number | null
    }) => pingTrip(vehicleId, { latitude, longitude, accuracy }),
    onSuccess: (_data, { vehicleId }) => {
      queryClient.invalidateQueries({ queryKey: ["transport-trip-current", vehicleId] })
    },
  })
}

export function useEndTrip() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (vehicleId: string) => endTrip(vehicleId),
    onSuccess: (_data, vehicleId) => {
      queryClient.invalidateQueries({ queryKey: ["transport-roster"] })
      queryClient.invalidateQueries({ queryKey: ["transport-trip-current", vehicleId] })
      toast.success("Trip ended")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to end trip")
    },
  })
}
