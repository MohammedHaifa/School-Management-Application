import { NextRequest } from 'next/server'
import { invokeBackendController } from '@/lib/api/server-adapter'
import { Guard } from '@/lib/backend/rbac/guards.js'

// POST /api/parents/invites — send registration invites to many parents (admin)
export async function POST(req: NextRequest) {
  await Guard.action(req, 'parents:write');
  const ParentsController = (await import('@backend/modules/parents/parents.controller.js')).default
  return invokeBackendController(ParentsController, 'sendInvites', req)
}
