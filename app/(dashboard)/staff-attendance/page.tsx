"use client"

import { Fragment, useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { ChevronDown, Clock3, LogIn, LogOut, MapPin, Users } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { PageHeader } from "@/components/shared/page-header"
import { useAuthStore } from "@/stores/auth-store"
import { config } from "@/lib/config"
import { cn } from "@/lib/utils"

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
  checkInMethod: string | null
  checkOutMethod: string | null
  checkInOnCampus: boolean | null
  checkInDistanceMeters: number | null
  checkOutOnCampus: boolean | null
  checkOutDistanceMeters: number | null
  durationMinutes: number | null
}

interface StaffAttendanceRecord {
  id: string
  tenantId: string
  teacherId: string
  date: string
  checkInTime: string | null
  checkOutTime: string | null
  status: string
  totalMinutes: number
  sessionCount: number
  teacher: TeacherInfo | null
  sessions: SessionInfo[]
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

const rowStyles: Record<string, string> = {
  pending: "bg-slate-50/60 dark:bg-slate-950/20",
  checked_in: "bg-emerald-50/50 dark:bg-emerald-950/15",
  checked_out: "bg-sky-50/50 dark:bg-sky-950/15",
  absent: "bg-rose-50/50 dark:bg-rose-950/15",
  on_leave: "bg-amber-50/50 dark:bg-amber-950/15",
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

export default function StaffAttendancePage() {
  const [records, setRecords] = useState<StaffAttendanceRecord[]>([])
  const [myToday, setMyToday] = useState<MyTodayRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [geolocationError, setGeolocationError] = useState<string | null>(null)
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set())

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

  const fetchData = useCallback(async () => {
    try {
      const [recordsData, myTodayData] = await Promise.all([
        apiFetch("/staff-attendance/today"),
        apiFetch("/staff-attendance/my-today"),
      ])
      setRecords(recordsData.rows ?? recordsData ?? [])
      setMyToday(myTodayData)
    } catch (err) {
      console.error("Failed to fetch staff attendance:", err)
    } finally {
      setLoading(false)
    }
  }, [apiFetch])

  useEffect(() => {
    fetchData()
  }, [fetchData])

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
      await fetchData()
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
      await fetchData()
    } catch (err: unknown) {
      setGeolocationError(geolocationMessage(err))
      console.error("Check-out failed:", err)
    } finally {
      setActionLoading(false)
    }
  }

  const canCheckIn = !myToday || myToday.status === "pending" || myToday.status === "checked_out"
  const canCheckOut = myToday?.status === "checked_in"

  const toggleExpand = (id: string) => {
    setExpandedRows((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const formatTime = (dt: string | null | undefined) => {
    if (!dt) return "—"
    return new Date(dt).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    })
  }

  const formatDuration = (min: number) => {
    if (min < 60) return `${min}m`
    const h = Math.floor(min / 60)
    const m = min % 60
    return m > 0 ? `${h}h ${m}m` : `${h}h`
  }

  const todayLabel = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  })

  const summary = useMemo(() => {
    const counts = { checked_in: 0, checked_out: 0, pending: 0, on_leave: 0, absent: 0 }
    for (const row of records) {
      if (row.status in counts) counts[row.status as keyof typeof counts] += 1
      else counts.pending += 1
    }
    return counts
  }, [records])

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "Faculty & Staff", href: "/teachers" },
          { label: "Employee Attendance" },
        ]}
      />
      <PageHeader
        title="Employee Attendance"
        description={`${todayLabel} · GPS check-in for teaching and support staff`}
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
                <p className="text-sm font-semibold text-teal-950 dark:text-teal-100">My day</p>
                <p className="text-xs text-teal-700/80 dark:text-teal-300/80">
                  Check in when you arrive. Check out when you leave.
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
                    {myToday.teacher?.id ? (
                      <Link
                        href={`/staff-attendance/${myToday.teacher.id}`}
                        className="font-medium text-foreground hover:underline"
                      >
                        {myToday.teacher.fullName}
                      </Link>
                    ) : (
                      <p className="font-medium text-foreground">
                        {myToday.teacher?.fullName ?? "You"}
                      </p>
                    )}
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
                  Campus pin is not set. Check-in will save your location but cannot verify you are at school. Set it in Institute Settings.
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

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { label: "In now", value: summary.checked_in, className: "from-emerald-50 to-white text-emerald-800 dark:from-emerald-950/40 dark:text-emerald-200" },
          { label: "Checked out", value: summary.checked_out, className: "from-sky-50 to-white text-sky-800 dark:from-sky-950/40 dark:text-sky-200" },
          { label: "Not in", value: summary.pending, className: "from-slate-50 to-white text-slate-700 dark:from-slate-950/40 dark:text-slate-200" },
          { label: "On leave", value: summary.on_leave, className: "from-amber-50 to-white text-amber-800 dark:from-amber-950/40 dark:text-amber-200" },
        ].map((item) => (
          <Card key={item.label} className={cn("border-border/60 bg-gradient-to-br py-0 shadow-sm", item.className)}>
            <CardContent className="px-4 py-3">
              <p className="text-xs font-medium opacity-80">{item.label}</p>
              <p className="text-2xl font-semibold tabular-nums">{loading ? "—" : item.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="overflow-hidden border-teal-200/70 py-0 shadow-sm dark:border-teal-900/50">
        <div className="flex items-center justify-between gap-3 border-b border-teal-100 bg-gradient-to-r from-teal-50 via-white to-emerald-50 px-4 py-3 dark:border-teal-900/60 dark:from-teal-950/40 dark:via-card dark:to-emerald-950/20">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-teal-700 dark:text-teal-300" />
            <div>
              <p className="text-sm font-semibold text-teal-950 dark:text-teal-100">Today’s staff</p>
              <p className="text-xs text-teal-700/80 dark:text-teal-300/80">
                {records.length} employee{records.length === 1 ? "" : "s"}
              </p>
            </div>
          </div>
        </div>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-12 w-full" />
              ))}
            </div>
          ) : records.length === 0 ? (
            <p className="px-4 py-12 text-center text-sm text-muted-foreground">
              No active employees found.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="border-teal-100 hover:bg-transparent dark:border-teal-900/50">
                  <TableHead className="bg-teal-50/80 text-teal-800 dark:bg-teal-950/30 dark:text-teal-200">
                    Employee
                  </TableHead>
                  <TableHead className="bg-teal-50/80 text-teal-800 dark:bg-teal-950/30 dark:text-teal-200">
                    Type
                  </TableHead>
                  <TableHead className="bg-teal-50/80 text-teal-800 dark:bg-teal-950/30 dark:text-teal-200">
                    Status
                  </TableHead>
                  <TableHead className="bg-teal-50/80 text-teal-800 dark:bg-teal-950/30 dark:text-teal-200">
                    Duration
                  </TableHead>
                  <TableHead className="bg-teal-50/80 text-teal-800 dark:bg-teal-950/30 dark:text-teal-200">
                    Last in
                  </TableHead>
                  <TableHead className="bg-teal-50/80 text-teal-800 dark:bg-teal-950/30 dark:text-teal-200">
                    Last out
                  </TableHead>
                  <TableHead className="bg-teal-50/80 text-teal-800 dark:bg-teal-950/30 dark:text-teal-200">
                    Location
                  </TableHead>
                  <TableHead className="bg-teal-50/80 dark:bg-teal-950/30" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {records.map((record) => (
                  <Fragment key={record.id}>
                    <TableRow className={cn("border-teal-100/80 dark:border-teal-900/40", rowStyles[record.status])}>
                      <TableCell>
                        <Link
                          href={`/staff-attendance/${record.teacherId}`}
                          className="flex items-center gap-2.5 rounded-md hover:underline"
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-100 text-[11px] font-semibold text-teal-800 dark:bg-teal-900 dark:text-teal-100">
                            {initials(record.teacher?.fullName || "?")}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-teal-900 dark:text-teal-100">
                              {record.teacher?.fullName ?? "—"}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {record.teacher?.employeeCode ?? "No code"} · View history
                            </p>
                          </div>
                        </Link>
                      </TableCell>
                      <TableCell className="capitalize text-muted-foreground">
                        {record.teacher?.employeeType?.replaceAll("_", " ") ?? "—"}
                      </TableCell>
                      <TableCell>
                        <Badge className={statusStyles[record.status] ?? statusStyles.pending}>
                          {statusLabel(record.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {record.totalMinutes > 0 ? formatDuration(record.totalMinutes) : "—"}
                      </TableCell>
                      <TableCell className="tabular-nums">{formatTime(record.checkInTime)}</TableCell>
                      <TableCell className="tabular-nums">{formatTime(record.checkOutTime)}</TableCell>
                      <TableCell>
                        <CampusBadge
                          onCampus={record.sessions.at(-1)?.checkInOnCampus}
                          distanceMeters={record.sessions.at(-1)?.checkInDistanceMeters}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        {record.sessions?.length ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-teal-800 hover:bg-teal-50 dark:text-teal-200"
                            onClick={() => toggleExpand(record.id)}
                          >
                            <ChevronDown
                              className={cn(
                                "h-4 w-4 transition-transform",
                                expandedRows.has(record.id) && "rotate-180",
                              )}
                            />
                            {record.sessions.length}
                          </Button>
                        ) : null}
                      </TableCell>
                    </TableRow>
                    {expandedRows.has(record.id) && record.sessions ? (
                      <TableRow className="border-teal-100/80 dark:border-teal-900/40">
                        <TableCell colSpan={8} className="bg-teal-50/70 dark:bg-teal-950/25">
                          <div className="space-y-2 py-2">
                            <p className="text-xs font-semibold uppercase tracking-wide text-teal-800 dark:text-teal-200">
                              Session history
                            </p>
                            {record.sessions.map((session, index) => (
                              <div
                                key={session.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/80 px-3 py-2 text-sm dark:bg-card/70"
                              >
                                <span>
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
                        </TableCell>
                      </TableRow>
                    ) : null}
                  </Fragment>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
