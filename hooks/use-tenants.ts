"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { tenantsApi } from "@/lib/api/tenants"
import type { CreateTenantRequest, UpdateTenantRequest, ApiResponse, Tenant, TenantListData } from "@/lib/api/types"

export function useTenants() {
  return useQuery<ApiResponse<TenantListData>>({
    queryKey: ["tenants"],
    queryFn: () => tenantsApi.getAll(),
  })
}

export function useTenant(id: string) {
  return useQuery({
    queryKey: ["tenants", id],
    queryFn: async () => {
      const res = await tenantsApi.getById(id)
      const wrapped = res as unknown as ApiResponse<Tenant>
      if (wrapped?.data && typeof wrapped.data === "object" && "id" in wrapped.data) {
        return wrapped.data
      }
      return res as Tenant
    },
    enabled: !!id,
  })
}

export function useCreateTenant() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateTenantRequest) => tenantsApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tenants"] })
      toast.success("Tenant created. Share the setup link with the school admin.")
    },
    onError: (error: Error) => {
      toast.error("Failed to create tenant", {
        description: error.message,
      })
    },
  })
}

export function useUpdateTenant() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateTenantRequest }) => tenantsApi.update(id, data),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["tenants"] })
      queryClient.invalidateQueries({ queryKey: ["tenants", variables.id] })
      toast.success("Tenant updated successfully")
    },
    onError: (error: Error) => {
      toast.error("Failed to update tenant", {
        description: error.message,
      })
    },
  })
}

export function useTenantModules(id: string) {
  return useQuery({
    queryKey: ["tenants", id, "modules"],
    queryFn: async () => {
      const res = await tenantsApi.getTenantModules(id)
      return (res as ApiResponse<import("@/lib/api/types").TenantModulesResponse>)?.data ?? res
    },
    enabled: !!id,
  })
}

export function useReplaceTenantModules() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: string[] }) =>
      tenantsApi.replaceTenantModules(id, enabled),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["tenants", variables.id, "modules"] })
    },
    onError: (error: Error) => {
      toast.error("Failed to update product services", {
        description: error.message,
      })
    },
  })
}

export function useDeleteTenant() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => tenantsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tenants"] })
      toast.success("Tenant deleted successfully")
    },
    onError: (error: Error) => {
      toast.error("Failed to delete tenant", {
        description: error.message,
      })
    },
  })
}
