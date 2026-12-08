const APP_ORIGIN = (process.env.NEXT_PUBLIC_EDUX_APP_ORIGIN || "https://app.eduxsol.com").replace(/\/$/, "")

/** Host from a Tenant.domain value. Keeps a port. Does not add or remove www. */
export function schoolHostFromDomain(stored: string | null | undefined): string | null {
  const trimmed = String(stored ?? "").trim()
  if (!trimmed) return null
  try {
    if (/^https?:\/\//i.test(trimmed)) return new URL(trimmed).host.toLowerCase()
  } catch {
    return null
  }
  const host = trimmed.split("/")[0]?.trim().toLowerCase()
  if (!host || host.includes("@") || /\s/.test(host)) return null
  return host
}

/** Link that opens the EduX landing screen with this school's domain filled in. */
export function eduxOpenLink(storedDomain: string | null | undefined): string | null {
  const host = schoolHostFromDomain(storedDomain)
  if (!host) return null
  return `${APP_ORIGIN}/open?domain=${encodeURIComponent(host)}`
}

export function eduxAppOrigin(): string {
  return APP_ORIGIN
}

export function eduxPlayStoreUrl(host: string | null | undefined): string | null {
  const base = process.env.NEXT_PUBLIC_EDUX_PLAY_URL
  if (!base) return null
  try {
    const url = new URL(base)
    if (host) url.searchParams.set("referrer", `domain=${host}`)
    return url.toString()
  } catch {
    return base
  }
}

export function eduxAppStoreUrl(): string | null {
  const url = process.env.NEXT_PUBLIC_EDUX_APP_STORE_URL
  return url?.trim() || null
}
