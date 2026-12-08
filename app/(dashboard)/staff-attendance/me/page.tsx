"use client"

import { useCallback, useEffect, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { format } from "date-fns"
import {
  CalendarCheck,
  Clock3,
  LogIn,
  LogOut,
  MapPin,
  Timer,
} from "lucide-react"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { PageHeader } from "@/components/shared/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { staffAttendanceApi } from "@/lib/api/staff-attendance"
import { config } from "@/lib/config"
import { cn } from "@/lib/utils"
import { useAuthStore } from "@/stores/auth-store"

interface TeacherInfo {
  id: string
  fullName: string
  employeeCode: string | null
  employeeType: string
  phone: string | null
}

interface SessionInfo {
  id: string
  checkInTime: string
  checkOutTime: string | null
  checkInOnCampus: boolean | null
  checkInDistanceMeters: number | null
  durationMinutes: number | null
}

interface CampusMeta {
  configured: boolean
  radiusMeters: number
}

interface MyTodayRecord {
  id?: string
  status: string
  teacher?: TeacherInfo
  checkInTime?: string
  checkOutTime?: string
  totalMinutes?: number
  sessionCount?: number
  sessions: SessionInfo[]
  campus?: CampusMeta
}

const statusStyles: Record<string, string> = {
  pending:
    "border-transparent bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
  checked_in:
    "border-transparent bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  checked_out:
    "border-transparent bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
  absent:
    "border-transparent bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200",
  on_leave:
    "border-transparent bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
}

const heatmapColors: Record<string, string> = {
  checked_out: "bg-sky-500",
  checked_in: "bg-emerald-500",
  pending: "bg-slate-300 dark:bg-slate-600",
  absent: "bg-rose-500",
  on_leave: "bg-amber-400",
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "?"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function statusLabel(status: string) {
  if (status === "checked_in") return "Checked in"
  if (status === "checked_out") return "Checked out"
  if (status === "pending") return "Not checked in"
  if (status === "on_leave") return "On leave"
  if (status === "absent") return "Absent"
  return status.replaceAll("_", " ")
}

function formatDistance(meters: number | null | undefined) {
  if (meters == null || !Number.isFinite(meters)) return null
  if (meters >= 1000) return `${(meters / 1000).toFixed(1)} km away`
  return `${Math.round(meters)} m away`
}

function formatTime(dt: string | null | undefined) {
  if (!dt) return "—"
  return new Date(dt).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  })
}

function formatDuration(min: number) {
  if (!min) return "0h"
  if (min < 60) return `${min}m`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m > 0 ? `${h}h ${m}m` : `${h}h`
}

function isoDate(value: string) {
  return String(value).slice(0, 10)
}

function CampusBadge({
  onCampus,
  distanceMeters,
}: {
  onCampus: boolean | null | undefined
  distanceMeters: number | null | undefined
}) {
  if (onCampus === true) {
    return (
      <Badge className="border-transparent bg-emerald-100 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-200">
        On campus
      </Badge>
    )
  }
  if (onCampus === false) {
    const distance = formatDistance(distanceMeters)
    return (
      <Badge className="border-transparent bg-amber-100 text-amber-800 hover:bg-amber-100 dark:bg-amber-950 dark:text-amber-200">
        {distance ? `Off campus · ${distance}` : "Off campus"}
      </Badge>
    )
  }
  return <span className="text-xs text-muted-foreground">—</span>
}

export default function MyAttendancePage() {
  const [myToday, setMyToday] = useState<MyTodayRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [geolocationError, setGeolocationError] = useState<string | null>(null)
  const now = new Date()
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [year, setYear] = useState(now.getFullYear())

  const queryClient = useQueryClient()
  const token = useAuthStore((s) => s.token)

  const apiFetch = useCallback(
    async (path: string, options?: RequestInit) => {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        ...(options?.headers as Record<string, string>),
      }
      if (token) headers.Authorization = `Bearer ${token}`

      const res = await fetch(`${config.apiBaseUrl}${path}`, {
        ...options,
        headers,
        credentials: "include",
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.message || "Request failed")
      return "data" in json ? json.data : json
    },
    [token],
  )

  const fetchToday = useCallback(async () => {
    try {
      const myTodayData = await apiFetch("/staff-attendance/my-today")
      setMyToday(myTodayData)
    } catch (err) {
      console.error("Failed to fetch my attendance:", err)
    } finally {
      setLoading(false)
    }
  }, [apiFetch])

  useEffect(() => {
    fetchToday()
  }, [fetchToday])

  const teacherId = myToday?.teacher?.id

  const { data: historyData, isLoading: historyLoading } = useQuery({
    queryKey: ["staff-attendance-me", teacherId, month, year],
    queryFn: () => staffAttendanceApi.getEmployeeDetail(teacherId!, month, year),
    enabled: !!teacherId,
  })

  const getCurrentPosition = (): Promise<GeolocationPosition> => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("This device does not support GPS. Check-in requires your location."))
        return
      }
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      })
    })
  }

  const geolocationMessage = (err: unknown) => {
    const geo = err as GeolocationPositionError & { message?: string }
    if (geo?.code === 1) {
      return "Location permission denied. Allow location access to check in at school."
    }
    if (geo?.code === 2) {
      return "Unable to determine your location. Move to an open area and try again."
    }
    if (geo?.code === 3) {
      return "Location request timed out. Try again."
    }
    return geo?.message || "Failed to get your location."
  }

  const handleCheckIn = async () => {
    setActionLoading(true)
    setGeolocationError(null)
    try {
      const pos = await getCurrentPosition()
      await apiFetch("/staff-attendance/check-in", {
        method: "POST",
        body: JSON.stringify({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          checkInMethod: "gps",
        }),
      })
      await fetchToday()
      await queryClient.invalidateQueries({ queryKey: ["staff-attendance-me"] })
    } catch (err: unknown) {
      setGeolocationError(geolocationMessage(err))
      console.error("Check-in failed:", err)
    } finally {
      setActionLoading(false)
    }
  }

  const handleCheckOut = async () => {
    setActionLoading(true)
    setGeolocationError(null)
    try {
      const pos = await getCurrentPosition()
      await apiFetch("/staff-attendance/check-out", {
        method: "POST",
        body: JSON.stringify({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          checkOutMethod: "gps",
        }),
      })
      await fetchToday()
      await queryClient.invalidateQueries({ queryKey: ["staff-attendance-me"] })
    } catch (err: unknown) {
      setGeolocationError(geolocationMessage(err))
      console.error("Check-out failed:", err)
    } finally {
      setActionLoading(false)
    }
  }

  const canCheckIn = !myToday || myToday.status === "pending" || myToday.status === "checked_out"
  const canCheckOut = myToday?.status === "checked_in"

  const todayLabel = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  })

  const detail = historyData?.data
  const stats = detail?.stats
  const records = detail?.records || []
  const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
  const daysInMonth = new Date(year, month, 0).getDate()
  const firstDow = new Date(year, month - 1, 1).getDay()
  const byDate = new Map<string, string>()
  for (const record of records) byDate.set(isoDate(record.date), record.status)
  const cells: { day: number | null; status: string | null }[] = []
  for (let i = 0; i < firstDow; i += 1) cells.push({ day: null, status: null })
  for (let d = 1; d <= daysInMonth; d += 1) {
    const key = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`
    cells.push({ day: d, status: byDate.get(key) || null })
  }

  const yearOptions = [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1]

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "Faculty & Staff" },
          { label: "My Attendance" },
        ]}
      />
      <PageHeader
        title="My Attendance"
        description={`${todayLabel} · Check in when you arrive. Check out when you leave.`}
      />

      <Card className="relative overflow-hidden border-teal-200/80 bg-gradient-to-br from-teal-50/90 via-white to-emerald-50/50 shadow-sm dark:border-teal-900/50 dark:from-teal-950/35 dark:via-card dark:to-emerald-950/20">
        <div className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-teal-300/30 blur-2xl dark:bg-teal-600/20" />
        <CardContent className="relative space-y-5 pt-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-500 text-white shadow-sm">
                <Clock3 className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-semibold text-teal-950 dark:text-teal-100">Today</p>
                <p className="text-xs text-teal-700/80 dark:text-teal-300/80">
                  Your GPS check-in for this school day.
                </p>
              </div>
            </div>
            {myToday ? (
              <Badge className={cn("capitalize", statusStyles[myToday.status] ?? statusStyles.pending)}>
                {statusLabel(myToday.status)}
              </Badge>
            ) : null}
          </div>

          {loading ? (
            <div className="space-y-3">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-10 w-64" />
            </div>
          ) : myToday ? (
            <div className="space-y-4">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-teal-600 text-sm font-semibold text-white">
                    {initials(myToday.teacher?.fullName || "You")}
                  </span>
                  <div>
                    <p className="font-medium text-foreground">
                      {myToday.teacher?.fullName ?? "You"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {[myToday.teacher?.employeeCode, myToday.teacher?.employeeType?.replaceAll("_", " ")]
                        .filter(Boolean)
                        .join(" · ") || "Staff"}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    onClick={handleCheckIn}
                    disabled={!canCheckIn || actionLoading}
                    className="bg-emerald-600 text-white hover:bg-emerald-700 disabled:bg-emerald-600/40"
                  >
                    <LogIn className="h-4 w-4" />
                    {actionLoading && canCheckIn ? "Checking in..." : "Check in"}
                  </Button>
                  <Button
                    onClick={handleCheckOut}
                    disabled={!canCheckOut || actionLoading}
                    variant="outline"
                    className="border-teal-200 text-teal-900 hover:bg-teal-50 dark:border-teal-800 dark:text-teal-100"
                  >
                    <LogOut className="h-4 w-4" />
                    {actionLoading && canCheckOut ? "Checking out..." : "Check out"}
                  </Button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-teal-100 bg-white/70 px-3 py-2.5 dark:border-teal-900/50 dark:bg-teal-950/30">
                  <p className="text-[11px] uppercase tracking-wide text-teal-700 dark:text-teal-300">Last in</p>
                  <p className="text-sm font-semibold">{formatTime(myToday.checkInTime)}</p>
                </div>
                <div className="rounded-xl border border-teal-100 bg-white/70 px-3 py-2.5 dark:border-teal-900/50 dark:bg-teal-950/30">
                  <p className="text-[11px] uppercase tracking-wide text-teal-700 dark:text-teal-300">Last out</p>
                  <p className="text-sm font-semibold">{formatTime(myToday.checkOutTime)}</p>
                </div>
                <div className="rounded-xl border border-teal-100 bg-white/70 px-3 py-2.5 dark:border-teal-900/50 dark:bg-teal-950/30">
                  <p className="text-[11px] uppercase tracking-wide text-teal-700 dark:text-teal-300">Time on campus</p>
                  <p className="text-sm font-semibold">
                    {myToday.totalMinutes ? formatDuration(myToday.totalMinutes) : "—"}
                    {myToday.sessionCount ? (
                      <span className="ml-1 text-xs font-normal text-muted-foreground">
                        · {myToday.sessionCount} session{myToday.sessionCount === 1 ? "" : "s"}
                      </span>
                    ) : null}
                  </p>
                </div>
              </div>

              {myToday.campus && !myToday.campus.configured ? (
                <p className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-200">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  Campus pin is not set. Check-in will save your location but cannot verify you are at school.
                </p>
              ) : null}
              {myToday.campus?.configured ? (
                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5" />
                  Check-in is allowed within {myToday.campus.radiusMeters} m of campus.
                </p>
              ) : null}

              {myToday.sessions?.length ? (
                <div className="rounded-xl border border-teal-100 bg-white/60 p-3 dark:border-teal-900/50 dark:bg-teal-950/20">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-teal-800 dark:text-teal-200">
                    My sessions
                  </p>
                  <div className="space-y-2">
                    {myToday.sessions.map((session, index) => (
                      <div
                        key={session.id}
                        className="flex flex-wrap items-center justify-between gap-2 text-sm"
                      >
                        <span className="text-foreground">
                          #{index + 1} · {formatTime(session.checkInTime)} → {formatTime(session.checkOutTime)}
                        </span>
                        <span className="flex items-center gap-2">
                          <CampusBadge
                            onCampus={session.checkInOnCampus}
                            distanceMeters={session.checkInDistanceMeters}
                          />
                          <span className="text-xs text-muted-foreground">
                            {session.durationMinutes != null
                              ? formatDuration(session.durationMinutes)
                              : session.checkOutTime
                                ? "—"
                                : "Ongoing"}
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No employee profile is linked to your account. Contact admin.
            </p>
          )}

          {geolocationError ? (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
              {geolocationError}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-wrap items-center gap-2 pt-6">
          <Select value={String(month)} onValueChange={(v) => setMonth(Number(v))}>
            <SelectTrigger className="w-[140px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <SelectItem key={m} value={String(m)}>
                  {format(new Date(2024, m - 1), "MMMM")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
            <SelectTrigger className="w-[100px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {yearOptions.map((y) => (
                <SelectItem key={y} value={String(y)}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {!teacherId && !loading ? null : historyLoading || !teacherId ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : !detail ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          No history yet. Check in to start your record.
        </p>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              {
                label: "Days present",
                value: `${stats?.present ?? 0}/${stats?.total ?? 0}`,
                icon: CalendarCheck,
              },
              {
                label: "Hours worked",
                value: formatDuration(stats?.totalMinutes ?? 0),
                icon: Timer,
              },
              {
                label: "Attendance",
                value: `${stats?.attendancePercent ?? 0}%`,
                icon: Clock3,
              },
            ].map((card) => (
              <Card key={card.label} className="border-border/60 py-0 shadow-sm">
                <CardContent className="space-y-1 px-4 py-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <card.icon className="h-3.5 w-3.5" />
                    {card.label}
                  </div>
                  <p className="text-2xl font-semibold tabular-nums">{card.value}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardContent className="space-y-4 pt-6">
              <div className="flex items-center gap-2">
                <CalendarCheck className="h-4 w-4 text-teal-700" />
                <h3 className="text-sm font-semibold">This month</h3>
              </div>
              <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] text-muted-foreground">
                {weekdayNames.map((name) => (
                  <div key={name}>{name}</div>
                ))}
                {cells.map((cell, index) => (
                  <div
                    key={index}
                    className={cn(
                      "flex h-9 items-center justify-center rounded-md text-xs font-medium",
                      cell.day
                        ? cell.status
                          ? `${heatmapColors[cell.status] || "bg-muted"} text-white`
                          : "bg-muted/40 text-muted-foreground"
                        : "",
                    )}
                  >
                    {cell.day || ""}
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-sky-500" /> Checked out</span>
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> In now</span>
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-rose-500" /> Absent</span>
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-amber-400" /> Leave</span>
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-slate-300" /> Not in</span>
              </div>
            </CardContent>
          </Card>

          <Card className="overflow-hidden py-0">
            <div className="border-b px-4 py-3">
              <h3 className="text-sm font-semibold">Daily history</h3>
              <p className="text-xs text-muted-foreground">{records.length} recorded days this month</p>
            </div>
            <CardContent className="divide-y p-0">
              {records.length === 0 ? (
                <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                  No attendance records for this month.
                </p>
              ) : (
                records.map((record) => (
                  <div key={record.id} className="px-4 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium">
                          {format(new Date(isoDate(record.date) + "T12:00:00"), "EEE, d MMM yyyy")}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatTime(record.checkInTime)} → {formatTime(record.checkOutTime)}
                          {record.totalMinutes ? ` · ${formatDuration(record.totalMinutes)}` : ""}
                        </p>
                      </div>
                      <Badge className={cn("border-transparent", statusStyles[record.status])}>
                        {statusLabel(record.status)}
                      </Badge>
                    </div>
                    {record.sessions?.length ? (
                      <div className="mt-2 space-y-1 rounded-lg bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                        {record.sessions.map((session, index) => (
                          <div key={session.id} className="flex flex-wrap justify-between gap-2">
                            <span>
                              Session {index + 1}: {formatTime(session.checkInTime)} → {formatTime(session.checkOutTime)}
                            </span>
                            <span>
                              {session.checkInOnCampus === true
                                ? "On campus"
                                : session.checkInOnCampus === false
                                  ? "Off campus"
                                  : ""}
                              {session.durationMinutes != null ? ` · ${formatDuration(session.durationMinutes)}` : ""}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
