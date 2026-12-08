"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { ApiError } from "@/lib/api/client"
import { ingestIsActive, latestIngestJob, learnCatalogApi, type LearnBook } from "@/lib/api/learn"

export function useLearnBooks() {
  return useQuery({
    queryKey: ["learn-books"],
    queryFn: async () => {
      const res = await learnCatalogApi.listBooks()
      return (res as { items?: LearnBook[] }).items ?? []
    },
    refetchInterval: (query) => {
      const books = query.state.data as LearnBook[] | undefined
      return books?.some((book) => ingestIsActive(latestIngestJob(book))) ? 2000 : false
    },
  })
}

export function useLearnBook(id?: string) {
  return useQuery({
    queryKey: ["learn-books", id],
    queryFn: async () => {
      return (await learnCatalogApi.getBook(id!)) as LearnBook
    },
    enabled: !!id,
    retry: (count, error) =>
      !(error instanceof ApiError && error.status === 404) && count < 2,
    refetchInterval: (query) =>
      ingestIsActive(latestIngestJob(query.state.data as LearnBook | undefined)) ? 2000 : false,
  })
}

export function useLearnBoards() {
  return useQuery({
    queryKey: ["learn-boards"],
    queryFn: async () => {
      const res = await learnCatalogApi.boards()
      return (res as { items?: { slug: string; name: string }[] }).items ?? []
    },
  })
}

export function useCreateLearnBook() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: learnCatalogApi.createBook,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["learn-books"] })
      toast.success("Book created")
    },
    onError: (error: Error) => toast.error(error.message || "Could not create book"),
  })
}

export function useDeleteLearnBook() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => learnCatalogApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["learn-books"] })
      toast.success("Textbook deleted")
    },
    onError: (error: Error) => toast.error(error.message || "Could not delete textbook"),
  })
}

export function useLearnBookAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      action,
    }: {
      id: string
      action: "publish" | "unpublish" | "rollback" | "reindex"
    }) => {
      if (action === "publish") return learnCatalogApi.publish(id)
      if (action === "unpublish") return learnCatalogApi.unpublish(id)
      if (action === "rollback") return learnCatalogApi.rollback(id)
      return learnCatalogApi.reindex(id)
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ["learn-books"] })
      qc.invalidateQueries({ queryKey: ["learn-books", vars.id] })
      toast.success(vars.action === "reindex" ? "Reindex queued" : `Book ${vars.action}ed`)
    },
    onError: (error: Error) => toast.error(error.message || "Action failed"),
  })
}
