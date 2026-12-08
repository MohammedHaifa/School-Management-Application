"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { platformSyllabusApi } from "@/lib/api/platform-syllabus"
import type { PlatformSyllabusStatus } from "@/lib/api/platform-syllabus"

export function usePlatformSyllabi() {
  return useQuery({
    queryKey: ["platform-syllabi"],
    queryFn: async () => {
      const res = await platformSyllabusApi.list()
      return res.data?.rows ?? []
    },
  })
}

export function usePlatformSyllabus(id?: string) {
  return useQuery({
    queryKey: ["platform-syllabi", id],
    queryFn: async () => {
      const res = await platformSyllabusApi.get(id!)
      return res.data
    },
    enabled: !!id,
  })
}

export function usePlatformGrade(gradeId?: string) {
  return useQuery({
    queryKey: ["platform-grades", gradeId],
    queryFn: async () => {
      const res = await platformSyllabusApi.getGrade(gradeId!)
      return res.data
    },
    enabled: !!gradeId,
  })
}

export function usePlatformSubject(subjectId?: string) {
  return useQuery({
    queryKey: ["platform-subjects", subjectId],
    queryFn: async () => {
      const res = await platformSyllabusApi.getSubject(subjectId!)
      return res.data
    },
    enabled: !!subjectId,
  })
}

export function useCreatePlatformSyllabus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: { name: string; description?: string; status?: PlatformSyllabusStatus }) =>
      platformSyllabusApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["platform-syllabi"] })
      toast.success("Syllabus created")
    },
    onError: (error: Error) => toast.error(error.message || "Could not create syllabus"),
  })
}

export function useUpdatePlatformSyllabus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string
      data: Partial<{ name: string; description: string | null; status: PlatformSyllabusStatus }>
    }) => platformSyllabusApi.update(id, data),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: ["platform-syllabi"] })
      qc.invalidateQueries({ queryKey: ["platform-syllabi", vars.id] })
      toast.success("Syllabus updated")
    },
    onError: (error: Error) => toast.error(error.message || "Could not update syllabus"),
  })
}

export function useDeletePlatformSyllabus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => platformSyllabusApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["platform-syllabi"] })
      toast.success("Syllabus deleted")
    },
    onError: (error: Error) => toast.error(error.message || "Could not delete syllabus"),
  })
}

export function useCreatePlatformGrade() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ syllabusId, name }: { syllabusId: string; name: string }) =>
      platformSyllabusApi.createGrade(syllabusId, { name }),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: ["platform-syllabi", vars.syllabusId] })
      toast.success("Grade added")
    },
    onError: (error: Error) => toast.error(error.message || "Could not add grade"),
  })
}

export function useDeletePlatformGrade() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ gradeId }: { gradeId: string; syllabusId: string }) =>
      platformSyllabusApi.removeGrade(gradeId),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: ["platform-syllabi", vars.syllabusId] })
      qc.invalidateQueries({ queryKey: ["platform-grades", vars.gradeId] })
      toast.success("Grade deleted")
    },
    onError: (error: Error) => toast.error(error.message || "Could not delete grade"),
  })
}

export function useCreatePlatformSubject() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ gradeId, name }: { gradeId: string; syllabusId: string; name: string }) =>
      platformSyllabusApi.createSubject(gradeId, { name }),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: ["platform-syllabi", vars.syllabusId] })
      qc.invalidateQueries({ queryKey: ["platform-grades", vars.gradeId] })
      toast.success("Subject added")
    },
    onError: (error: Error) => toast.error(error.message || "Could not add subject"),
  })
}

export function useDeletePlatformSubject() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (vars: { subjectId: string; gradeId: string; syllabusId: string }) =>
      platformSyllabusApi.removeSubject(vars.subjectId),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: ["platform-syllabi", vars.syllabusId] })
      qc.invalidateQueries({ queryKey: ["platform-grades", vars.gradeId] })
      toast.success("Subject deleted")
    },
    onError: (error: Error) => toast.error(error.message || "Could not delete subject"),
  })
}

export function useCreatePlatformUnit() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ subjectId, title }: { subjectId: string; title: string }) =>
      platformSyllabusApi.createUnit(subjectId, { title }),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: ["platform-subjects", vars.subjectId] })
      toast.success("Unit added")
    },
    onError: (error: Error) => toast.error(error.message || "Could not add unit"),
  })
}

export function useDeletePlatformUnit() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ unitId }: { unitId: string; subjectId: string }) =>
      platformSyllabusApi.removeUnit(unitId),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: ["platform-subjects", vars.subjectId] })
      toast.success("Unit deleted")
    },
    onError: (error: Error) => toast.error(error.message || "Could not delete unit"),
  })
}

export function useCreatePlatformTopic() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ unitId, title }: { unitId: string; subjectId: string; title: string }) =>
      platformSyllabusApi.createTopic(unitId, { title }),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: ["platform-subjects", vars.subjectId] })
      toast.success("Topic added")
    },
    onError: (error: Error) => toast.error(error.message || "Could not add topic"),
  })
}

export function useDeletePlatformTopic() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ topicId }: { topicId: string; subjectId: string }) =>
      platformSyllabusApi.removeTopic(topicId),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: ["platform-subjects", vars.subjectId] })
      toast.success("Topic deleted")
    },
    onError: (error: Error) => toast.error(error.message || "Could not delete topic"),
  })
}

export function useSyncGradeFromTextbooks() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ gradeId }: { gradeId: string; syllabusId: string }) => {
      const res = await platformSyllabusApi.syncTextbooks(gradeId)
      return res
    },
    onSuccess: (res, vars) => {
      qc.invalidateQueries({ queryKey: ["platform-syllabi", vars.syllabusId] })
      qc.invalidateQueries({ queryKey: ["platform-grades", vars.gradeId] })
      toast.success(res.message || "Synced with textbooks")
    },
    onError: (error: Error) => toast.error(error.message || "Could not sync textbooks"),
  })
}

export function useImportPlatformGrade() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ gradeId, file }: { gradeId: string; syllabusId: string; file: File }) =>
      platformSyllabusApi.importGrade(gradeId, file),
    onSuccess: (result, vars) => {
      qc.invalidateQueries({ queryKey: ["platform-syllabi", vars.syllabusId] })
      qc.invalidateQueries({ queryKey: ["platform-grades", vars.gradeId] })
      if (result.success) {
        toast.success(`Imported ${result.summary.created} row(s)`, {
          description: result.summary.skipped ? `${result.summary.skipped} already existed` : undefined,
        })
      } else {
        toast.error("Import finished with errors", {
          description: `${result.summary.failed} failed, ${result.summary.created} created`,
        })
      }
    },
    onError: (error: Error) => toast.error(error.message || "Import failed"),
  })
}
