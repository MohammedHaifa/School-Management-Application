import type { StudentFee } from "@/lib/api/fees"

export function customizeStudentFeeHref(studentFee: Pick<StudentFee, "enrollmentId" | "enrollment">) {
  const params = new URLSearchParams()
  params.set("enrollmentId", studentFee.enrollmentId)
  const sectionId = studentFee.enrollment?.section?.id
  const gradeId = studentFee.enrollment?.section?.grade?.id
  const courseId = studentFee.enrollment?.section?.grade?.courseId
  const studentName = `${studentFee.enrollment?.student?.firstName || ""} ${studentFee.enrollment?.student?.lastName || ""}`.trim()
  const rollNumber = studentFee.enrollment?.rollNumber
  if (sectionId) params.set("sectionId", sectionId)
  if (gradeId) params.set("gradeId", gradeId)
  if (courseId) params.set("courseId", courseId)
  if (studentName) params.set("studentName", studentName)
  if (rollNumber) params.set("rollNumber", rollNumber)
  if (studentFee.enrollment?.schoolTransportOptedIn) params.set("schoolTransportOptedIn", "1")
  if (studentFee.enrollment?.hostelOptedIn) params.set("hostelOptedIn", "1")
  return `/student-fees/create?${params.toString()}`
}
