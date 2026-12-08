/**
 * Shared auth cookie helpers for JWT session storage.
 * Cookie is httpOnly so JS cannot read it (XSS-resistant).
 */

export const AUTH_COOKIE_NAME = "auth_token"

/** Match current JWT TTL (24400h) used in auth.service.js */
export const AUTH_COOKIE_MAX_AGE_SECONDS = 24400 * 60 * 60

export type AuthCookieOptions = {
  httpOnly: true
  secure: boolean
  sameSite: "lax"
  path: string
  maxAge: number
}

export function getAuthCookieOptions(
  maxAgeSeconds: number = AUTH_COOKIE_MAX_AGE_SECONDS,
): AuthCookieOptions {
  return {
    httpOnly: true,
    // Secure only in production so local http://localhost still works
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: maxAgeSeconds,
  }
}

export function getClearAuthCookieOptions(): AuthCookieOptions {
  return {
    ...getAuthCookieOptions(0),
    maxAge: 0,
  }
}

export function extractBearerToken(authHeader?: string | null): string | null {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null
  const token = authHeader.slice(7).trim()
  return token || null
}

/** Parse auth_token from a raw Cookie header string. */
export function extractTokenFromCookieHeader(
  cookieHeader?: string | null,
): string | null {
  if (!cookieHeader) return null
  const parts = cookieHeader.split(";")
  for (const part of parts) {
    const [rawName, ...rest] = part.trim().split("=")
    if (rawName === AUTH_COOKIE_NAME) {
      const value = rest.join("=").trim()
      if (!value) return null
      try {
        return decodeURIComponent(value)
      } catch {
        return value
      }
    }
  }
  return null
}

/**
 * Resolve JWT from Authorization Bearer (preferred for API clients) or auth cookie.
 * Works with NextRequest-like objects and plain header maps.
 */
export function extractAuthToken(source: {
  headers?: Headers | Record<string, string | string[] | undefined> | null
  cookies?: { get?: (name: string) => { value: string } | undefined } | null
}): string | null {
  const headers = source.headers

  let authHeader: string | null | undefined
  if (headers && typeof (headers as Headers).get === "function") {
    authHeader = (headers as Headers).get("authorization")
  } else if (headers && typeof headers === "object") {
    const h = headers as Record<string, string | string[] | undefined>
    const raw = h.authorization ?? h.Authorization
    authHeader = Array.isArray(raw) ? raw[0] : raw
  }

  const fromBearer = extractBearerToken(authHeader)
  if (fromBearer) return fromBearer

  if (source.cookies && typeof source.cookies.get === "function") {
    const c = source.cookies.get(AUTH_COOKIE_NAME)
    if (c?.value) return c.value
  }

  let cookieHeader: string | null | undefined
  if (headers && typeof (headers as Headers).get === "function") {
    cookieHeader = (headers as Headers).get("cookie")
  } else if (headers && typeof headers === "object") {
    const h = headers as Record<string, string | string[] | undefined>
    const raw = h.cookie ?? h.Cookie
    cookieHeader = Array.isArray(raw) ? raw[0] : raw
  }

  return extractTokenFromCookieHeader(cookieHeader)
}
