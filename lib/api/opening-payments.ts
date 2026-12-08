import { config } from "@/lib/config"
import { ApiError, apiClient } from "./client"

export interface OpeningPaymentSummary {
  rows: number
  ready: number
  skipped: number
  unchanged: number
  concessions: number
  amount: number
  writes: number
  defaults: number
}

export interface OpeningPaymentImportResult {
  academicYear: { id: string; name: string } | null
  summary: OpeningPaymentSummary
  skipped: Array<{ row: number; message: string }>
  skippedCount: number
  unchanged: Array<{ row: number; message: string }>
  payments: Array<{
    row: number
    studentName: string
    termName: string
    amount: number
    paidOn: string
    paymentMethod: string
    receipt: string
  }>
  concessions: Array<{ studentName: string; amount: number; reason: string }>
}

export async function importOpeningPayments(
  file: File,
  academicYearId: string,
  preview = false,
): Promise<OpeningPaymentImportResult> {
  const formData = new FormData()
  formData.append("file", file)
  formData.append("academicYearId", academicYearId)
  const headers: Record<string, string> = {}
  const token = apiClient.getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  const response = await fetch(
    `${config.apiBaseUrl}/fee-payments/import${preview ? "?preview=true" : ""}`,
    { method: "POST", headers, body: formData, credentials: "include" },
  )
  const body = await response.json()
  if (!response.ok || body.status === "fail") {
    throw new ApiError(response.status, body.message || "Import failed", body.data)
  }
  return body.data as OpeningPaymentImportResult
}
