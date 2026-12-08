"use client"

import { useEffect, useState } from "react"
import { Building2, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { eduxAppStoreUrl, eduxPlayStoreUrl, schoolHostFromDomain } from "@/lib/edux/app-link"
import {
  clearEduXWebViewSession,
  domainFromAppLaunch,
  domainFromInstallReferrer,
  isEduXNativeApp,
} from "@/lib/edux/native-session"

const STORAGE_KEY = "edux.schoolHost"

type SavedSchool = {
  host: string
  origin: string
  schoolName: string
}

type SchoolMatch = SavedSchool & {
  logo: string | null
}

function readSaved(): SavedSchool | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as SavedSchool
    if (!parsed?.host || !parsed.origin || !parsed.schoolName) return null
    return parsed
  } catch {
    return null
  }
}

function writeSaved(school: SavedSchool) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(school))
}

function clearSaved() {
  localStorage.removeItem(STORAGE_KEY)
}

async function lookupSchool(domain: string): Promise<SchoolMatch> {
  const response = await fetch(`/api/public/school-host?domain=${encodeURIComponent(domain)}`)
  const body = (await response.json().catch(() => null)) as {
    message?: string
    data?: { schoolName?: string; logo?: string | null; host?: string; origin?: string }
  } | null
  if (!response.ok || !body?.data?.host || !body.data.origin || !body.data.schoolName) {
    throw new Error(body?.message || "No school is registered for this domain.")
  }
  return {
    schoolName: body.data.schoolName,
    logo: body.data.logo ?? null,
    host: body.data.host,
    origin: body.data.origin,
  }
}

export function OpenSchool({
  initialDomain,
  changeSchool,
}: {
  initialDomain: string
  changeSchool: boolean
}) {
  const [domain, setDomain] = useState(initialDomain)
  const [school, setSchool] = useState<SchoolMatch | null>(null)
  const [previous, setPrevious] = useState<SavedSchool | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [native, setNative] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function start() {
      const inApp = isEduXNativeApp()
      if (changeSchool) {
        clearSaved()
        await clearEduXWebViewSession()
        if (cancelled) return
        setDomain("")
        setSchool(null)
        setPrevious(null)
        setNative(inApp)
        setReady(true)
        return
      }

      const saved = readSaved()
      let incoming = initialDomain.trim()
      if (!incoming) incoming = (await domainFromAppLaunch())?.trim() || ""
      // The Play referrer stays on the install. Use it only before a school is saved,
      // so a later "Change school" is not overwritten on the next launch.
      if (!incoming && !saved) incoming = (await domainFromInstallReferrer())?.trim() || ""

      if (cancelled) return
      setNative(inApp)
      setPrevious(saved)

      const incomingHost = incoming ? schoolHostFromDomain(incoming) : null
      const sameSchool = Boolean(saved && incomingHost && incomingHost === saved.host)
      if (inApp && saved && (!incomingHost || sameSchool)) {
        window.location.replace(`${saved.origin}/home`)
        return
      }

      if (incoming) setDomain(incoming)
      else if (saved && !inApp) setDomain(saved.host)
      setReady(true)
      if (incoming) void runLookup(incoming, saved)
    }

    void start()
    return () => {
      cancelled = true
    }
    // The landing screen reads the link once. Later edits stay in component state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialDomain, changeSchool])

  async function runLookup(value: string, saved: SavedSchool | null = previous) {
    setLoading(true)
    setError(null)
    setSchool(null)
    try {
      const match = await lookupSchool(value)
      setSchool(match)
      setDomain(match.host)
      setPrevious(saved)
    } catch (err) {
      setError(err instanceof Error ? err.message : "No school is registered for this domain.")
    } finally {
      setLoading(false)
    }
  }

  function openSchool() {
    if (!school) return
    writeSaved({ host: school.host, origin: school.origin, schoolName: school.schoolName })
    window.location.assign(`${school.origin}/home`)
  }

  const switching = Boolean(previous && school && previous.host !== school.host)
  const playUrl = eduxPlayStoreUrl(school?.host)
  const appStoreUrl = eduxAppStoreUrl()

  if (!ready) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </main>
    )
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-6 py-10">
      <div className="space-y-2">
        <p className="text-sm font-medium text-primary">EduX</p>
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">Find your school</h1>
        <p className="text-sm text-muted-foreground">Enter the full school domain your school gave you.</p>
      </div>

      <form
        className="mt-8 space-y-4"
        onSubmit={(event) => {
          event.preventDefault()
          if (school) openSchool()
          else void runLookup(domain)
        }}
      >
        <div className="space-y-2">
          <Label htmlFor="school-domain">School domain</Label>
          <Input
            id="school-domain"
            name="domain"
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="rsl.eduxsol.com"
            value={domain}
            disabled={!ready || loading}
            className="h-12 text-base"
            onChange={(event) => {
              setDomain(event.target.value)
              setSchool(null)
              setError(null)
            }}
          />
        </div>

        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}

        {school && (
          <div className="flex items-center gap-3 rounded-xl border bg-card p-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white">
              {school.logo ? (
                <img
                  src={school.logo}
                  alt=""
                  className="h-12 w-12 object-contain"
                  onError={(event) => {
                    event.currentTarget.style.display = "none"
                  }}
                />
              ) : (
                <Building2 className="h-6 w-6 text-primary" />
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate font-medium text-foreground">{school.schoolName}</p>
              <p className="truncate text-sm text-muted-foreground">{school.host}</p>
            </div>
          </div>
        )}

        {switching && previous && school && (
          <p className="text-sm text-muted-foreground">
            This will switch you from {previous.schoolName} to {school.schoolName}.
          </p>
        )}

        <Button type="submit" className="h-12 w-full text-base" disabled={!ready || loading || !domain.trim()}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {school ? "Open school" : "Continue"}
        </Button>
      </form>

      {!native && (playUrl || appStoreUrl) && (
        <div className="mt-8 space-y-3">
          <p className="text-sm text-muted-foreground">Or get the EduX app. The school domain above stays filled in.</p>
          {playUrl && (
            <Button variant="outline" className="h-12 w-full" asChild>
              <a href={playUrl}>Get it on Google Play</a>
            </Button>
          )}
          {appStoreUrl && (
            <Button variant="outline" className="h-12 w-full" asChild>
              <a href={appStoreUrl}>Download on the App Store</a>
            </Button>
          )}
        </div>
      )}
    </main>
  )
}
