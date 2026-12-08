import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { teachersApi } from "@/lib/api/teachers"
import { toast } from "@/components/ui/sonner"
import type {
  CreateTeacherRequest,
  CreateQualificationRequest,
  CreateEmploymentHistoryRequest,
  TeachersListFilters,
} from "@/lib/api/teachers"

function friendlyStaffError(message?: string) {
  const msg = String(message || "")
  if (/gender/i.test(msg) && /Invalid|Expected|required|select/i.test(msg)) {
    return "Please select a gender."
  }
  if (/employeeType/i.test(msg) && /Invalid|Expected|select/i.test(msg)) {
    return "Please select an employee type."
  }
  if (/Invalid `prisma|prisma\./i.test(msg)) {
    return "Some fields are invalid. Please review the form and try again."
  }
  return msg
}

/**
 * List staff/teachers. Pass filters for pickers that need a subset.
 * - Staff admin page: useTeachers() — all employee types
 * - Academic/teaching pickers: useTeachingStaff() or useTeachers({ teachersOnly: true })
 */
export function useTeachers(filters?: TeachersListFilters, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ["teachers", filters ?? {}],
    queryFn: async () => {
      const response = await teachersApi.getAll(filters)
      return response.data.rows
    },
    enabled: options?.enabled ?? true,
  })
}

/** Teaching staff only (employeeType=teacher). Use for academic / class / capability pickers. */
export function useTeachingStaff(options?: { status?: string; enabled?: boolean }) {
  return useQuery({
    queryKey: ["teachers", { teachersOnly: true, status: options?.status }],
    queryFn: async () => {
      const response = await teachersApi.getAll({
        teachersOnly: true,
        status: options?.status,
      })
      return response.data.rows
    },
    enabled: options?.enabled ?? true,
  })
}

export function useTeacher(id: string | null) {
  return useQuery({
    queryKey: ["teachers", id],
    queryFn: () => teachersApi.getById(id!),
    enabled: !!id,
    // Keep the loaded staff record if a refresh after save fails.
    placeholderData: (previous) => previous,
  })
}

export function useCreateTeacher() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateTeacherRequest) => teachersApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teachers"] })
      toast.success("Teacher created successfully")
    },
    onError: (error: any) => {
      toast.error(friendlyStaffError(error.message) || "Failed to create staff")
    },
  })
}

export function useUpdateTeacher() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ teacherId, data }: { teacherId: string; data: Partial<CreateTeacherRequest> }) =>
      teachersApi.update(teacherId, data),
    onSuccess: (response, variables) => {
      queryClient.setQueryData(["teachers", variables.teacherId], response)
      queryClient.invalidateQueries({ queryKey: ["teachers"] })
      toast.success("Teacher updated successfully")
    },
    onError: (error: any) => {
      toast.error(friendlyStaffError(error.message) || "Failed to update staff")
    },
  })
}

export function useDeleteTeacher() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => teachersApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teachers"] })
      toast.success("Teacher deleted successfully")
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to delete teacher")
    },
  })
}

function invalidateStaffDocuments(queryClient: ReturnType<typeof useQueryClient>, teacherId: string) {
  queryClient.invalidateQueries({ queryKey: ["teachers", teacherId] })
  queryClient.invalidateQueries({ queryKey: ["teachers", teacherId, "qualifications"] })
  queryClient.invalidateQueries({ queryKey: ["teachers", teacherId, "employment-history"] })
}

export function useQualifications(teacherId: string | null) {
  return useQuery({
    queryKey: ["teachers", teacherId, "qualifications"],
    queryFn: async () => {
      const response = await teachersApi.getQualifications(teacherId!)
      return Array.isArray(response.data) ? response.data : []
    },
    enabled: !!teacherId,
  })
}

export function useEmploymentRecords(teacherId: string | null) {
  return useQuery({
    queryKey: ["teachers", teacherId, "employment-history"],
    queryFn: async () => {
      const response = await teachersApi.getEmploymentHistory(teacherId!)
      return Array.isArray(response.data) ? response.data : []
    },
    enabled: !!teacherId,
  })
}

// Qualifications
export function useAddQualification() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ teacherId, data }: { teacherId: string; data: CreateQualificationRequest }) =>
      teachersApi.addQualification(teacherId, data),
    onSuccess: (_, variables) => {
      invalidateStaffDocuments(queryClient, variables.teacherId)
      toast.success("Qualification added successfully")
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to add qualification")
    },
  })
}

export function useUpdateQualification() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      teacherId,
      qualificationId,
      data,
    }: {
      teacherId: string
      qualificationId: string
      data: Partial<CreateQualificationRequest>
    }) => teachersApi.updateQualification(teacherId, qualificationId, data),
    onSuccess: (_, variables) => {
      invalidateStaffDocuments(queryClient, variables.teacherId)
      toast.success("Qualification updated successfully")
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to update qualification")
    },
  })
}

export function useDeleteQualification() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ teacherId, qualificationId }: { teacherId: string; qualificationId: string }) =>
      teachersApi.deleteQualification(teacherId, qualificationId),
    onSuccess: (_, variables) => {
      invalidateStaffDocuments(queryClient, variables.teacherId)
      toast.success("Qualification deleted successfully")
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to delete qualification")
    },
  })
}

// Employment History
export function useAddEmploymentHistory() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ teacherId, data }: { teacherId: string; data: CreateEmploymentHistoryRequest }) =>
      teachersApi.addEmploymentHistory(teacherId, data),
    onSuccess: (_, variables) => {
      invalidateStaffDocuments(queryClient, variables.teacherId)
      toast.success("Employment history added successfully")
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to add employment history")
    },
  })
}

export function useUpdateEmploymentHistory() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      teacherId,
      employmentHistoryId,
      data,
    }: {
      teacherId: string
      employmentHistoryId: string
      data: Partial<CreateEmploymentHistoryRequest>
    }) => teachersApi.updateEmploymentHistory(teacherId, employmentHistoryId, data),
    onSuccess: (_, variables) => {
      invalidateStaffDocuments(queryClient, variables.teacherId)
      toast.success("Employment history updated successfully")
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to update employment history")
    },
  })
}

export function useDeleteEmploymentHistory() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ teacherId, employmentHistoryId }: { teacherId: string; employmentHistoryId: string }) =>
      teachersApi.deleteEmploymentHistory(teacherId, employmentHistoryId),
    onSuccess: (_, variables) => {
      invalidateStaffDocuments(queryClient, variables.teacherId)
      toast.success("Employment history deleted successfully")
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to delete employment history")
    },
  })
}
