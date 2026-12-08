"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "@/components/ui/sonner"
import { corporatesApi, type InviteCorporateAdminRequest } from "@/lib/api/corporates"
import type { Corporate, CorporateStatus, TenantInviteChannel } from "@/lib/api/types"

export function useCorporates() {
  return useQuery({
    queryKey: ["corporates"],
    queryFn: async () => {
      const response = await corporatesApi.list()
      return response.data?.rows ?? []
    },
  })
}

export function useCorporate(id: string) {
  return useQuery({
    queryKey: ["corporates", id],
    queryFn: async () => {
      const response = await corporatesApi.get(id)
      return response.data
    },
    enabled: Boolean(id),
  })
}

function useRefreshCorporate() {
  const queryClient = useQueryClient()
  return (id?: string) => {
    queryClient.invalidateQueries({ queryKey: ["corporates"] })
    if (id) queryClient.invalidateQueries({ queryKey: ["corporates", id] })
  }
}

export function useCreateCorporate() {
  const refresh = useRefreshCorporate()
  return useMutation({
    mutationFn: async (name: string) => {
      const response = await corporatesApi.create({ name })
      return response.data
    },
    onSuccess: () => {
      refresh()
      toast.success("Corporate created.")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Could not create the corporate.")
    },
  })
}

export function useUpdateCorporate(id: string) {
  const refresh = useRefreshCorporate()
  return useMutation({
    mutationFn: async (data: { name?: string; status?: CorporateStatus }) => {
      const response = await corporatesApi.update(id, data)
      return response.data
    },
    onSuccess: () => {
      refresh(id)
      toast.success("Corporate updated.")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Could not update the corporate.")
    },
  })
}

export function useDeleteCorporate() {
  const refresh = useRefreshCorporate()
  return useMutation({
    mutationFn: (id: string) => corporatesApi.remove(id),
    onSuccess: () => {
      refresh()
      toast.success("Corporate deleted. Linked schools were kept.")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Could not delete the corporate.")
    },
  })
}

export function useLinkCampus(id: string) {
  const refresh = useRefreshCorporate()
  return useMutation({
    mutationFn: async (tenantId: string) => {
      const response = await corporatesApi.linkCampus(id, tenantId)
      return response.data
    },
    onSuccess: () => {
      refresh(id)
      toast.success("School linked.")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Could not link the school.")
    },
  })
}

export function useUnlinkCampus(id: string) {
  const refresh = useRefreshCorporate()
  return useMutation({
    mutationFn: async (tenantId: string) => {
      const response = await corporatesApi.unlinkCampus(id, tenantId)
      return response.data
    },
    onSuccess: () => {
      refresh(id)
      toast.success("School unlinked.")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Could not unlink the school.")
    },
  })
}

export function useInviteCorporateAdmin(id: string) {
  const refresh = useRefreshCorporate()
  return useMutation({
    mutationFn: async (data: InviteCorporateAdminRequest) => {
      const response = await corporatesApi.inviteAdmin(id, data)
      return response.data
    },
    onSuccess: () => {
      refresh(id)
      toast.success("Setup link ready. Copy it for the admin.")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Could not invite the admin.")
    },
  })
}

export function useResendCorporateInvite(id: string) {
  const refresh = useRefreshCorporate()
  return useMutation({
    mutationFn: async (input: { adminId: string; inviteChannel?: TenantInviteChannel }) => {
      const response = await corporatesApi.resendInvite(id, input.adminId, input.inviteChannel)
      return response.data?.invite
    },
    onSuccess: () => {
      refresh(id)
      toast.success("New setup link ready.")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Could not create a new setup link.")
    },
  })
}

export function useRemoveCorporateAdmin(id: string) {
  const refresh = useRefreshCorporate()
  return useMutation({
    mutationFn: async (adminId: string) => {
      const response = await corporatesApi.removeAdmin(id, adminId)
      return response.data
    },
    onSuccess: () => {
      refresh(id)
      toast.success("Admin removed.")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Could not remove the admin.")
    },
  })
}

export type { Corporate }
