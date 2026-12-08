import { NextRequest, NextResponse } from 'next/server'
import jwt from 'jsonwebtoken'
// Thin adapter for Next.js App Router to invoke backend controllers/services.
// Controllers keep an Express-style (req, res) shape for historical reasons;
// this adapter builds that shape from NextRequest and enforces auth context.
//
// Company vs tenant (#13): company users never receive school tenant context and
// cannot call non-platform APIs (see company-boundary.js).
// Domain → tenant (#11): tenant context from JWT (auth) or Host→Tenant.domain
// (public). Never "first tenant" fallback; client cannot switch schools via header.

import {
  assertCompanyNotOnTenantApi,
  assertTenantNotOnCompanyApi,
  CompanyTenantForbiddenError,
  TenantCompanyForbiddenError,
} from '@/lib/backend/auth/company-boundary.js'
import { resolveRequestTenant } from '@/lib/backend/auth/tenant-resolution.js'
import { corporateRecheckSkipped } from '@/lib/backend/modules/corporates/corporate-access.js'
import {
  AUTH_COOKIE_NAME,
  extractAuthToken,
  getClearAuthCookieOptions,
  type AuthCookieOptions,
} from '@/lib/auth/auth-cookie'

interface CookieToSet {
  name: string
  value: string
  options?: Partial<AuthCookieOptions> & { maxAge?: number }
}

interface MockRes {
  statusCode: number
  data: any
  cookiesToSet: CookieToSet[]
  status(code: number): this
  json(body: any): void
  cookie(name: string, value: string, options?: CookieToSet['options']): this
}

interface DecodedJwt {
  userId: string
  userType: 'company' | 'tenant'
  tenantId: string | null
  roleIds?: string[]
  permVersion?: number
  iat?: number
  exp?: number
}

const decodeAuthToken = (token: string | null): DecodedJwt | null => {
  if (!token) return null
  try {
    const secret = process.env.JWT_SECRET || 'your_jwt_secret'
    return jwt.verify(token, secret) as DecodedJwt
  } catch {
    // Invalid/expired token — controllers will handle the missing req.user.
    return null
  }
}

const createMockReq = async (nextReq: NextRequest, params: any = {}, query: any = {}) => {
  const headers = Object.fromEntries(nextReq.headers)
  // Prefer Authorization Bearer, fall back to httpOnly auth cookie
  const rawToken = extractAuthToken(nextReq)
  const user = decodeAuthToken(rawToken)

  // #11: bind tenant from JWT (tenant users) or Host domain / controlled dev header
  const { tenantId, source: tenantSource } = await resolveRequestTenant({
    user,
    headers,
  })

  // Ensure req.user is never null — controllers destructure req.user.tenantId.
  // Also map userId -> id for controllers that destructure { id } from req.user
  // (e.g. staff-attendance, leave, payroll).
  //
  // RBAC v2: JWT now carries roleIds[] + permVersion instead of old role object.
  const safeUser = user
    ? {
        ...user,
        id: user.userId,
        // Company: always null. Tenant: JWT-bound school only.
        tenantId: user.userType === 'company' ? null : tenantId,
        roleIds: user.roleIds ?? [],
        permVersion: user.permVersion ?? 0,
        role: (user as any).role ?? null,
      }
    : (tenantId
        ? {
            tenantId,
            userId: null,
            userType: 'tenant' as const,
            roleIds: [],
            permVersion: 0,
            role: null,
            id: null,
          }
        : null)

  // Block company users on school APIs, and school users on company APIs.
  // Host type is not identity — JWT userType is.
  const requestPath = nextReq.nextUrl?.pathname ?? nextReq.url
  assertCompanyNotOnTenantApi(safeUser, requestPath)
  assertTenantNotOnCompanyApi(safeUser, requestPath)

  // A corporate admin's school session is checked on every API call.
  // Login, logout, and password reset are skipped so a stale cookie cannot block them.
  if (safeUser && "userId" in safeUser && safeUser.userId && !corporateRecheckSkipped(requestPath)) {
    const { corporateSessionDenial } = await import(
      "@/lib/backend/modules/corporates/corporate-session.js"
    )
    const denial = await corporateSessionDenial(nextReq, safeUser, requestPath)
    if (denial) throw denial
  }

  return {
    body: nextReq.method !== 'GET' && nextReq.method !== 'HEAD'
      ? await nextReq.json().catch(() => ({}))
      : {},
    params,
    query,
    headers,
    method: nextReq.method,
    url: nextReq.url,
    user: safeUser,
    // Raw JWT for logout blacklist / controllers that need it
    authToken: rawToken,
    cookies: nextReq.cookies,
    // Company never carries school tenant context
    tenantId: user?.userType === 'company' ? null : tenantId,
    tenantSource,
  }
}

const createMockRes = (): [MockRes, Promise<any>] => {
  let resolve: (value: any) => void
  const promise = new Promise<any>((res) => { resolve = res })
  const mock: MockRes = {
    statusCode: 200,
    data: null,
    cookiesToSet: [],
    status(code: number) {
      this.statusCode = code
      return this
    },
    json(body: any) {
      this.data = body
      resolve({ status: this.statusCode, data: body, cookiesToSet: this.cookiesToSet })
    },
    cookie(name: string, value: string, options?: CookieToSet['options']) {
      this.cookiesToSet.push({ name, value, options })
      return this
    },
  }
  return [mock, promise]
}

export type InvokeControllerOptions = {
  /**
   * Permission code(s) checked via Guard before the controller runs.
   * Pass an array to allow any of them (e.g. leave:approve OR leave:manage).
   * Errors map to 401/403 instead of unhandled 500.
   */
  permission?: string | string[]
}

async function enforcePermission(
  req: NextRequest,
  permission?: string | string[]
): Promise<void> {
  if (!permission) return
  const { Guard } = await import('@/lib/backend/rbac/guards.js')
  const codes = Array.isArray(permission) ? permission : [permission]
  let lastError: unknown
  for (const code of codes) {
    try {
      await Guard.action(req, code)
      return
    } catch (e) {
      lastError = e
    }
  }
  throw lastError
}

// Helper to invoke controller method with mocks (business stays in /backend)
// Handles both static and class-instance methods.
// `routeParams` may be a plain object or a Promise (Next.js 15+ dynamic params).
export const invokeBackendController = async (
  controller: any,
  method: string,
  req: NextRequest,
  routeParams: Record<string, string> | Promise<Record<string, string>> = {},
  options: InvokeControllerOptions = {}
) => {
  try {
    // Optional RBAC guard (must be inside try so 403/401 are not raw 500s)
    await enforcePermission(req, options.permission)

    const resolvedParams = await routeParams
    const query = Object.fromEntries(req.nextUrl.searchParams)
    const mockReq = await createMockReq(req, resolvedParams, query)
    const [mockRes, responsePromise] = createMockRes()

    // Some controllers are classes (e.g. students/teachers); instantiate if needed
    const ctrl = typeof controller === 'function' && controller.prototype ? new controller() : controller
    const fn = ctrl[method] || controller[method]
    await fn.call(ctrl, mockReq, mockRes)
    const result = await responsePromise
    // The responseHandler already wraps data in { status, data, message } format.
    // Return the full response body so the frontend ApiResponse<T> contract is preserved.
    const response = NextResponse.json(result.data, { status: result.status })
    clearRevokedCorporateCookie(response, result.status, result.data)
    // Apply cookies set by controllers (login / logout auth cookie)
    const cookiesToSet: CookieToSet[] = result.cookiesToSet || mockRes.cookiesToSet || []
    for (const c of cookiesToSet) {
      response.cookies.set(c.name, c.value, {
        httpOnly: c.options?.httpOnly ?? true,
        secure: c.options?.secure ?? process.env.NODE_ENV === 'production',
        sameSite: (c.options?.sameSite as 'lax' | 'strict' | 'none') ?? 'lax',
        path: c.options?.path ?? '/',
        maxAge: c.options?.maxAge,
      })
    }
    return response
  } catch (error) {
    const err = error as Error & { statusCode?: number; code?: string; name?: string }
    if (
      err instanceof CompanyTenantForbiddenError ||
      err?.name === 'CompanyTenantForbiddenError' ||
      err?.code === 'COMPANY_TENANT_FORBIDDEN'
    ) {
      return NextResponse.json(
        { status: 'fail', message: err.message, code: 'COMPANY_TENANT_FORBIDDEN' },
        { status: 403 }
      )
    }
    if (
      err instanceof TenantCompanyForbiddenError ||
      err?.name === 'TenantCompanyForbiddenError' ||
      err?.code === 'TENANT_COMPANY_FORBIDDEN'
    ) {
      return NextResponse.json(
        { status: 'fail', message: err.message, code: 'TENANT_COMPANY_FORBIDDEN' },
        { status: 403 }
      )
    }
    // ForbiddenError uses statusCode; also match by name if status was lost
    if (
      err?.statusCode === 403 ||
      err?.statusCode === 401 ||
      err?.name === 'ForbiddenError'
    ) {
      const status =
        err.statusCode === 401 || err.statusCode === 403 ? err.statusCode : 403
      const denied = NextResponse.json(
        { status: 'fail', message: err.message, code: err.code },
        { status }
      )
      clearRevokedCorporateCookie(denied, status, { code: err.code })
      return denied
    }
    return NextResponse.json({ status: 'fail', message: err.message }, { status: 500 })
  }
}

/**
 * Turn a campus revocation from Guard into the 401 the browser already understands.
 * Routes that do not use invokeBackendController must return this.
 */
export function corporateRevokedResponse(denial: unknown): NextResponse | null {
  if (!denial || typeof denial !== "object") return null
  const error = denial as { statusCode?: number; code?: string; message?: string }
  if (error.statusCode !== 401 || error.code !== "CORPORATE_ACCESS_REVOKED") return null
  const response = NextResponse.json(
    { status: "fail", message: error.message, code: error.code },
    { status: 401 },
  )
  clearRevokedCorporateCookie(response, 401, { code: error.code })
  return response
}

/** A revoked campus session must drop the cookie, or the next request signs them in again. */
function clearRevokedCorporateCookie(response: NextResponse, status: number, body: unknown) {
  if (
    status === 401 &&
    body &&
    typeof body === 'object' &&
    (body as { code?: string }).code === 'CORPORATE_ACCESS_REVOKED'
  ) {
    response.cookies.set(AUTH_COOKIE_NAME, '', getClearAuthCookieOptions())
  }
}
