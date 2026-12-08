import { config } from "@/lib/config"
import { apiClient, ApiError } from "./client"

function buildUrl(path: string) {
  const base = config.apiBaseUrl.startsWith("/")
    ? `${typeof window !== "undefined" ? window.location.origin : ""}${config.apiBaseUrl}`
    : config.apiBaseUrl
  return `${base}${path}`
}

async function fetchPdf(path: string, fallbackName: string) {
  const headers = new Headers()
  const token = apiClient.getToken()
  if (token) headers.set("Authorization", `Bearer ${token}`)

  const res = await fetch(buildUrl(path), {
    method: "GET",
    credentials: "include",
    headers,
  })

  if (!res.ok) {
    const error = await res.json().catch(() => ({ message: "Download failed" }))
    throw new ApiError(res.status, error.message || "Download failed", error)
  }

  const blob = await res.blob()
  const disposition = res.headers.get("Content-Disposition") || ""
  const match = disposition.match(/filename="([^"]+)"/)
  const filename = match?.[1] || fallbackName
  return { blob, filename }
}

export async function downloadPdf(path: string, fallbackName: string) {
  const { blob, filename } = await fetchPdf(path, fallbackName)
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

/** Open PDF in a new tab and trigger the browser print dialog. */
export async function printPdf(path: string, fallbackName: string) {
  const { blob } = await fetchPdf(path, fallbackName)
  const url = URL.createObjectURL(blob)
  const win = window.open(url, "_blank", "noopener,noreferrer")
  if (!win) {
    URL.revokeObjectURL(url)
    throw new Error("Pop-up blocked. Allow pop-ups to print, or use Download PDF.")
  }
  const revoke = () => {
    try {
      URL.revokeObjectURL(url)
    } catch {
      /* ignore */
    }
  }
  // Revoke after print dialog / tab close; keep URL alive long enough for the viewer.
  win.addEventListener?.("load", () => {
    try {
      win.focus()
      win.print()
    } catch {
      /* browser may print via PDF viewer UI */
    }
  })
  setTimeout(revoke, 60_000)
}

export const printDocumentsApi = {
  feeReceipt: (paymentId: string) =>
    downloadPdf(`/print/fee-receipt/${paymentId}`, `fee-receipt-${paymentId.slice(0, 8)}.pdf`),
  printFeeReceipt: (paymentId: string) =>
    printPdf(`/print/fee-receipt/${paymentId}`, `fee-receipt-${paymentId.slice(0, 8)}.pdf`),
  feeStatement: (studentId: string) =>
    downloadPdf(`/print/fee-statement/${studentId}`, `fee-statement-${studentId.slice(0, 8)}.pdf`),
  storeBill: (orderId: string) =>
    downloadPdf(`/print/store-bill/${orderId}`, `store-bill-${orderId.slice(0, 8)}.pdf`),
  sample: () => downloadPdf("/print/sample", "letterhead-sample.pdf"),
  reportCard: (scheduleId: string) =>
    downloadPdf(`/print/report-card/${scheduleId}`, `results-${scheduleId.slice(0, 8)}.pdf`),
  studentReportCard: (studentId: string, examId?: string) =>
    downloadPdf(
      `/print/report-card/student/${studentId}${examId ? `?examId=${encodeURIComponent(examId)}` : ""}`,
      `report-card-${studentId.slice(0, 8)}.pdf`,
    ),
  examTimetable: (scheduleId: string) =>
    downloadPdf(`/print/exam-timetable/${scheduleId}`, `exam-timetable-${scheduleId.slice(0, 8)}.pdf`),
  attendanceRegister: (sectionId: string, month: number, year: number) =>
    downloadPdf(
      `/print/attendance-register?sectionId=${encodeURIComponent(sectionId)}&month=${month}&year=${year}`,
      `attendance-${year}-${String(month).padStart(2, "0")}.pdf`,
    ),
  attendanceStudent: (enrollmentId: string, month: number, year: number) =>
    downloadPdf(
      `/print/attendance-student/${enrollmentId}?month=${month}&year=${year}`,
      `attendance-${enrollmentId.slice(0, 8)}.pdf`,
    ),
  timetable: (sectionId: string, academicYearId: string, structureId?: string) =>
    downloadPdf(
      `/print/timetable?sectionId=${encodeURIComponent(sectionId)}&academicYearId=${encodeURIComponent(academicYearId)}${
        structureId ? `&structureId=${encodeURIComponent(structureId)}` : ""
      }`,
      `timetable-${sectionId.slice(0, 8)}.pdf`,
    ),
  studentTimetable: (studentId: string) =>
    downloadPdf(`/print/timetable/student/${studentId}`, `timetable-${studentId.slice(0, 8)}.pdf`),
  idCardSample: () => downloadPdf("/print/id-cards/sample", "id-card-sample.pdf"),
  certificateSample: (typeId: string) =>
    downloadPdf(
      `/print/certificates/sample?typeId=${encodeURIComponent(typeId)}`,
      "certificate-sample.pdf",
    ),
  certificate: (typeId: string, studentId: string) =>
    downloadPdf(
      `/print/certificates?typeId=${encodeURIComponent(typeId)}&studentId=${encodeURIComponent(studentId)}`,
      `certificate-${studentId.slice(0, 8)}.pdf`,
    ),
}
