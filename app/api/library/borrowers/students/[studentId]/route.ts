import { NextRequest } from 'next/server'
import { invokeBackendController } from '@/lib/api/server-adapter'
import { Guard } from '@/lib/backend/rbac/guards.js'

export async function GET(req: NextRequest, { params }: { params: Promise<{ studentId: string }> }) {
  await Guard.action(req, 'library:read');
  const resolvedParams = await params
  const LibraryController = (await import('@backend/modules/library/library.controller.js')).default
  return invokeBackendController(LibraryController, 'getStudentBorrower', req, resolvedParams)
}
