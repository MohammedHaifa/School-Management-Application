import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { importTimetable, timetableEntriesApi } from "@/lib/api/timetable-entries"
import { toast } from "@/components/ui/sonner"
import type { CreateTimetableEntryRequest } from "@/lib/api/timetable-entries"

export function useTimetableEntries(filters?: Record<string, string>) {
  return useQuery({
    queryKey: ["timetable-entries", filters],
    queryFn: async () => {
      const response = await timetableEntriesApi.getAll(filters)
      return response.data.rows
    },
  })
}

export function useTimetableEntry(id: string | null) {
  return useQuery({
    queryKey: ["timetable-entries", id],
    queryFn: () => timetableEntriesApi.getById(id!),
    enabled: !!id,
  })
}

export function useCreateTimetableEntry() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateTimetableEntryRequest) => timetableEntriesApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timetable-entries"] })
      queryClient.invalidateQueries({ queryKey: ["timetable-grid"] })
      toast.success("Timetable entry created successfully")
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to create timetable entry")
    },
  })
}

export function useUpdateTimetableEntry() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<CreateTimetableEntryRequest> }) =>
      timetableEntriesApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timetable-entries"] })
      queryClient.invalidateQueries({ queryKey: ["timetable-grid"] })
      toast.success("Timetable entry updated successfully")
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to update timetable entry")
    },
  })
}

export function useDeleteTimetableEntry() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => timetableEntriesApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timetable-entries"] })
      queryClient.invalidateQueries({ queryKey: ["timetable-grid"] })
      toast.success("Timetable entry deleted successfully")
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to delete timetable entry")
    },
  })
}

export function useCopyTimetableDay() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: {
      sectionId: string
      academicYearId: string
      sourceDayOfWeek: number
      targetDayOfWeek: number
    }) => timetableEntriesApi.copyDay(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timetable-entries"] })
      queryClient.invalidateQueries({ queryKey: ["timetable-grid"] })
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to copy timetable day")
    },
  })
}

export function useImportTimetable() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ file, academicYearId, preview }: { file: File; academicYearId: string; preview?: boolean }) =>
      importTimetable(file, academicYearId, Boolean(preview)),
    onSuccess: (result, vars) => {
      if (vars.preview) return
      queryClient.invalidateQueries({ queryKey: ["timetable-entries"] })
      queryClient.invalidateQueries({ queryKey: ["timetable-grid"] })
      queryClient.invalidateQueries({ queryKey: ["timetable-structures"] })
      queryClient.invalidateQueries({ queryKey: ["timetable-periods"] })
      queryClient.invalidateQueries({ queryKey: ["sections"] })
      queryClient.invalidateQueries({ queryKey: ["subjects"] })
      queryClient.invalidateQueries({ queryKey: ["section-subjects"] })
      queryClient.invalidateQueries({ queryKey: ["teacher-capabilities"] })
      queryClient.invalidateQueries({ queryKey: ["teacher-assignments"] })
      queryClient.invalidateQueries({ queryKey: ["teacher-availability"] })
      const skipped = result.summary.skipped
      toast.success(
        result.summary.entries > 0
          ? `Saved ${result.summary.entries} periods${skipped ? `. ${skipped} rows were skipped` : ""}.`
          : "Timetable setup saved.",
      )
    },
    onError: (error: Error, vars) => {
      toast.error(vars.preview ? "Could not read the timetable" : "Import failed", {
        description: error.message,
      })
    },
  })
}

export function useTimetableGrid(sectionId: string | null, academicYearId: string | null) {
  return useQuery({
    queryKey: ["timetable-grid", sectionId, academicYearId],
    queryFn: async () => {
      const response = await timetableEntriesApi.getGridForSection(sectionId!, academicYearId!)
      return response.data
    },
    enabled: !!sectionId && !!academicYearId,
  })
}
