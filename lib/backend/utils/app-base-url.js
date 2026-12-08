/**
 * Resolve the public base URL used for invite / registration links.
 *
 * Priority:
 *  1. Tenant.domain (mapped custom domain / subdomain)
 *  2. Request origin or Host header (admin's current host)
 *  3. APP_URL env
 *  4. http://localhost:3000 (local last resort)
 */

import { prisma } from "../lib/prisma.js";

const stripToHostname = (raw) => {
  if (!raw || typeof raw !== "string") return null;
  return (
    raw
      .replace(/^https?:\/\//i, "")
      .split("/")[0]
      .split(":")[0]
      .trim()
      .toLowerCase() || null
  );
};

const protocolFromHeaders = (headers = {}) => {
  const xfProto = headers["x-forwarded-proto"] || headers["x-forwarded-protocol"];
  if (typeof xfProto === "string" && xfProto.length) {
    return xfProto.split(",")[0].trim().toLowerCase() === "https" ? "https" : "http";
  }
  const origin = headers.origin || headers.Origin;
  if (typeof origin === "string" && origin.startsWith("https://")) return "https";
  if (typeof origin === "string" && origin.startsWith("http://")) return "http";
  if (process.env.NODE_ENV === "production") return "https";
  return "http";
};

const originFromHeaders = (headers = {}) => {
  const origin = headers.origin || headers.Origin;
  if (typeof origin === "string" && /^https?:\/\//i.test(origin)) {
    return origin.replace(/\/$/, "");
  }

  const host =
    headers["x-forwarded-host"] ||
    headers["x-forwarded-Host"] ||
    headers.host ||
    headers.Host;
  if (!host || typeof host !== "string") return null;

  const hostClean = host.split(",")[0].trim();
  if (!hostClean) return null;
  const protocol = protocolFromHeaders(headers);
  return `${protocol}://${hostClean}`.replace(/\/$/, "");
};

/**
 * @param {{ headers?: Record<string, string>, tenantId?: string | null }} opts
 * @returns {Promise<string>} base URL without trailing slash
 */
export async function resolveAppBaseUrl({ headers = {}, tenantId = null } = {}) {
  // 1) Tenant mapped domain
  if (tenantId) {
    try {
      const tenant = await prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { domain: true },
      });
      const hostname = stripToHostname(tenant?.domain);
      if (hostname) {
        // Prefer request protocol when available so local mapped hosts stay http
        const protocol = protocolFromHeaders(headers);
        return `${protocol}://${hostname}`;
      }
    } catch {
      // fall through
    }
  }

  // 2) Current request host / origin
  const fromRequest = originFromHeaders(headers);
  if (fromRequest) return fromRequest;

  // 3) Explicit env
  const appUrl = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL;
  if (appUrl && typeof appUrl === "string") {
    return appUrl.replace(/\/$/, "");
  }

  // 4) Local last resort
  return "http://localhost:3000";
}

/**
 * Build a full invite / register URL on the resolved base.
 * @param {string} path e.g. "/staff-register"
 * @param {Record<string, string>} [query]
 * @param {{ headers?: Record<string, string>, tenantId?: string | null }} [opts]
 */
export async function buildAppUrl(path, query = {}, opts = {}) {
  const base = await resolveAppBaseUrl(opts);
  const url = new URL(path.startsWith("/") ? path : `/${path}`, `${base}/`);
  for (const [key, value] of Object.entries(query || {})) {
    if (value != null && value !== "") url.searchParams.set(key, String(value));
  }
  return url.toString();
}

export default { resolveAppBaseUrl, buildAppUrl };
