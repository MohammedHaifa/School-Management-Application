"use client"

import { useState } from "react"
import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import { ArrowRight, BookOpen, RefreshCw, LayoutDashboard, ChartPie, TrendingUp, Layers, Bus, CalendarDays } from "lucide-react"
import { apiClient } from "@/lib/api/client"
import { isOverdueLoan } from "@/lib/dashboard/insight-data"
import { unwrapList } from "@/lib/api/library"
import { moduleInsights } from "@/lib/dashboard/module-insights"
import { usePermissionStore } from "@/stores/permission-store"
import { useAuthStore } from "@/stores/auth-store"
import { navItemAllowed, useNavGroups } from "@/hooks/use-nav-groups"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { InsightPanel, InsightBars, InsightDonut, InsightProgress, InsightArea, InsightStack, InsightWeekGrid, Metric, chartColors } from "./insight-charts"
import { ExaminationInsights } from "./examination-insights"

// Read models vary across modules; only known presentation fields are inspected.
type Row = Record<string, any>
const countBy = (rows: Row[], field: (r: Row) => string) => Object.entries(rows.reduce<Record<string, number>>((out, row) => { const key = field(row); out[key] = (out[key] || 0) + 1; return out }, {})).map(([name, value]) => ({ name, value }))
const titleOf = (row: Row) => row.title || row.name || row.fullName || [row.firstName, row.lastName].filter(Boolean).join(" ") || row.roomNumber || row.subjectName || row.courseName || row.registrationNumber || "Record"
const statusOf = (row: Row) => String(row.status || (typeof row.isActive === "boolean" ? row.isActive ? "Active" : "Inactive" : "Recorded")).replace(/_/g, " ")
const demoTitles = ["The World of Science", "A Journey Through History", "Mathematics in Everyday Life", "Stories to Inspire", "Our Living Planet", "The Art of Language"].map((title, i) => ({ id: `demo-${i}`, title, author: "Sample school collection", category: { name: ["Science", "History", "Mathematics", "Fiction", "Science", "Language"][i] } }))
const demoCopies = Array.from({ length: 120 }, (_, i) => ({ id: `copy-${i}`, titleId: demoTitles[i % 6].id, status: i < 82 ? "available" : i < 112 ? "issued" : "damaged" }))
const demoLoans = Array.from({ length: 46 }, (_, i) => ({ id: `loan-${i}`, status: i < 30 ? "issued" : "returned", borrowerName: `Sample reader ${i + 1}`, dueAt: new Date(Date.now() + (i < 7 ? -3 : 8) * 86400000).toISOString(), copy: { title: demoTitles[i % 6] } }))

export function ModuleDashboard({ module }: { module: string }) {
  const definition = moduleInsights[module]
  const permissions = usePermissionStore()
  const user = useAuthStore(s => s.user)
  const nav = useNavGroups()
  const [preview, setPreview] = useState(false)
  const [filter, setFilter] = useState("all")
  const [section, setSection] = useState("all")
  const allowed = (permission: string, href: string) => permissions.isLoaded && permissions.hasPermission(permission) && permissions.isHrefEntitled(href)
  const sources = definition?.sources.filter(s => allowed(s.permission, s.href)) ?? []
  const links = nav.find(g => g.title === definition?.title)?.items.filter(item => navItemAllowed(item, (code) => permissions.hasPermission(code), (code) => permissions.hasExactPermission(code)) && permissions.isHrefEntitled(item.href)) ?? []
  const query = useQuery({
    queryKey: ["module-insights", module, user?.id, sources.map(s => s.endpoint).join(",")],
    enabled: permissions.isLoaded && links.length > 0 && sources.length > 0,
    queryFn: async () => {
      const results = await Promise.allSettled(sources.map(async s => {
        const response = await apiClient.get<{ data?: { items?: Row[]; total?: number; limit?: number } }>(s.endpoint)
        const payload = response.data
        const rows = payload?.items ? [...payload.items] : unwrapList<Row>(response)
        // Communication lists are paginated. Fetch all pages before presenting totals.
        if (payload?.items && payload.total != null) {
          while (rows.length < payload.total) {
            const page = await apiClient.get<{ data: { items: Row[] } }>(s.endpoint, { offset: String(rows.length), limit: String(payload.limit || 50) })
            if (!page.data.items.length) throw new Error("Incomplete record list")
            rows.push(...page.data.items)
          }
        }
        return { label: s.label, rows }
      }))
      return results.map((result, i) => result.status === "fulfilled" ? { ...result.value, error: false } : { label: sources[i].label, rows: [] as Row[], error: true })
    },
  })
  if (!definition) return <p>Section not found.</p>
  if (!permissions.isLoaded) return <Skeleton className="h-80 rounded-2xl" />
  if (!links.length) return <p className="text-muted-foreground">You do not have access to this section.</p>
  const datasets: { label: string; rows: Row[]; error: boolean }[] = query.data ?? []
  const failed = datasets.filter(d => d.error)
  const rowsFor = (name: string): Row[] => datasets.find(d => d.label === name)?.rows ?? []
  const library = module === "library"
  const titles = preview ? demoTitles : rowsFor("Titles")
  const allCopies = preview ? demoCopies : rowsFor("Copies")
  // Copy records include every open loan; the issues history endpoint is capped at 200.
  const allLoans: Row[] = preview ? demoLoans : allCopies.filter(c => c.openIssue).map(c => ({ ...c.openIssue, copy: { title: c.title } }))
  const selectedTitles = filter === "all" ? titles : titles.filter(t => t.category?.name === filter)
  const titleIds = new Set(selectedTitles.map(t => t.id))
  const copies = filter === "all" ? allCopies : allCopies.filter(c => titleIds.has(c.titleId))
  const loans = filter === "all" ? allLoans : allLoans.filter(l => titleIds.has(l.copy?.title?.id))
  const overdue = loans.filter(l => isOverdueLoan(l))
  const available = copies.filter(c => c.status === "available").length
  const timetable = module === "timetable"
  const allEntries = rowsFor("Teaching periods")
  const entries = allEntries.filter(e => (section === "all" || e.sectionSubject?.section?.id === section) && (filter === "all" || e.academicYearId === filter))
  const primary = rowsFor(filter === "all" || library || timetable ? sources[0]?.label : filter)
  const breakdown = library ? countBy(copies, statusOf) : timetable ? countBy(entries, e => ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][e.dayOfWeek] ?? "Other") : countBy(primary, statusOf)
  const monthlyActivity = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(new Date().getFullYear(), new Date().getMonth() - 5 + index, 1)
    const next = new Date(date.getFullYear(), date.getMonth() + 1, 1)
    return { name: date.toLocaleDateString("en-IN", { month: "short" }), value: primary.filter(row => row.createdAt && new Date(row.createdAt) >= date && new Date(row.createdAt) < next).length }
  })
  const resourceCounts = sources.filter(source => !datasets.find(d => d.label === source.label)?.error).map(source => ({ name: source.label, value: rowsFor(source.label).length }))
  const capacity = (module === "transportation" ? rowsFor("Vehicles") : rowsFor("Rooms")).map(row => ({ name: titleOf(row), value: Number(row.capacity || 0) }))
  const showActivity = ["student-management", "faculty-staff", "communication"].includes(module)
  const timetableRows = Array.from(new Map(entries.filter(e => e.sectionSubject?.section).map(e => [e.sectionSubject.section.id, e.sectionSubject.section])).values()).map(sec => ({
    name: [sec.grade?.gradeName, sec.sectionName].filter(Boolean).join(" · "),
    days: Array.from({ length: 7 }, (_, day) => entries.filter(e => e.sectionSubject?.section?.id === sec.id && e.dayOfWeek === day).length),
  }))
  const sections = Array.from(new Map(allEntries.filter(e => e.sectionSubject?.section).map(e => [e.sectionSubject.section.id, [e.sectionSubject.section.grade?.gradeName, e.sectionSubject.section.sectionName].filter(Boolean).join(" · ")])).entries())
  const years = Array.from(new Map(allEntries.filter(e => e.academicYear).map(e => [e.academicYearId, e.academicYear.name])).entries())
  return <div className="space-y-6">
    <div className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-r from-primary/15 via-card to-cyan-500/10 p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-primary">
            <LayoutDashboard size={15} /> Section overview</p>
          <h1 className="text-3xl font-bold tracking-tight">{definition.title}</h1>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">{definition.description}</p>
        </div>
        <div className="flex gap-2">{library && <Button variant={preview ? "default" : "outline"} onClick={() => { setPreview(!preview); setFilter("all") }}>{preview ? "View live data" : "Preview sample data"}</Button>}<Button variant="outline" size="icon" aria-label={`Refresh ${definition.title}`} disabled={query.isFetching || !sources.length} onClick={() => query.refetch()}>
          <RefreshCw size={16} className={query.isFetching ? "animate-spin" : ""} />
        </Button>
        </div>
      </div>
      <p className="mt-5 text-xs font-medium text-primary">{preview ? "Sample data · preview only · nothing is saved" : "Live records · limited to your access"}</p>
    </div>
    {failed.length > 0 && !preview && <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">Could not load {failed.map(d => d.label).join(", ")}. Affected totals are unavailable. <button className="underline" onClick={() => query.refetch()}>Retry</button>
    </div>}
    {query.isLoading && !preview ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-36 rounded-2xl" />)}</div> : <>
      {library && (!failed.length || preview) && <>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Collection overview</h2>
          <Filter label="Book category" value={filter} onChange={setFilter} options={Array.from(new Set(titles.map(t => t.category?.name).filter(Boolean))).map(name => ({ value: name, label: name }))} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Metric label="Books in stock" value={copies.length} detail={`${selectedTitles.length} distinct titles`} />
          <Metric label="Available to borrow" value={available} detail={`${copies.length ? (available / copies.length * 100).toFixed(1) : 0}% of copies`} />
          <Metric label="Currently issued" value={copies.filter(c => c.status === "issued").length} detail="Copies out with readers" />
          <Metric label="Overdue returns" value={overdue.length} detail="Open loans past their due date" />
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          <InsightPanel icon={ChartPie} title="Stock distribution" description="Current status of physical copies">
            <InsightDonut data={breakdown} label="Book copies" />
          </InsightPanel>
          <InsightPanel icon={BookOpen} title="Titles by category" description="Distribution of the selected collection">
            <InsightProgress data={countBy(selectedTitles, t => t.category?.name || "Uncategorized")} />
          </InsightPanel>
        </div>
        <InsightPanel title="Explore the collection" description="A selection of titles from your catalog">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">{selectedTitles.slice(0, 6).map((book, i) => <div key={book.id}>
            <div className="flex aspect-[3/4] flex-col justify-between rounded-xl border border-white/20 p-4 text-white shadow-md" style={{ background: `linear-gradient(145deg, ${chartColors[i % 6]}, #172554)` }}>
              <BookOpen size={25} />
              <span className="text-lg font-semibold leading-tight">{book.title}</span>
              <span className="text-xs opacity-80">{book.category?.name || "Library collection"}</span>
            </div>
            <p className="mt-3 truncate text-sm font-medium">{book.title}</p>
            <p className="mt-1 truncate text-xs text-muted-foreground">{book.author || "Author not recorded"}</p>
            <p className="mt-2 text-xs text-emerald-600 dark:text-emerald-400">{allCopies.filter(c => c.titleId === book.id && c.status === "available").length} available</p>
          </div>)}</div>{!selectedTitles.length && <p className="text-sm text-muted-foreground">Add your first titles from Catalog, or preview sample data above.</p>}</InsightPanel>
        <InsightPanel title="Needs attention" description="Overdue loans · earliest due first">{overdue.length ? overdue.sort((a, b) => String(a.dueAt).localeCompare(String(b.dueAt))).slice(0, 6).map(l => <div key={l.id} className="flex flex-wrap justify-between gap-2 border-b border-border/50 py-3 text-sm">
          <div className="font-medium">{l.copy?.title?.title || "Book"}<p className="text-xs text-muted-foreground">{l.borrowerName}</p>
          </div>
          <span className="text-red-600 dark:text-red-400">Due {new Date(l.dueAt).toLocaleDateString()}</span>
        </div>) : <p className="text-sm text-muted-foreground">No overdue returns for this selection.</p>}</InsightPanel>
      </>}
      {module === "examinations" && <ExaminationInsights schedules={rowsFor("Schedules") as import("@/lib/api/exams").ExamSchedule[]} examCount={rowsFor("Exams").length} unavailable={failed.length > 0} />}
      {timetable && !failed.length && <>
        <div className="flex flex-wrap gap-3">
          <Filter label="Academic year" value={filter} onChange={setFilter} options={years.map(([value, label]) => ({ value, label }))} />
          <Filter label="Section" value={section} onChange={setSection} options={sections.map(([value, label]) => ({ value, label }))} />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Metric label="Teaching periods" value={entries.length} />
          <Metric label="Assigned teachers" value={entries.filter(e => e.teacherAssignmentId).length} detail="Periods with a teacher assignment" />
          <Metric label="Needs assignment" value={entries.filter(e => !e.teacherAssignmentId).length} detail="Periods without a teacher" />
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          <InsightPanel title="Weekly teaching load">
            <InsightBars data={breakdown} />
          </InsightPanel>
          <InsightPanel icon={CalendarDays} title="Week at a glance" description="Teaching periods by section and weekday">
            <InsightWeekGrid rows={timetableRows} />
          </InsightPanel>
        </div>
      </>}
      {!library && !timetable && module !== "examinations" && <>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{sources.map(s => <Metric key={s.label} label={s.label} value={datasets.find(d => d.label === s.label)?.error ? "—" : rowsFor(s.label).length} detail="Accessible records" />)}{module === "transportation" && <Metric label="Fleet seats" value={datasets.find(d => d.label === "Vehicles")?.error ? "—" : rowsFor("Vehicles").reduce((n, v) => n + Number(v.capacity || 0), 0)} detail="Total recorded vehicle capacity" />}{module === "hostel-management" && <Metric label="Room capacity" value={datasets.find(d => d.label === "Rooms")?.error ? "—" : rowsFor("Rooms").reduce((n, r) => n + Number(r.capacity || 0), 0)} detail="Total recorded beds" />}</div>{sources.length > 0 && <>
          <Filter label="View records" value={filter} onChange={setFilter} options={sources.map(s => ({ value: s.label, label: s.label }))} />{!datasets.find(d => d.label === (filter === "all" ? sources[0]?.label : filter))?.error && <div className="grid gap-5 lg:grid-cols-2">
            <InsightPanel icon={showActivity ? TrendingUp : module === "transportation" ? Bus : Layers} title={showActivity ? "New records over time" : module === "transportation" ? "Capacity by vehicle" : module === "hostel-management" ? "Room capacity" : "Resources at a glance"} description={showActivity ? `${filter === "all" ? sources[0]?.label : filter} · created in the last six months` : "Based on accessible saved records"}>
              {showActivity ? <InsightArea data={monthlyActivity} /> : module === "hostel-management" ? <InsightProgress data={capacity} /> : <InsightBars data={module === "transportation" ? capacity : resourceCounts} />}
            </InsightPanel>
            <InsightPanel icon={ChartPie} title={module === "transportation" ? "Fleet status" : module === "hostel-management" ? "Room readiness" : "Current composition"} description={`${module === "hostel-management" ? "Rooms" : filter === "all" ? sources[0]?.label : filter} · status distribution`}>
              {module === "student-management" ? <InsightDonut data={breakdown} /> : module === "faculty-staff" || module === "hostel-management" ? <InsightProgress data={module === "hostel-management" ? countBy(rowsFor("Rooms"), statusOf) : breakdown} /> : <InsightStack data={breakdown} />}
            </InsightPanel>
          </div>}{module !== "student-management" && module !== "faculty-staff" && <InsightPanel title="Records at a glance" description="Open a workspace below to view and manage the complete list">{primary.slice(0, 6).map((row, i) => <div key={row.id || i} className="flex items-center justify-between gap-4 border-b border-border/50 py-3 text-sm">
            <span className="truncate font-medium">{titleOf(row)}</span>
            <span className="rounded-full bg-primary/10 px-3 py-1 text-xs capitalize text-primary">{statusOf(row)}</span>
          </div>)}{!primary.length && <p className="text-sm text-muted-foreground">No records available for this selection.</p>}</InsightPanel>}
        </>}</>}
    </>}
    {module === "transportation" && !query.isLoading && !failed.length && <InsightPanel title="Fleet readiness" description="Recorded seat capacity and driver assignments by vehicle">
      <div className="grid gap-4 md:grid-cols-2">{rowsFor("Vehicles").map(vehicle => <div key={vehicle.id} className="rounded-xl border border-border/60 p-4">
        <div className="flex justify-between gap-3 text-sm">
          <strong>{vehicle.name}</strong>
          <span className="text-muted-foreground">{vehicle.capacity} seats</span>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">{vehicle.registrationNumber || "Registration not recorded"}</p>
        <div className="mt-3 flex justify-between text-xs">
          <span className="capitalize text-primary">{statusOf(vehicle)}</span>
          <span className={vehicle._count?.driverAssignments ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}>{vehicle._count?.driverAssignments || 0} driver assignment records</span>
        </div>
      </div>)}</div>
    </InsightPanel>}
    {timetable && entries.length > 0 && !failed.length && <InsightPanel title="Teaching coverage" description="Percentage of periods with an assigned teacher">
      <div className="space-y-4">{Array.from(new Map(entries.map(e => [e.sectionSubject?.section?.id || "unknown", [e.sectionSubject?.section?.grade?.gradeName, e.sectionSubject?.section?.sectionName].filter(Boolean).join(" · ") || "Section"])).entries()).map(([id, name]) => {
        const matching = entries.filter(e => (e.sectionSubject?.section?.id || "unknown") === id)
        const assigned = matching.filter(e => e.teacherAssignmentId).length
        const percent = Math.round(assigned / matching.length * 100)
        return <div key={id}>
          <div className="mb-2 flex justify-between text-sm">
            <span>{name}</span>
            <span>{assigned}/{matching.length} periods · {percent}%</span>
          </div>
          <div role="progressbar" aria-label={`${name} teacher coverage`} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-gradient-to-r from-primary to-cyan-400" style={{ width: `${percent}%` }} />
          </div>
        </div>
      })}</div>
    </InsightPanel>}
    <InsightPanel title="Quick links" description="Continue to your existing tools and management pages">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{links.map(link => <Link key={link.href} href={link.href} className="group flex items-center gap-3 rounded-xl border border-border/60 bg-background/50 p-4 text-sm font-medium transition-colors hover:border-primary/40 hover:bg-primary/5">
        <link.icon className="h-5 w-5 text-primary" />{link.title}<ArrowRight className="ml-auto h-4 w-4 text-muted-foreground group-hover:text-primary" />
      </Link>)}</div>
    </InsightPanel>
  </div>
}
export function Filter({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: { value: string; label: string }[] }) {
  return <label className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">{label}<select className="max-w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-primary" value={value} onChange={e => onChange(e.target.value)}>
    <option value="all">All</option>{options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
  </label>
}
