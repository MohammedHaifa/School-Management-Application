"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { parentsApi } from "@/lib/api/parents"
import type { RegisterParentRequest } from "@/lib/api/parents"

export function useParents() {
  return useQuery({
    queryKey: ["parents"],
    queryFn: async () => {
      const response = await parentsApi.getAll()
      return response.data ?? []
    },
  })
}

export function useParent(id: string) {
  return useQuery({
    queryKey: ["parents", id],
    queryFn: async () => {
      const response = await parentsApi.getById(id)
      return response.data ?? null
    },
    enabled: !!id,
  })
}

export function useSendInvite() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (parentId: string) => parentsApi.sendInvite(parentId),
    onSuccess: (response, parentId) => {
      toast.success("Invite sent successfully", {
        description: `A registration link was created for ${response.data?.parentName ?? "the parent"}${
          response.data?.sms?.status === "sent"
            ? response.data.sms.dryRun
              ? " (SMS dry-run)."
              : " and sent by SMS."
            : ". Copy the link if SMS did not send."
        }`,
      })
      queryClient.invalidateQueries({ queryKey: ["parents"] })
    },
    onError: (error: Error) => {
      toast.error("Failed to send invite", {
        description: error.message,
      })
    },
  })
}

export function useResendParentInvite() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (parentId: string) =>
      parentsApi.sendInvites({ parentIds: [parentId], mode: "retry" }),
    onSuccess: (response) => {
      const link = response.data?.links?.[0]
      const failure = response.data?.failed?.[0]
      if (link?.status === "SMS sent") {
        toast.success("Invite resent", {
          description: "The same registration link was sent by SMS again.",
        })
      } else if (link?.status === "Logged (dry-run)") {
        toast.success("Invite resent", {
          description: "No text was sent. The same link was logged as a dry-run.",
        })
      } else if (link) {
        toast.success("Invite link ready", {
          description: "No text was sent. Copy the same registration link.",
        })
      } else if (failure?.inviteLink) {
        toast.error("SMS was not sent", {
          description: `${failure.reason} The same link is still ready to copy.`,
        })
      } else if (failure) {
        toast.error("Could not resend the invite", { description: failure.reason })
      }
      queryClient.invalidateQueries({ queryKey: ["parents"] })
    },
    onError: (error: Error) => {
      toast.error("Could not resend the invite", {
        description: error.message,
      })
    },
  })
}

export function useValidateInviteToken(token: string) {
  return useQuery({
    queryKey: ["invite-token", token],
    queryFn: async () => {
      const response = await parentsApi.validateToken(token)
      return response.data ?? null
    },
    enabled: !!token,
    retry: false,
  })
}

export function useRegisterParent() {
  return useMutation({
    mutationFn: (data: RegisterParentRequest) => parentsApi.register(data),
    onSuccess: (response) => {
      toast.success(response?.message || "Registration successful", {
        description: "You can now sign in with your email and password.",
      })
    },
    onError: (error: Error) => {
      toast.error("Registration failed", {
        description: error.message,
      })
    },
  })
}