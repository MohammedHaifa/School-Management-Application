import { libraryCalendarDate } from "@/lib/backend/modules/library/library-dates.js"

export function isOverdueLoan(loan: { status?: string; dueAt?: string | null }, now = new Date()) {
  // Library due dates are civil dates. A book due today is not overdue yet.
  return loan.status === "issued" && !!loan.dueAt && loan.dueAt.slice(0, 10) < libraryCalendarDate(now)
}
export function percentageChange(current: number, previous: number): number | null {
  return previous > 0 ? Math.round((current - previous) / previous * 1000) / 10 : null
}
export function hasCompleteMarks(student: { subjectMarks: { isAbsent: boolean; marksObtained?: number | null }[] }) {
  return student.subjectMarks.length > 0 && student.subjectMarks.every(mark => mark.isAbsent || mark.marksObtained != null)
}
