import { NextRequest } from 'next/server'
import { invokeBackendController } from '@/lib/api/server-adapter'
import { Guard } from '@/lib/backend/rbac/guards.js'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await Guard.action(req, 'library:circulate');
  const resolvedParams = await params
  const LibraryController = (await import('@backend/modules/library/library.controller.js')).default
  return invokeBackendController(LibraryController, 'returnCopy', req, resolvedParams)
}
