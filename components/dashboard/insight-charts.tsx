"use client"

import { useId } from "react"
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, LabelList, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { BookOpen, Users, GraduationCap, CalendarCheck2, CalendarClock, Bus, BedDouble, Building2, FileCheck2, ShieldCheck, CircleAlert, CheckCheck, ChartColumn, ChartPie, TrendingUp, Layers, type LucideIcon } from "lucide-react"
import type { ReactNode } from "react"
import { PulseCard, type PulseTone } from "./pulse-card"

export const chartColors = ["#0ea5e9", "#10b981", "#8b5cf6", "#f43f5e", "#f59e0b", "#06b6d4"]
const segmentColor = (name: string, index: number) => /absent|support|damaged|lost|unassigned/i.test(name) ? "#f43f5e" : /passed|available|^assigned$|^active$/i.test(name) ? "#10b981" : chartColors[index % chartColors.length]
export type ChartDatum = { name: string; value: number }
export function InsightPanel({ title, description, children, icon: Icon = ChartColumn }: { title: string; description?: string; children: ReactNode; icon?: LucideIcon }) {
  return <section className="insight-surface min-w-0 rounded-2xl p-5 sm:p-6">
    <div className="flex items-center gap-3">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-cyan-500/10 text-cyan-600 dark:text-cyan-400"><Icon className="h-6 w-6" strokeWidth={1.8} /></span>
      <div><h2 className="font-semibold">{title}</h2>{description && <p className="mt-1 text-xs text-muted-foreground">{description}</p>}</div>
    </div>
    <div className="mt-5">{children}</div>
  </section>
}
function metricStyle(label: string): { icon: LucideIcon; tone: PulseTone } {
  if (/overdue|support|needs|unassigned/i.test(label)) return { icon: CircleAlert, tone: "rose" }
  if (/passed|available|completed|percentage/i.test(label)) return { icon: CheckCheck, tone: "emerald" }
  if (/book|titles|copies|borrow|issued|categories/i.test(label)) return { icon: BookOpen, tone: "blue" }
  if (/student|assessed/i.test(label)) return { icon: GraduationCap, tone: "blue" }
  if (/staff|parents|users|teacher/i.test(label)) return { icon: Users, tone: "violet" }
  if (/vehicle|fleet|pickup/i.test(label)) return { icon: Bus, tone: "cyan" }
  if (/room|beds/i.test(label)) return { icon: BedDouble, tone: "violet" }
  if (/block|building/i.test(label)) return { icon: Building2, tone: "blue" }
  if (/exam/i.test(label)) return { icon: FileCheck2, tone: "violet" }
  if (/schedule|period|year/i.test(label)) return { icon: CalendarClock, tone: "cyan" }
  if (/role/i.test(label)) return { icon: ShieldCheck, tone: "emerald" }
  return { icon: Layers, tone: "amber" }
}
export function Metric({ label, value, detail, change }: { label: string; value: string | number; detail?: string; change?: number | null }) {
  const style = metricStyle(label)
  return <PulseCard title={label} value={value} description={detail} {...style} comparison={change == null ? undefined : { value: change, unit: "%", label: "vs last month", description: "Change compared with the previous month" }} />
}
const tooltipStyle = { background: "var(--card)", color: "var(--foreground)", border: "1px solid var(--border)", borderRadius: 12 }
export function InsightBars({ data, unit = "" }: { data: ChartDatum[]; unit?: string }) {
  const id = useId().replace(/:/g, "")
  return <>
    <div className="h-64 w-full" role="img" aria-label={data.map(d => `${d.name}: ${d.value}${unit}`).join(", ")}>{data.some(d => d.value > 0) ? <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 26, right: 8, left: 0, bottom: 8 }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#06b6d4" />
            <stop offset="100%" stopColor="#3b82f6" />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
        <XAxis dataKey="name" tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} width={45} />
        <Tooltip contentStyle={tooltipStyle} formatter={(value: number) => `${value.toLocaleString()}${unit}`} cursor={{ fill: "var(--muted)", opacity: .4 }} />
        <Bar dataKey="value" name="Value" fill={`url(#${id})`} radius={[6, 6, 0, 0]} maxBarSize={56}><LabelList dataKey="value" position="top" fill="var(--foreground)" fontSize={12} /></Bar>
      </BarChart>
    </ResponsiveContainer> : <EmptyChart />}</div>
  </>
}
export type LineSeries = { key: string; name: string; color: string }

/** One coloured line per series. A null point is a gap, not a zero. */
export function InsightLines({
  data,
  series,
  unit = "",
  domain,
  decimals = true,
}: {
  data: Array<Record<string, string | number | null>>
  series: LineSeries[]
  unit?: string
  domain?: [number, number | "auto"]
  decimals?: boolean
}) {
  const label = series
    .map((item) => {
      const points = data
        .map((row) => `${row.name} ${row[item.key] == null ? "blank" : row[item.key]}${unit}`)
        .join(", ")
      return `${item.name}: ${points}`
    })
    .join(". ")
  return (
    <div>
      <div className="h-64 w-full" role="img" aria-label={label}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 16, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
            <XAxis dataKey="name" tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis
              tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={40}
              domain={domain}
              allowDecimals={decimals}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              formatter={(value, name) => {
                if (value == null || value === "") return ["—", String(name)]
                const amount = typeof value === "number" ? value : Number(value)
                const shown = Number.isFinite(amount) ? amount.toLocaleString("en-IN") : String(value)
                return [`${shown}${unit}`, String(name)]
              }}
            />
            {series.map((item) => (
              <Line
                key={item.key}
                type="linear"
                dataKey={item.key}
                name={item.name}
                stroke={item.color}
                strokeWidth={2.5}
                dot={{ r: 3, strokeWidth: 0, fill: item.color }}
                activeDot={{ r: 5 }}
                connectNulls={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
        {series.map((item) => (
          <li key={item.key} className="flex max-w-52 min-w-0 items-center gap-2 text-xs text-muted-foreground">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: item.color }} aria-hidden />
            <span className="truncate" title={item.name}>{item.name}</span>
          </li>
        ))}
      </ul>
      <table className="sr-only">
        <caption>{series.map((item) => item.name).join(", ")}</caption>
        <thead>
          <tr>
            <th>School</th>
            {data.map((row, index) => (
              <th key={`${row.name}-${index}`}>{row.name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {series.map((item) => (
            <tr key={item.key}>
              <th>{item.name}</th>
              {data.map((row, index) => (
                <td key={`${item.key}-${index}`}>{row[item.key] == null ? "—" : `${row[item.key]}${unit}`}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
export function InsightDonut({ data, label = "Total", recordLabel = "records" }: { data: ChartDatum[]; label?: string; recordLabel?: string }) {
  const total = data.reduce((sum, d) => sum + d.value, 0)
  return <div className="flex flex-wrap items-center justify-center gap-5">
    <div className="relative h-56 w-56 shrink-0" role="img" aria-label={data.map(d => `${d.name}: ${d.value}`).join(", ")}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={total ? data : [{ name: "No records", value: 1 }]} dataKey="value" innerRadius={76} outerRadius={100} paddingAngle={total ? 3 : 0} stroke="none">{(total ? data : [{ name: "empty" }]).map((d, i) => <Cell key={d.name} fill={total ? segmentColor(d.name, i) : "var(--muted)"} />)}</Pie>{total > 0 && <Tooltip contentStyle={tooltipStyle} />}</PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <strong className="text-3xl tabular-nums">{total.toLocaleString()}</strong>
        <span className="text-xs text-muted-foreground">{label}</span>
      </div>
    </div>
    <div className="min-w-36 flex-1 space-y-4">{data.map((d, i) => <div key={d.name}>
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="flex items-center gap-2">
          <i className="h-2.5 w-2.5 rounded-full" style={{ background: segmentColor(d.name, i) }} />{d.name}</span>
        <strong>{total ? (d.value / total * 100).toFixed(1) : "0"}%</strong>
      </div>
      <p className="ml-4 mt-1 text-xs text-muted-foreground">{d.value.toLocaleString()} {recordLabel}</p>
    </div>)}</div>
  </div>
}
export function EmptyChart() { return <p className="flex h-full min-h-24 items-center justify-center text-center text-sm text-muted-foreground">No data for this selection yet.</p> }

/** Ranked horizontal bars keep long category and room names readable. */
export function InsightProgress({ data, unit = "", maximum }: { data: ChartDatum[]; unit?: string; maximum?: number }) {
  const total = data.reduce((n, item) => n + item.value, 0)
  const max = maximum ?? Math.max(...data.map(item => item.value), 1)
  if (!data.length) return <EmptyChart />
  return <div className="space-y-5">{data.map((item, index) => <div key={item.name}>
    <div className="mb-2 flex items-center justify-between gap-4 text-sm"><span className="min-w-0 truncate" title={item.name}>{item.name}</span><strong className="shrink-0 tabular-nums">{item.value.toLocaleString()}{unit}<span className="ml-2 text-xs font-normal text-muted-foreground">{maximum == null && total > 0 ? `${Math.round(item.value / total * 100)}%` : ""}</span></strong></div>
    <div role="progressbar" aria-label={item.name} aria-valuenow={item.value} aria-valuemin={0} aria-valuemax={max} className="h-2.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `${Math.min(100, item.value / max * 100)}%`, background: `linear-gradient(90deg, ${segmentColor(item.name, index)}, ${segmentColor(item.name, index)}99)` }} /></div>
  </div>)}</div>
}
export function InsightArea({ data }: { data: ChartDatum[] }) {
  const id = useId().replace(/:/g, "")
  if (!data.some(d => d.value > 0)) return <EmptyChart />
  return <div className="h-64" role="img" aria-label={data.map(d => `${d.name}: ${d.value}`).join(", ")}><ResponsiveContainer width="100%" height="100%"><AreaChart data={data} margin={{ top: 15, left: -20, right: 15 }}>
    <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#06b6d4" stopOpacity={.4} /><stop offset="100%" stopColor="#06b6d4" stopOpacity={0} /></linearGradient></defs>
    <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" /><XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} /><YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} /><Tooltip contentStyle={tooltipStyle} /><Area type="monotone" dataKey="value" name="New records" stroke="#06b6d4" strokeWidth={3} fill={`url(#${id})`} dot={{ r: 4, fill: "#06b6d4" }} /></AreaChart></ResponsiveContainer></div>
}
export function InsightStack({ data }: { data: ChartDatum[] }) {
  const total = data.reduce((n, d) => n + d.value, 0)
  return <div><div className="mb-6 flex items-end gap-2"><strong className="text-4xl font-bold tabular-nums">{total.toLocaleString()}</strong><span className="pb-1 text-sm text-muted-foreground">total records</span></div><div className="flex h-5 overflow-hidden rounded-full bg-muted" role="img" aria-label={data.map(d => `${d.name}: ${d.value}`).join(", ")}>{data.map((d, i) => <div key={d.name} title={`${d.name}: ${d.value}`} style={{ width: `${total ? d.value / total * 100 : 0}%`, background: segmentColor(d.name, i) }} />)}</div><div className="mt-5 grid gap-4 sm:grid-cols-2">{data.map((d, i) => <div key={d.name} className="flex items-center gap-2 text-sm"><i className="h-2.5 w-2.5 rounded-full" style={{ background: segmentColor(d.name, i) }} /><span className="capitalize text-muted-foreground">{d.name}</span><strong className="ml-auto">{d.value}</strong></div>)}</div></div>
}
export function InsightWeekGrid({ rows }: { rows: { name: string; days: number[] }[] }) {
  const max = Math.max(1, ...rows.flatMap(row => row.days))
  if (!rows.length) return <EmptyChart />
  return <div className="overflow-x-auto"><table className="w-full min-w-80 border-separate border-spacing-2 text-xs"><thead><tr><th className="text-start font-medium text-muted-foreground">Section</th>{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(day => <th key={day} className="font-medium text-muted-foreground">{day}</th>)}</tr></thead><tbody>{rows.map(row => <tr key={row.name}><th className="max-w-32 truncate text-start font-medium" title={row.name}>{row.name}</th>{row.days.map((value, day) => <td key={day} className="h-9 rounded-md text-center font-semibold" style={{ background: `rgba(6,182,212,${value ? .15 + value / max * .5 : .04})` }}>{value || "—"}</td>)}</tr>)}</tbody></table></div>
}
