import { NextRequest } from 'next/server'
import { invokeBackendController } from '@/lib/api/server-adapter'

// POST /api/tenants/register — complete school-admin setup (public)
export async function POST(req: NextRequest) {
  const TenantController = (await import('@backend/modules/tenants/tenant.controller.js')).default
  return invokeBackendController(TenantController, 'registerAdmin', req)
}
