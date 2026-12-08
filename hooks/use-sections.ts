import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { sectionsApi } from "@/lib/api/sections"
import { toast } from "@/components/ui/sonner"

export function useSections(gradeId?: string, courseId?: string) {
  return useQuery({
    queryKey: ["sections", gradeId, courseId], // Include gradeId and courseId in query key for proper caching and refetching
    queryFn: () => sectionsApi.list(gradeId, courseId),
  })
}

export function useSection(id: string) {
  return useQuery({
    queryKey: ["sections", id],
    queryFn: () => sectionsApi.getById(id),
    enabled: !!id,
  })
}

function invalidateAcademicTree(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: ["sections"] })
  queryClient.invalidateQueries({ queryKey: ["courses"] })
  queryClient.invalidateQueries({ queryKey: ["grades"] })
}

export function useCreateSection() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: sectionsApi.create,
    onSuccess: () => {
      invalidateAcademicTree(queryClient)
      toast.success("Section created successfully")
    },
    onError: (error: Error) => {
      toast.error("Failed to create section", {
        description: error.message,
      })
    },
  })
}

export function useUpdateSection() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => sectionsApi.update(id, data),
    onSuccess: () => {
      invalidateAcademicTree(queryClient)
      toast.success("Section updated successfully")
    },
    onError: (error: Error) => {
      toast.error("Failed to update section", {
        description: error.message,
      })
    },
  })
}

export function useDeleteSection() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: sectionsApi.delete,
    onSuccess: () => {
      invalidateAcademicTree(queryClient)
      toast.success("Section deleted successfully")
    },
    onError: (error: Error) => {
      toast.error("Failed to delete section", {
        description: error.message,
      })
    },
  })
}

export function useGenerateRollNumbers() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (sectionId: string) => sectionsApi.generateRollNumbers(sectionId),
    onSuccess: (data: any) => {
      invalidateAcademicTree(queryClient)
      toast.success(data?.data?.message || "Roll numbers generated successfully")
    },
    onError: (error: Error) => {
      toast.error("Failed to generate roll numbers", {
        description: error.message,
      })
    },
  })
}
