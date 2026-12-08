import { apiClient } from "./client"

export type LearnBook = {
  id: string
  board: string
  grade: number
  subject: string
  subjectCanon?: string
  title: string
  edition: string
  language: string
  status: string
  revision: number
  draftRevision: number | null
  sourceFiles?: LearnSourceFile[]
  chapters?: LearnChapter[]
  ingestJobs?: LearnIngestJob[]
  createdAt?: string
  updatedAt?: string
}

export type LearnChapter = {
  id: string
  bookId: string
  revision: number
  number: number
  title: string
  startPage: number | null
  endPage: number | null
}

export type LearnIngestJob = {
  id?: string
  jobId?: string
  status: string
  gcsUri?: string
  pages?: number
  chapters?: number
  chunks?: number
  percent?: number | null
  stage?: string | null
  error?: string
}

export function latestIngestJob(book?: LearnBook | null): LearnIngestJob | null {
  const jobs = book?.ingestJobs
  if (!jobs?.length) return null
  return jobs[0]
}

export function ingestIsActive(job?: LearnIngestJob | null) {
  const status = job?.status
  return status === "queued" || status === "running"
}

export type LearnBoard = { slug: string; name: string }

export type LearnSourceFile = { gcsUri: string; filename: string }

export type LearnChapterMapRow = {
  number: number
  title: string
  startPage: number
  endPage: number
}

export const learnCatalogApi = {
  boards: () => apiClient.get<{ items: LearnBoard[] }>("/platform/learn/catalog/boards"),
  createBoard: (body: { slug: string; name: string }) =>
    apiClient.post<LearnBoard>("/platform/learn/catalog/boards", body),
  listBooks: (params?: Record<string, string>) =>
    apiClient.get<{ items: LearnBook[] }>("/platform/learn/catalog/books", params),
  getBook: (id: string) => apiClient.get<LearnBook>(`/platform/learn/catalog/books/${id}`),
  createBook: (body: {
    board: string
    grade: number
    subject: string
    title: string
    edition?: string
    language?: string
  }) => apiClient.post<LearnBook>("/platform/learn/catalog/books", body),
  publish: (id: string) => apiClient.post<LearnBook>(`/platform/learn/catalog/books/${id}/publish`),
  unpublish: (id: string) => apiClient.post<LearnBook>(`/platform/learn/catalog/books/${id}/unpublish`),
  rollback: (id: string) => apiClient.post<LearnBook>(`/platform/learn/catalog/books/${id}/rollback`),
  reindex: (id: string) => apiClient.post<LearnIngestJob>(`/platform/learn/catalog/books/${id}/reindex`),
  remove: (id: string) => apiClient.delete<void>(`/platform/learn/catalog/books/${id}`),
  patchBook: (id: string, body: { sourceFiles?: LearnSourceFile[] }) =>
    apiClient.patch<LearnBook>(`/platform/learn/catalog/books/${id}`, body),
}

export const learnIngestApi = {
  start: (body: {
    bookId: string
    gcsUri?: string
    files?: LearnSourceFile[]
    replaceDraft?: boolean
    chapterMap?: LearnChapterMapRow[]
  }) => apiClient.post<LearnIngestJob>("/platform/learn/ingest", body),
  get: (jobId: string) => apiClient.get<LearnIngestJob>(`/platform/learn/ingest/${jobId}`),
  presign: (body: { bookId: string; filename: string; contentType: string; size: number }) =>
    apiClient.post<{
      uploadUrl: string
      gcsUri: string
      mode: "signed" | "resumable"
      headers: Record<string, string>
    }>("/platform/learn/uploads/presigned-url", body),
  preview: (gcsUri: string) =>
    apiClient.get<{ url: string }>("/platform/learn/uploads/preview", { gcsUri }),
}
