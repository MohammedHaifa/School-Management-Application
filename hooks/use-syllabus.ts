import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { syllabusApi } from "@/lib/api/syllabus"
import type {
  CreateSyllabusPlanRequest,
  ParentSyllabusChild,
  SyllabusPlan,
  SyllabusPlanStatus,
  SyllabusTitleTag,
  SyllabusTopicStatus,
  SyllabusTitleTagKind,
  SyllabusUnit,
  SyllabusTopic,
} from "@/lib/api/syllabus"
import { toast } from "@/components/ui/sonner"

export function useSyllabusPlans(filters?: Record<string, string>, options?: { enabled?: boolean }) {
  return useQuery<SyllabusPlan[]>({
    queryKey: ["syllabus-plans", filters],
    queryFn: async () => {
      const res = await syllabusApi.listPlans(filters)
      return res.data.rows
    },
    enabled: options?.enabled ?? !!(filters?.academicYearId || filters?.subjectId),
  })
}

export function useSyllabusPlan(id: string | null) {
  return useQuery<SyllabusPlan>({
    queryKey: ["syllabus-plans", id],
    queryFn: async () => {
      const res = await syllabusApi.getPlan(id!)
      return res.data
    },
    enabled: !!id,
  })
}

export function useSyllabusTitleTags(
  kind: SyllabusTitleTagKind,
  subjectId: string | null | undefined,
  q?: string
) {
  return useQuery<SyllabusTitleTag[]>({
    queryKey: ["syllabus-title-tags", kind, subjectId || "", q || ""],
    queryFn: async () => {
      const res = await syllabusApi.listTitleTags(kind, subjectId!, q)
      return res.data.rows
    },
    enabled: !!subjectId,
    staleTime: 30_000,
  })
}

export function useCreateSyllabusPlan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: CreateSyllabusPlanRequest) => syllabusApi.createPlan(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["syllabus-plans"] })
      toast.success("Syllabus plan created")
    },
    onError: (e: Error) => toast.error(e.message || "Failed to create plan"),
  })
}

export function useUpdateSyllabusPlan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string
      data: { title?: string | null; status?: SyllabusPlanStatus }
    }) => syllabusApi.updatePlan(id, data),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: ["syllabus-plans"] })
      qc.invalidateQueries({ queryKey: ["syllabus-plans", vars.id] })
      toast.success("Plan updated")
    },
    onError: (e: Error) => toast.error(e.message || "Failed to update plan"),
  })
}

export function useDeleteSyllabusPlan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => syllabusApi.deletePlan(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["syllabus-plans"] })
      toast.success("Plan deleted")
    },
    onError: (e: Error) => toast.error(e.message || "Failed to delete plan"),
  })
}

export function useAddSyllabusUnit() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      planId,
      title,
    }: {
      planId: string
      title: string
    }) => syllabusApi.addUnit(planId, { title }),
    onSuccess: (_r, vars) => {
      qc.invalidateQueries({ queryKey: ["syllabus-plans", vars.planId] })
      qc.invalidateQueries({ queryKey: ["syllabus-plans"] })
      qc.invalidateQueries({ queryKey: ["syllabus-title-tags"] })
      toast.success("Chapter added")
    },
    onError: (e: Error) => toast.error(e.message || "Failed to add chapter"),
  })
}

export function useUpdateSyllabusUnit() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      unitId,
      planId,
      title,
    }: {
      unitId: string
      planId: string
      title: string
    }) => syllabusApi.updateUnit(unitId, { title }),
    onSuccess: (_r, vars) => {
      qc.invalidateQueries({ queryKey: ["syllabus-plans", vars.planId] })
      qc.invalidateQueries({ queryKey: ["syllabus-plans"] })
      qc.invalidateQueries({ queryKey: ["syllabus-title-tags"] })
      toast.success("Chapter updated")
    },
    onError: (e: Error) => toast.error(e.message || "Failed to update chapter"),
  })
}

export function useDeleteSyllabusUnit() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ unitId, planId }: { unitId: string; planId: string }) =>
      syllabusApi.deleteUnit(unitId),
    onSuccess: (_r, vars) => {
      qc.invalidateQueries({ queryKey: ["syllabus-plans", vars.planId] })
      qc.invalidateQueries({ queryKey: ["syllabus-plans"] })
      toast.success("Chapter removed")
    },
    onError: (e: Error) => toast.error(e.message || "Failed to delete chapter"),
  })
}

export function useAddSyllabusTopic() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      unitId,
      planId,
      title,
    }: {
      unitId: string
      planId: string
      title: string
    }) => syllabusApi.addTopic(unitId, { title }),
    onSuccess: (_r, vars) => {
      qc.invalidateQueries({ queryKey: ["syllabus-plans", vars.planId] })
      qc.invalidateQueries({ queryKey: ["syllabus-plans"] })
      qc.invalidateQueries({ queryKey: ["syllabus-title-tags"] })
      toast.success("Topic added")
    },
    onError: (e: Error) => toast.error(e.message || "Failed to add topic"),
  })
}

export function useUpdateSyllabusTopic() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      topicId,
      planId,
      title,
    }: {
      topicId: string
      planId: string
      title: string
    }) => syllabusApi.updateTopic(topicId, { title }),
    onSuccess: (_r, vars) => {
      qc.invalidateQueries({ queryKey: ["syllabus-plans", vars.planId] })
      qc.invalidateQueries({ queryKey: ["syllabus-plans"] })
      qc.invalidateQueries({ queryKey: ["syllabus-title-tags"] })
      toast.success("Topic updated")
    },
    onError: (e: Error) => toast.error(e.message || "Failed to update topic"),
  })
}

export function useDeleteSyllabusTopic() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ topicId, planId }: { topicId: string; planId: string }) =>
      syllabusApi.deleteTopic(topicId),
    onSuccess: (_r, vars) => {
      qc.invalidateQueries({ queryKey: ["syllabus-plans", vars.planId] })
      qc.invalidateQueries({ queryKey: ["syllabus-plans"] })
      toast.success("Topic removed")
    },
    onError: (e: Error) => toast.error(e.message || "Failed to delete topic"),
  })
}

export function useUpdateTopicStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      topicId,
      planId,
      status,
    }: {
      topicId: string
      planId: string
      status: SyllabusTopicStatus
    }) => syllabusApi.updateTopicStatus(topicId, status),
    onSuccess: (_r, vars) => {
      qc.invalidateQueries({ queryKey: ["syllabus-plans", vars.planId] })
      qc.invalidateQueries({ queryKey: ["syllabus-plans"] })
      toast.success("Progress updated")
    },
    onError: (e: Error) => toast.error(e.message || "Failed to update status"),
  })
}

export function useParentSyllabus(enrollmentId?: string) {
  return useQuery<ParentSyllabusChild[]>({
    queryKey: ["parent-syllabus", enrollmentId || "all"],
    queryFn: async () => {
      const res = await syllabusApi.getParentSyllabus(enrollmentId)
      return res.data
    },
  })
}

// re-export types used by pages
export type { SyllabusPlan, SyllabusUnit, SyllabusTopic, ParentSyllabusChild }
