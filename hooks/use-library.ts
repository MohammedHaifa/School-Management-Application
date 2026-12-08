import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import {
  librarySettingsApi,
  libraryCategoriesApi,
  libraryTitlesApi,
  libraryCopiesApi,
  importLibraryAccessions,
  libraryIssuesApi,
  libraryBorrowersApi,
  libraryReportsApi,
  type LibrarySettings,
  type LibraryTitle,
  type LibraryCopy,
} from "@/lib/api/library"
import { toast } from "@/components/ui/sonner"

export function useLibrarySettings() {
  return useQuery({ queryKey: ["library-settings"], queryFn: () => librarySettingsApi.get() })
}

export function useUpdateLibrarySettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: Partial<LibrarySettings>) => librarySettingsApi.update(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["library-settings"] })
      toast.success("Library settings saved")
    },
    onError: (e: Error) => toast.error("Failed to save settings", { description: e.message }),
  })
}

export function useLibraryCategories() {
  return useQuery({ queryKey: ["library-categories"], queryFn: () => libraryCategoriesApi.list() })
}

export function useCreateLibraryCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: libraryCategoriesApi.create,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["library-categories"] })
      toast.success("Category created")
    },
    onError: (e: Error) => toast.error("Failed to create category", { description: e.message }),
  })
}

export function useUpdateLibraryCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { name?: string; description?: string } }) =>
      libraryCategoriesApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["library-categories"] })
      toast.success("Category updated")
    },
    onError: (e: Error) => toast.error("Failed to update category", { description: e.message }),
  })
}

export function useDeleteLibraryCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: libraryCategoriesApi.delete,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["library-categories"] })
      toast.success("Category deleted")
    },
    onError: (e: Error) => toast.error("Failed to delete category", { description: e.message }),
  })
}

export function useLibraryTitles(filters?: { q?: string; categoryId?: string }) {
  return useQuery({
    queryKey: ["library-titles", filters],
    queryFn: () => libraryTitlesApi.list(filters),
  })
}

export function useLibraryTitle(id: string) {
  return useQuery({
    queryKey: ["library-titles", id],
    queryFn: () => libraryTitlesApi.getById(id),
    enabled: !!id,
  })
}

export function useCreateLibraryTitle() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: Partial<LibraryTitle>) => libraryTitlesApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["library-titles"] })
      toast.success("Title created")
    },
    onError: (e: Error) => toast.error("Failed to create title", { description: e.message }),
  })
}

export function useUpdateLibraryTitle() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<LibraryTitle> }) => libraryTitlesApi.update(id, data),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ["library-titles"] })
      qc.invalidateQueries({ queryKey: ["library-titles", vars.id] })
      toast.success("Title updated")
    },
    onError: (e: Error) => toast.error("Failed to update title", { description: e.message }),
  })
}

export function useDeleteLibraryTitle() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: libraryTitlesApi.delete,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["library-titles"] })
      toast.success("Title deleted")
    },
    onError: (e: Error) => toast.error("Failed to delete title", { description: e.message }),
  })
}

export function useLibraryCopies(filters?: { accession?: string; status?: string; q?: string; titleId?: string }) {
  return useQuery({
    queryKey: ["library-copies", filters],
    queryFn: () => libraryCopiesApi.list(filters),
  })
}

export function useCreateLibraryCopy() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: libraryCopiesApi.create,
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["library-copies"] })
      qc.invalidateQueries({ queryKey: ["library-titles"] })
      const titleId = (res as { data?: LibraryCopy })?.data?.titleId
      if (titleId) qc.invalidateQueries({ queryKey: ["library-titles", titleId] })
      toast.success("Copy accessioned")
    },
    onError: (e: Error) => toast.error("Failed to add copy", { description: e.message }),
  })
}

export function useUpdateLibraryCopy() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<LibraryCopy> }) => libraryCopiesApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["library-copies"] })
      qc.invalidateQueries({ queryKey: ["library-titles"] })
      toast.success("Copy updated")
    },
    onError: (e: Error) => toast.error("Failed to update copy", { description: e.message }),
  })
}

export function useDeleteLibraryCopy() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: libraryCopiesApi.delete,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["library-copies"] })
      qc.invalidateQueries({ queryKey: ["library-titles"] })
      toast.success("Copy deleted")
    },
    onError: (e: Error) => toast.error("Failed to delete copy", { description: e.message }),
  })
}

export function useLibraryIssues(
  filters?: {
    status?: string
    studentId?: string
    teacherId?: string
    issuedOn?: string
    asOf?: string
  },
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: ["library-issues", filters],
    queryFn: () => libraryIssuesApi.list(filters),
    enabled: options?.enabled ?? true,
  })
}

export function useLibraryBorrower(kind: "student" | "staff" | null, id?: string) {
  return useQuery({
    queryKey: ["library-borrower", kind, id],
    queryFn: () => (kind === "staff" ? libraryBorrowersApi.staff(id!) : libraryBorrowersApi.student(id!)),
    enabled: Boolean(kind && id),
  })
}

function invalidateCirculation(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: ["library-issues"] })
  qc.invalidateQueries({ queryKey: ["library-copies"] })
  qc.invalidateQueries({ queryKey: ["library-titles"] })
  qc.invalidateQueries({ queryKey: ["library-borrower"] })
}

export function useIssueLibraryCopy() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: libraryIssuesApi.issue,
    onSuccess: () => {
      invalidateCirculation(qc)
      toast.success("Book issued")
    },
    onError: (e: Error) => toast.error("Could not issue book", { description: e.message }),
  })
}

export function useReturnLibraryCopy() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: libraryIssuesApi.return,
    onSuccess: () => {
      invalidateCirculation(qc)
      toast.success("Book returned")
    },
    onError: (e: Error) => toast.error("Could not return book", { description: e.message }),
  })
}

export function useRenewLibraryCopy() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: libraryIssuesApi.renew,
    onSuccess: () => {
      invalidateCirculation(qc)
      toast.success("Book renewed")
    },
    onError: (e: Error) => toast.error("Could not renew book", { description: e.message }),
  })
}

export function useMarkLibraryCopyLost() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: libraryIssuesApi.markLost,
    onSuccess: () => {
      invalidateCirculation(qc)
      toast.success("Copy marked lost")
    },
    onError: (e: Error) => toast.error("Could not mark lost", { description: e.message }),
  })
}

export function useLibraryAccessionReport() {
  return useQuery({ queryKey: ["library-report-accession"], queryFn: () => libraryReportsApi.accession() })
}

export function useLibraryIssuedReport() {
  return useQuery({ queryKey: ["library-report-issued"], queryFn: () => libraryReportsApi.issued() })
}

export function useLibraryOverdueReport() {
  return useQuery({ queryKey: ["library-report-overdue"], queryFn: () => libraryReportsApi.overdue() })
}

export function useImportLibraryAccessions() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ file, preview }: { file: File; preview?: boolean }) =>
      importLibraryAccessions(file, Boolean(preview)),
    onSuccess: (result, vars) => {
      if (vars.preview) return
      qc.invalidateQueries({ queryKey: ["library-titles"] })
      qc.invalidateQueries({ queryKey: ["library-copies"] })
      qc.invalidateQueries({ queryKey: ["library-categories"] })
      toast.success(
        `Imported ${result.created?.copies ?? 0} copies` +
          (result.created?.titles ? ` (${result.created.titles} new titles)` : ""),
      )
    },
    onError: (e: Error) => toast.error("Import failed", { description: e.message }),
  })
}
