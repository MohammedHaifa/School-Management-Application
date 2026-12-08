import { NextRequest } from 'next/server'
import { invokeBackendController } from '@/lib/api/server-adapter'

// GET /api/tenants/invite/[token] — validate school-admin invite (public)
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const TenantController = (await import('@backend/modules/tenants/tenant.controller.js')).default
  return invokeBackendController(TenantController, 'validateAdminInviteToken', req, params)
}
