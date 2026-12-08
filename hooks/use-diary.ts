import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { diaryApi } from "@/lib/api/diary"
import type { CreateDiaryEntryRequest, DiaryEntry, ParentDiaryChild } from "@/lib/api/diary"
import { toast } from "@/components/ui/sonner"

export function useDiaryEntry(id: string | null) {
  return useQuery<DiaryEntry>({
    queryKey: ["diary-entry", id],
    queryFn: async () => {
      const res = await diaryApi.getEntry(id!)
      return res.data
    },
    enabled: !!id,
  })
}

export function useDiaryEntries(filters?: Record<string, string>) {
  return useQuery<DiaryEntry[]>({
    queryKey: ["diary-entries", filters],
    queryFn: async () => {
      const res = await diaryApi.listEntries(filters)
      return res.data.rows
    },
    enabled: !!(filters?.academicYearId && (filters?.sectionId || filters?.entryDate)),
  })
}

export function useCreateDiaryEntry() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: CreateDiaryEntryRequest) => diaryApi.createEntry(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["diary-entries"] })
      qc.invalidateQueries({ queryKey: ["milestone-progress"] })
      qc.invalidateQueries({ queryKey: ["parent-diary"] })
      toast.success("Diary entry saved")
    },
    onError: (e: Error) => toast.error(e.message || "Failed to create entry"),
  })
}

export function useUpdateDiaryEntry() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<CreateDiaryEntryRequest> }) =>
      diaryApi.updateEntry(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["diary-entries"] })
      qc.invalidateQueries({ queryKey: ["diary-entry"] })
      qc.invalidateQueries({ queryKey: ["parent-diary"] })
      qc.invalidateQueries({ queryKey: ["milestone-progress"] })
      toast.success("Diary entry updated")
    },
    onError: (e: Error) => toast.error(e.message || "Failed to update entry"),
  })
}

export function useDeleteDiaryEntry() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => diaryApi.deleteEntry(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["diary-entries"] })
      qc.invalidateQueries({ queryKey: ["milestone-progress"] })
      toast.success("Diary entry deleted")
    },
    onError: (e: Error) => toast.error(e.message || "Failed to delete entry"),
  })
}

export function useParentDiary(filters?: Record<string, string>) {
  return useQuery<ParentDiaryChild[]>({
    queryKey: ["parent-diary", filters],
    queryFn: async () => {
      const res = await diaryApi.getParentDiary(filters)
      return res.data
    },
  })
}

export function useParentDiaryAck() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      entryId,
      seen,
      done,
    }: {
      entryId: string
      seen?: boolean
      done?: boolean
    }) => diaryApi.parentAcknowledge(entryId, { seen, done }),
    onSuccess: (_r, vars) => {
      qc.invalidateQueries({ queryKey: ["parent-diary"] })
      qc.invalidateQueries({ queryKey: ["diary-entries"] })
      toast.success(vars.done ? "Marked as done" : "Marked as seen")
    },
    onError: (e: Error) => toast.error(e.message || "Failed to acknowledge"),
  })
}
