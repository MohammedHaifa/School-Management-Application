import { NextRequest } from 'next/server'
import { invokeBackendController } from '@/lib/api/server-adapter'
import { Guard } from '@/lib/backend/rbac/guards.js'

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await Guard.action(req, 'library:read');
  const resolvedParams = await params
  const LibraryController = (await import('@backend/modules/library/library.controller.js')).default
  return invokeBackendController(LibraryController, 'getTitleById', req, resolvedParams)
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await Guard.action(req, 'library:manage');
  const resolvedParams = await params
  const LibraryController = (await import('@backend/modules/library/library.controller.js')).default
  return invokeBackendController(LibraryController, 'updateTitle', req, resolvedParams)
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await Guard.action(req, 'library:manage');
  const resolvedParams = await params
  const LibraryController = (await import('@backend/modules/library/library.controller.js')).default
  return invokeBackendController(LibraryController, 'deleteTitle', req, resolvedParams)
}
