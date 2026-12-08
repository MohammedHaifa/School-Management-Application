import { NextRequest } from 'next/server'
import { invokeBackendController } from '@/lib/api/server-adapter'

/**
 * GET /api/teacher-dashboard/me
 * Logged-in user's teaching home: sections, subjects, today's periods.
 */
export async function GET(req: NextRequest) {
  const Controller = (
    await import(
      '@/lib/backend/modules/teacher-dashboard/teacher-dashboard.controller.js'
    )
  ).default
  return invokeBackendController(Controller, 'getMyHome', req, {}, {
    permission: ['dashboard:view', 'teacher-assignments:read'],
  })
}
