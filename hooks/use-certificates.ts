import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { certificatesApi } from "@/lib/api/certificates"
import type { CertificateTypeInput } from "@/lib/print/certificate"

export function useCertificateTypes() {
  return useQuery({
    queryKey: ["certificate-types"],
    queryFn: () => certificatesApi.list(),
  })
}

export function useCreateCertificateType() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: CertificateTypeInput) => certificatesApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["certificate-types"] })
      toast.success("Certificate type added")
    },
    onError: (error: Error) => {
      toast.error("Could not add certificate type", { description: error.message })
    },
  })
}

export function useUpdateCertificateType() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: CertificateTypeInput }) =>
      certificatesApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["certificate-types"] })
      toast.success("Template saved")
    },
    onError: (error: Error) => {
      toast.error("Could not save certificate type", { description: error.message })
    },
  })
}

export function useDeleteCertificateType() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => certificatesApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["certificate-types"] })
      toast.success("Certificate type deleted")
    },
    onError: (error: Error) => {
      toast.error("Could not delete certificate type", { description: error.message })
    },
  })
}
