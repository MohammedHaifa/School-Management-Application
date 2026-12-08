/**
 * HTTP client from EdZul BFF → Learn FastAPI.
 * Local: ERP JWT in Authorization (LEARN_REQUIRE_OIDC=false / localhost).
 * Cloud Run: Google ID token in Authorization, ERP JWT in X-EdZul-Authorization.
 */

import { extractAuthToken } from "@/lib/auth/auth-cookie"

export function getLearnApiUrl() {
  return String(process.env.LEARN_API_URL || "").replace(/\/$/, "")
}

export function isLearnConfigured() {
  return Boolean(getLearnApiUrl())
}

export function erpJwtFromRequest(req) {
  return extractAuthToken(req)
}

function isLocalLearn(baseUrl) {
  if (process.env.LEARN_REQUIRE_OIDC === "false") return true
  try {
    const host = new URL(baseUrl).hostname
    return host === "localhost" || host === "127.0.0.1"
  } catch {
    return false
  }
}

function parseCallerSa() {
  const raw = process.env.LEARN_CALLER_SA_JSON
  if (!raw) return null
  try {
    const text = raw.trim().startsWith("{")
      ? raw
      : Buffer.from(raw, "base64").toString("utf8")
    return JSON.parse(text)
  } catch {
    return null
  }
}

async function googleIdToken(audience) {
  const creds = parseCallerSa()
  if (!creds?.client_email || !creds?.private_key) return null
  const { JWT } = await import("google-auth-library")
  const client = new JWT({
    email: creds.client_email,
    key: creds.private_key,
  })
  return client.fetchIdToken(audience)
}

export class LearnUnavailableError extends Error {
  constructor(message = "Learn is not configured.", statusCode = 503) {
    super(message)
    this.name = "LearnUnavailableError"
    this.statusCode = statusCode
    this.code = "LEARN_UNAVAILABLE"
  }
}

/**
 * @param {string} path  e.g. /v1/ask
 * @param {{ method?: string, body?: unknown, erpJwt: string, search?: string }} opts
 */
function learnRequest(path, opts) {
  const base = getLearnApiUrl()
  if (!base) {
    throw new LearnUnavailableError(
      "LEARN_API_URL is not set. Point it at the Learn API (local: http://127.0.0.1:8000)."
    )
  }
  const method = opts.method || "GET"
  const url = `${base}${path}${opts.search || ""}`
  const headers = {
    "Content-Type": "application/json",
    "X-Request-Id": globalThis.crypto?.randomUUID?.() || `${Date.now()}`,
  }
  if (isLocalLearn(base)) {
    headers.Authorization = `Bearer ${opts.erpJwt}`
  } else {
    return { needsToken: true, base, method, url, headers, body: opts.body }
  }
  return { needsToken: false, base, method, url, headers, body: opts.body }
}

export async function learnFetch(path, opts) {
  const req = await authorizeLearn(path, opts)
  const res = await fetch(req.url, {
    method: req.method,
    headers: req.headers,
    body: req.body === undefined ? undefined : JSON.stringify(req.body),
  })
  const text = await res.text()
  let json = null
  if (text) {
    try {
      json = JSON.parse(text)
    } catch {
      json = { error: text.slice(0, 400) }
    }
  }
  return { status: res.status, json }
}

/**
 * Binary Learn response (textbook figures). Same auth as learnFetch.
 * @param {string} path
 * @param {{ method?: string, erpJwt: string }} opts
 */
export async function learnFetchRaw(path, opts) {
  const req = await authorizeLearn(path, opts)
  const res = await fetch(req.url, { method: req.method, headers: req.headers })
  const body = Buffer.from(await res.arrayBuffer())
  return {
    status: res.status,
    contentType: res.headers.get("content-type") || "",
    body,
  }
}

async function authorizeLearn(path, opts) {
  const req = learnRequest(path, opts)
  if (!req.needsToken) return req
  const idToken = await googleIdToken(new URL(req.base).origin)
  if (!idToken) {
    throw new LearnUnavailableError(
      "LEARN_CALLER_SA_JSON is required when LEARN_API_URL is Cloud Run."
    )
  }
  req.headers.Authorization = `Bearer ${idToken}`
  req.headers["X-EdZul-Authorization"] = `Bearer ${opts.erpJwt}`
  return req
}
