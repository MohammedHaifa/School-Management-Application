/**
 * CommonJS/ESM-friendly auth cookie helpers for backend modules (.js).
 * Mirrors lib/auth/auth-cookie.ts for services that cannot import TS paths.
 */

export const AUTH_COOKIE_NAME = "auth_token";
export const AUTH_COOKIE_MAX_AGE_SECONDS = 24400 * 60 * 60;

export function getAuthCookieOptions(maxAgeSeconds = AUTH_COOKIE_MAX_AGE_SECONDS) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export function getClearAuthCookieOptions() {
  return getAuthCookieOptions(0);
}

export function extractBearerToken(authHeader) {
  if (!authHeader || !String(authHeader).startsWith("Bearer ")) return null;
  const token = String(authHeader).slice(7).trim();
  return token || null;
}

export function extractTokenFromCookieHeader(cookieHeader) {
  if (!cookieHeader) return null;
  const parts = String(cookieHeader).split(";");
  for (const part of parts) {
    const [rawName, ...rest] = part.trim().split("=");
    if (rawName === AUTH_COOKIE_NAME) {
      const value = rest.join("=").trim();
      if (!value) return null;
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }
  return null;
}

/**
 * @param {object} req - Express-like or NextRequest-like
 * @returns {string|null}
 */
export function extractAuthToken(req) {
  if (!req) return null;

  let authHeader = null;
  if (req.headers) {
    if (typeof req.headers.get === "function") {
      authHeader = req.headers.get("authorization");
    } else {
      authHeader = req.headers.authorization || req.headers.Authorization;
    }
  }

  const fromBearer = extractBearerToken(authHeader);
  if (fromBearer) return fromBearer;

  // NextRequest cookies API
  if (req.cookies && typeof req.cookies.get === "function") {
    const c = req.cookies.get(AUTH_COOKIE_NAME);
    if (c?.value) return c.value;
  }

  let cookieHeader = null;
  if (req.headers) {
    if (typeof req.headers.get === "function") {
      cookieHeader = req.headers.get("cookie");
    } else {
      cookieHeader = req.headers.cookie || req.headers.Cookie;
    }
  }

  return extractTokenFromCookieHeader(cookieHeader);
}
