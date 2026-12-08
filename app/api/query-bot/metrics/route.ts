/**
 * GET /api/query-bot/metrics
 * In-process ZAI outcome counters (no PII). Requires query-bot:ask.
 */

import { NextRequest, NextResponse } from 'next/server';
import { Guard } from '@/lib/backend/rbac/guards.js';
import { corporateRevokedResponse } from '@/lib/api/server-adapter';

export async function GET(req: NextRequest) {
  const blocked = corporateRevokedResponse(await Guard.action(req, 'query-bot:ask'))
  if (blocked) return blocked
  try {
    const { getMetricsSnapshot } = await import(
      '@/lib/backend/modules/query-bot/metrics.js'
    );
    const { getPipelineVersion } = await import(
      '@/lib/backend/modules/query-bot/feature-flags.js'
    );
    return NextResponse.json({
      pipeline: 'mcp',
      pipelineVersion: getPipelineVersion(),
      metrics: getMetricsSnapshot(),
    });
  } catch (error: unknown) {
    console.error('[ZAI] metrics error:', error);
    return NextResponse.json({ error: 'Failed to load metrics.' }, { status: 500 });
  }
}
