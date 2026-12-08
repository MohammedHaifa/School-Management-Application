import { NextRequest } from 'next/server'
import { invokeBackendController } from '@/lib/api/server-adapter'

/**
 * GET /api/weather
 * Decorative campus forecast for tenant landing heroes.
 */
export async function GET(req: NextRequest) {
  const Controller = (
    await import('@/lib/backend/modules/weather/weather.controller.js')
  ).default
  return invokeBackendController(Controller, 'getCampusWeather', req, {}, {
    permission: ['dashboard:view', 'reports:view', 'admin:super'],
  })
}
