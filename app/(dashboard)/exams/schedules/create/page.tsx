"use client"

import { Suspense } from "react"
import { ExamScheduleForm } from "@/components/exams/exam-schedule-form"
import { Loader2 } from "lucide-react"

export default function CreateSchedulePage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-24">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <ExamScheduleForm mode="create" />
    </Suspense>
  )
}
