import { NextRequest } from 'next/server'
import { invokeBackendController } from '@/lib/api/server-adapter'

/**
 * GET /api/principal-dashboard/me
 * School pulse KPIs for Principal / Head Master / School Admin.
 */
export async function GET(req: NextRequest) {
  const Controller = (
    await import(
      '@/lib/backend/modules/principal-dashboard/principal-dashboard.controller.js'
    )
  ).default
  return invokeBackendController(Controller, 'getHome', req, {}, {
    permission: ['dashboard:view', 'reports:view', 'admin:super'],
  })
}
