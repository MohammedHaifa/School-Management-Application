"use client"

import { hasCompleteMarks } from "@/lib/dashboard/insight-data"
import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { examApi, type ExamSchedule, type ResultStudentEntry } from "@/lib/api/exams"
import { usePermissionStore } from "@/stores/permission-store"
import { useAuthStore } from "@/stores/auth-store"
import { InsightBars, InsightStack, InsightProgress, InsightPanel, Metric } from "./insight-charts"
import { Trophy, ChartColumn } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"

export function ExaminationInsights({ schedules, examCount, unavailable }: { schedules: ExamSchedule[]; examCount: number; unavailable: boolean }) {
  const [grade, setGrade] = useState("all")
  const [section, setSection] = useState("all")
  const [scheduleId, setScheduleId] = useState("")
  const permissions = usePermissionStore()
  const user = useAuthStore(s => s.user)
  const grades = Array.from(new Map(schedules.filter(s => s.section?.grade).map(s => [s.section!.grade!.id, s.section!.grade!.gradeName])).entries())
  const filtered = schedules.filter(s => (grade === "all" || s.section?.grade?.id === grade) && (section === "all" || s.sectionId === section))
  const sections = Array.from(new Map(schedules.filter(s => grade === "all" || s.section?.grade?.id === grade).map(s => [s.sectionId, s.section?.sectionName || "Section"])).entries())
  const selected = filtered.find(s => s.id === scheduleId) ?? filtered[0]
  const canResults = permissions.hasPermission("results:read") && permissions.isHrefEntitled("/results")
  const result = useQuery({ queryKey: ["section-dashboard-results", user?.id, selected?.id], enabled: !!selected && canResults && !unavailable, queryFn: async () => (await examApi.getScheduleResults(selected!.id)).data })
  // Only assessed students are included; incomplete records are shown separately.
  const students: ResultStudentEntry[] = result.data?.results ?? []
  const assessed = students.filter(hasCompleteMarks)
  const passed = assessed.filter(s => s.isPassed).length
  const subjectNames = Array.from(new Set(assessed.flatMap(s => s.subjectMarks.map(m => m.subjectName))))
  const performance = subjectNames.map(name => {
    const marks = assessed.flatMap(s => s.subjectMarks.filter(m => m.subjectName === name && m.maxMarks > 0))
    return { name, value: marks.length ? Math.round(marks.reduce((n, m) => n + (m.isAbsent ? 0 : Number(m.marksObtained) / m.maxMarks * 100), 0) / marks.length * 10) / 10 : 0 }
  })
  const selectClass = "rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground max-w-full"
  if (unavailable) return <p className="text-sm text-muted-foreground">Examination overview is unavailable. Retry loading this section.</p>
  return <div className="space-y-5">
    <div className="grid gap-4 sm:grid-cols-3">
      <Metric label="Exams" value={examCount} />
      <Metric label="Class schedules" value={filtered.length} />
      <Metric label="Completed schedules" value={filtered.filter(s => s.status === "completed").length} />
    </div>
    <div className="flex flex-wrap gap-3">
      <label className="space-x-2 text-sm">Class <select className={selectClass} value={grade} onChange={e => { setGrade(e.target.value); setSection("all"); setScheduleId("") }}>
        <option value="all">All classes</option>{grades.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
      </label>
      <label className="space-x-2 text-sm">Section <select className={selectClass} value={section} onChange={e => { setSection(e.target.value); setScheduleId("") }}>
        <option value="all">All sections</option>{sections.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
      </label>
      <label className="space-x-2 text-sm">Assessment <select className={selectClass} value={selected?.id || ""} onChange={e => setScheduleId(e.target.value)}>{!filtered.length && <option value="">No assessments</option>}{filtered.map(s => <option key={s.id} value={s.id}>{s.name} · {s.section?.grade?.gradeName} {s.section?.sectionName}</option>)}</select>
      </label>
    </div>
    {!canResults ? <p className="text-sm text-muted-foreground">Result access is required to view performance.</p> : result.isLoading ? <Skeleton className="h-64 rounded-2xl" /> : result.isError ? <p role="alert" className="text-sm text-destructive">Results could not be loaded. <button className="underline" onClick={() => result.refetch()}>Retry</button>
    </p> : <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Assessed students" value={assessed.length} detail={`${students.length - assessed.length} awaiting complete marks`} />
        <Metric label="Passed" value={passed} />
        <Metric label="Needs support" value={assessed.length - passed} />
        <Metric label="Pass percentage" value={assessed.length ? `${(passed / assessed.length * 100).toFixed(1)}%` : "—"} detail="Of students with complete marks" />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <InsightPanel title="Subject performance" description={`${selected?.name || "Select an assessment"} · average score (%) · absent marks count as zero`}>
          <InsightBars data={performance} unit="%" />
        </InsightPanel>
        <InsightPanel icon={Trophy} title="Results at a glance" description="Selected assessment · complete marks only">
          <InsightStack data={[{ name: "Passed", value: passed }, { name: "Needs support", value: assessed.length - passed }]} />
          <div className="mt-8"><InsightProgress maximum={100} unit="%" data={assessed.length ? [{ name: "Pass rate", value: Math.round(passed / assessed.length * 1000) / 10 }] : []} /></div>
        </InsightPanel>
      </div>
    </>}
  </div>
}
