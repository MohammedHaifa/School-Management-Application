/**
 * Multi-tenant resolution (issue #11).
 *
 * Same rules in every environment (dev and production):
 *   1. Authenticated tenant users → JWT.tenantId only (never client header switch)
 *   2. Login / unauthenticated → request Host (exact) → Tenant.domain (exact)
 *   3. Company users → always null
 *
 * NEVER fall back to "first tenant" or trust x-tenant-id to choose a school.
 * Domain is stored and matched exactly as provided at tenant create (including port if set).
 */

import { prisma } from "../lib/prisma.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Host key from a request value (Origin URL or Host header).
 * Keeps port: http://localhost:3000 → localhost:3000
 *
 * @param {string | null | undefined} raw
 */
export function requestHostKey(raw) {
  if (!raw || typeof raw !== "string") return null;
  const s = raw.trim();
  if (!s) return null;

  if (/^https?:\/\//i.test(s)) {
    try {
      const u = new URL(s);
      // u.host includes hostname + port when present
      return u.host || null;
    } catch {
      return null;
    }
  }

  // Host / X-Forwarded-Host style: "localhost:3000" or "school.example.com"
  return s.split("/")[0].trim() || null;
}

/**
 * Candidate strings to match against tenants.domain (exact equality each).
 * Supports domains stored as:
 *   - host:port          e.g. localhost:3000
 *   - full origin        e.g. http://localhost:3000
 * Does not rewrite stored values; tries common request forms.
 *
 * @param {string | null | undefined} raw
 * @returns {string[]}
 */
export function domainLookupCandidates(raw) {
  /** @type {Set<string>} */
  const out = new Set();
  if (!raw || typeof raw !== "string") return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];

  out.add(trimmed);

  const host = requestHostKey(trimmed);
  if (host) {
    out.add(host);
    out.add(`http://${host}`);
    out.add(`https://${host}`);
  }

  return [...out];
}

const SCHOOL_HOST_RE = /^[a-z0-9.-]+$/i;

/**
 * Full school domain typed on the EduX app landing screen, or carried in
 * https://app.eduxsol.com/open?domain=
 * Accepts a host or a pasted URL. Rejects a short label such as "rsl".
 * Does not add or remove "www". Keeps a port when the user typed one.
 *
 * @param {string | null | undefined} raw
 * @returns {{ ok: true, host: string, candidates: string[] } | { ok: false, message: string }}
 */
export function schoolHostInput(raw) {
  if (!raw || typeof raw !== "string" || !raw.trim()) {
    return { ok: false, message: "Enter the school domain." };
  }
  const trimmed = raw.trim();
  if (trimmed.length > 253) {
    return { ok: false, message: "Enter the full school domain." };
  }

  const hostKey = requestHostKey(trimmed);
  if (!hostKey || hostKey.includes("@") || /\s/.test(hostKey)) {
    return { ok: false, message: "Enter the full school domain." };
  }

  const host = hostKey.toLowerCase();
  const hostname = host.split(":")[0];
  const isLocal = hostname === "localhost" || hostname === "127.0.0.1";
  if (!SCHOOL_HOST_RE.test(hostname) || (!isLocal && !hostname.includes("."))) {
    return {
      ok: false,
      message: "Enter the full school domain, such as rsl.eduxsol.com.",
    };
  }

  return { ok: true, host, candidates: domainLookupCandidates(host) };
}

/**
 * Origin to open in the WebView for a value stored on Tenant.domain.
 * A stored http(s) origin is kept. A bare host becomes https, except localhost.
 *
 * @param {string | null | undefined} stored
 * @returns {string | null}
 */
export function originForStoredDomain(stored) {
  if (!stored || typeof stored !== "string" || !stored.trim()) return null;
  const trimmed = stored.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      return new URL(trimmed).origin;
    } catch {
      return null;
    }
  }
  const hostKey = requestHostKey(trimmed);
  if (!hostKey) return null;
  const host = hostKey.toLowerCase();
  const hostname = host.split(":")[0];
  const protocol = hostname === "localhost" || hostname === "127.0.0.1" ? "http" : "https";
  return `${protocol}://${host}`;
}

/** @deprecated use requestHostKey — kept as alias for older imports */
export function extractHostname(raw) {
  return requestHostKey(raw);
}

/**
 * Prefer Origin, then X-Forwarded-Host, then Host.
 * Value is exact host[:port] for DB domain match.
 *
 * @param {Record<string, string | string[] | undefined> | Headers | null | undefined} headers
 */
export function hostnameFromHeaders(headers) {
  if (!headers) return null;

  const get = (key) => {
    if (typeof headers.get === "function") {
      return headers.get(key) || headers.get(key.toLowerCase());
    }
    const h = /** @type {Record<string, string | string[] | undefined>} */ (
      headers
    );
    const raw =
      h[key] ??
      h[key.toLowerCase()] ??
      h[key.replace(/-/g, "")] ??
      undefined;
    return Array.isArray(raw) ? raw[0] : raw;
  };

  const origin = get("origin") || get("Origin");
  const fromOrigin = requestHostKey(origin);
  if (fromOrigin) return fromOrigin;

  const xfHost = get("x-forwarded-host") || get("X-Forwarded-Host");
  if (xfHost && typeof xfHost === "string") {
    const first = xfHost.split(",")[0].trim();
    const host = requestHostKey(first);
    if (host) return host;
  }

  const host = get("host") || get("Host");
  return requestHostKey(host);
}

/**
 * @param {string | null | undefined} value
 */
export function asTenantUuid(value) {
  if (!value || typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!UUID_REGEX.test(trimmed)) return null;
  return trimmed;
}

/**
 * @param {string} reason
 * @param {Record<string, unknown>} [meta]
 */
export function logTenantResolution(reason, meta = {}) {
  const payload = {
    event: "tenant_resolution",
    reason,
    ...meta,
    at: new Date().toISOString(),
  };
  if (
    reason.startsWith("fail") ||
    reason.includes("unknown") ||
    reason.includes("mismatch") ||
    reason.includes("reject")
  ) {
    console.warn("[tenant-resolution]", JSON.stringify(payload));
  } else if (process.env.LOG_LEVEL === "debug") {
    console.debug("[tenant-resolution]", JSON.stringify(payload));
  }
}

/**
 * Resolve tenant UUID from request host → Tenant.domain (exact match on candidates).
 *
 * @param {Record<string, string | string[] | undefined> | Headers} headers
 * @param {{ findUnique?: Function, findFirst?: Function }} [db]
 * @returns {Promise<string | null>}
 */
export async function resolveTenantIdFromHost(headers, db = prisma) {
  const host = hostnameFromHeaders(headers);
  if (!host) {
    logTenantResolution("fail_no_hostname");
    return null;
  }

  const candidates = domainLookupCandidates(host);
  try {
    // Prefer findFirst with IN so either "localhost:3000" or "http://localhost:3000" hits
    if (typeof db.tenant.findFirst === "function") {
      const tenant = await db.tenant.findFirst({
        where: { domain: { in: candidates } },
        select: { id: true, domain: true },
      });
      if (tenant?.id) {
        logTenantResolution("ok_domain_db", {
          host,
          matchedDomain: tenant.domain,
          tenantId: tenant.id,
        });
        return tenant.id;
      }
    } else {
      for (const domain of candidates) {
        const tenant = await db.tenant.findUnique({
          where: { domain },
          select: { id: true },
        });
        if (tenant?.id) {
          logTenantResolution("ok_domain_db", { host, matchedDomain: domain, tenantId: tenant.id });
          return tenant.id;
        }
      }
    }
  } catch (err) {
    logTenantResolution("fail_domain_lookup_error", {
      host,
      error: err instanceof Error ? err.message : String(err),
    });
    return null;
  }

  logTenantResolution("fail_unknown_host", { host, candidates });
  return null;
}

/**
 * Pure request tenant binding (no DB).
 *
 * @param {object} opts
 * @param {{ userType?: string, tenantId?: string | null } | null | undefined} opts.user
 * @param {string | null | undefined} opts.hostTenantId
 * @param {string | null | undefined} [opts.headerTenantId]
 * @returns {{ tenantId: string | null, source: string }}
 */
export function bindRequestTenant({
  user,
  hostTenantId = null,
  headerTenantId = null,
}) {
  if (user?.userType === "company") {
    return { tenantId: null, source: "company" };
  }

  if (user && (user.userType === "tenant" || user.tenantId != null)) {
    const jwtTenant = asTenantUuid(user.tenantId) || user.tenantId || null;
    if (hostTenantId && jwtTenant && hostTenantId !== jwtTenant) {
      logTenantResolution("warn_host_jwt_mismatch", {
        hostTenantId,
        jwtTenantId: jwtTenant,
      });
    }
    if (headerTenantId && jwtTenant && headerTenantId !== jwtTenant) {
      logTenantResolution("reject_header_switch", {
        headerTenantId: asTenantUuid(headerTenantId) || "(non-uuid)",
        jwtTenantId: jwtTenant,
      });
    }
    return { tenantId: jwtTenant, source: "jwt" };
  }

  if (hostTenantId) {
    return { tenantId: hostTenantId, source: "host" };
  }

  if (headerTenantId) {
    logTenantResolution("reject_unauthenticated_header", {
      headerTenantId: String(headerTenantId).slice(0, 64),
    });
  }

  return { tenantId: null, source: "none" };
}

/**
 * @param {Record<string, string | string[] | undefined> | Headers} headers
 * @param {{ findUnique?: Function }} [db]
 */
export async function resolveLoginTenantId(headers, db = prisma) {
  const hostTenantId = await resolveTenantIdFromHost(headers, db);
  if (hostTenantId) return { tenantId: hostTenantId, source: "host" };

  logTenantResolution("login_no_tenant_context");
  return { tenantId: null, source: "none" };
}

/**
 * @param {object} opts
 * @param {{ userType?: string, tenantId?: string | null } | null | undefined} opts.user
 * @param {Record<string, string | string[] | undefined> | Headers} opts.headers
 * @param {{ findUnique?: Function }} [opts.db]
 */
export async function resolveRequestTenant({ user, headers, db = prisma }) {
  const hostTenantId = await resolveTenantIdFromHost(headers, db);

  let headerTenantId = null;
  if (typeof headers.get === "function") {
    headerTenantId = headers.get("x-tenant-id");
  } else if (headers && typeof headers === "object") {
    const h = /** @type {Record<string, string | string[] | undefined>} */ (
      headers
    );
    const raw = h["x-tenant-id"] ?? h["X-Tenant-Id"];
    headerTenantId = Array.isArray(raw) ? raw[0] : raw ?? null;
  }

  return bindRequestTenant({
    user,
    hostTenantId,
    headerTenantId,
  });
}

export default {
  requestHostKey,
  domainLookupCandidates,
  extractHostname,
  hostnameFromHeaders,
  asTenantUuid,
  logTenantResolution,
  resolveTenantIdFromHost,
  bindRequestTenant,
  resolveLoginTenantId,
  resolveRequestTenant,
};
