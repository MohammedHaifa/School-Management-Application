import { NextRequest } from 'next/server'
import { invokeBackendController } from '@/lib/api/server-adapter'
import { Guard } from '@/lib/backend/rbac/guards.js'

// Thin adapter for POST /api/teacher-availability/bulk

export async function POST(req: NextRequest) {
  await Guard.action(req, 'teacher-availability:write');
  const Controller = (await import('@/lib/backend/modules/teacher-availability/teacherAvailability.controller.js')).default
  return invokeBackendController(Controller, 'applyToMany', req)
}
