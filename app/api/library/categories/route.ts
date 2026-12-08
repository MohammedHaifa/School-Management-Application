import { NextRequest } from 'next/server'
import { invokeBackendController } from '@/lib/api/server-adapter'
import { Guard } from '@/lib/backend/rbac/guards.js'

export async function GET(req: NextRequest) {
  await Guard.action(req, 'library:read');
  const LibraryController = (await import('@backend/modules/library/library.controller.js')).default
  return invokeBackendController(LibraryController, 'getCategories', req)
}

export async function POST(req: NextRequest) {
  await Guard.action(req, 'library:manage');
  const LibraryController = (await import('@backend/modules/library/library.controller.js')).default
  return invokeBackendController(LibraryController, 'createCategory', req)
}
