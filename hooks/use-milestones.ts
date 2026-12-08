import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { milestonesApi } from "@/lib/api/milestones"
import type {
  ProgressPayload,
  SubjectMilestone,
  SyllabusOptions,
  UpsertMilestoneRequest,
  ParentThisWeekChild,
  AcademicWeek,
} from "@/lib/api/milestones"
import { toast } from "@/components/ui/sonner"

export function useMilestoneWeeks(academicYearId: string | null) {
  return useQuery<{ weeks: AcademicWeek[]; currentWeekNumber: number }>({
    queryKey: ["milestone-weeks", academicYearId],
    queryFn: async () => {
      const res = await milestonesApi.listWeeks(academicYearId!)
      return res.data
    },
    enabled: !!academicYearId,
  })
}

export function useSyllabusOptionsForMilestone(
  params: {
    academicYearId: string
    sectionId: string
    subjectId: string
  } | null
) {
  return useQuery<SyllabusOptions>({
    queryKey: ["milestone-syllabus-options", params],
    queryFn: async () => {
      const res = await milestonesApi.syllabusOptions(params!)
      return res.data
    },
    enabled: !!(params?.academicYearId && params?.sectionId && params?.subjectId),
  })
}

export function useMilestones(filters?: Record<string, string> | null) {
  return useQuery<SubjectMilestone[]>({
    queryKey: ["milestones", filters],
    queryFn: async () => {
      const res = await milestonesApi.list(filters || undefined)
      return res.data.rows
    },
    enabled: !!(filters?.academicYearId && filters?.sectionId && filters?.subjectId),
  })
}

export function useMilestoneProgress(
  params: {
    academicYearId: string
    sectionId: string
    subjectId: string
  } | null
) {
  return useQuery<ProgressPayload>({
    queryKey: ["milestone-progress", params],
    queryFn: async () => {
      const res = await milestonesApi.progress(params!)
      return res.data
    },
    enabled: !!(params?.academicYearId && params?.sectionId && params?.subjectId),
  })
}

export function useUpsertMilestone() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: UpsertMilestoneRequest) => milestonesApi.upsert(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["milestones"] })
      qc.invalidateQueries({ queryKey: ["milestone-progress"] })
      toast.success("Milestone saved")
    },
    onError: (e: Error) => toast.error(e.message || "Failed to save milestone"),
  })
}

export function useDeleteMilestone() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => milestonesApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["milestones"] })
      qc.invalidateQueries({ queryKey: ["milestone-progress"] })
      toast.success("Milestone removed")
    },
    onError: (e: Error) => toast.error(e.message || "Failed to delete milestone"),
  })
}

export function useParentThisWeekMilestones(enrollmentId?: string) {
  return useQuery<ParentThisWeekChild[]>({
    queryKey: ["parent-milestones-week", enrollmentId || "all"],
    queryFn: async () => {
      const res = await milestonesApi.parentThisWeek(enrollmentId)
      return res.data
    },
  })
}
