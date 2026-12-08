"use client"

import { useParams } from "next/navigation"
import { ExamScheduleForm } from "@/components/exams/exam-schedule-form"

export default function EditSchedulePage() {
  const params = useParams()
  const scheduleId = params.scheduleId as string

  return <ExamScheduleForm mode="edit" scheduleId={scheduleId} />
}
