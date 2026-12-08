import { NextRequest, NextResponse } from 'next/server'

// Routes that don't require authentication
const PUBLIC_ROUTES = [
  '/api/public',
  '/api/auth',
  '/api/webhooks',
]

const COMPANY_HOSTS = new Set(['edzul.com', 'www.edzul.com', 'company.edzul.com'])

const isPublicRoute = (pathname: string): boolean => {
  return PUBLIC_ROUTES.some(route => pathname.startsWith(route))
}

function isCompanyHost(request: NextRequest): boolean {
  if (process.env.NEXT_PUBLIC_HOST_TYPE === 'company') return true
  const hostname = (request.headers.get('host') || '').split(':')[0].toLowerCase()
  return COMPANY_HOSTS.has(hostname)
}

export function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname

  // Company public site: keep the URL as "/" and serve the marketing page.
  // Tenant hosts never hit this — they still land on /home.
  if (pathname === '/' && isCompanyHost(request)) {
    return NextResponse.rewrite(new URL('/edzul.html', request.url))
  }

  // Skip middleware for public routes and static files
  if (isPublicRoute(pathname)) {
    return NextResponse.next()
  }

  // Just pass through - actual auth validation happens in API route handlers
  // This allows backend controllers to handle authentication with Prisma access
  return NextResponse.next()
}

export const config = {
  matcher: [
    '/',
    '/api/:path*',
  ],
}
