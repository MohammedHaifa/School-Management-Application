import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"

/**
 * POST /api/communications/jobs/run
 *
 * Jobs: leave_pending | fee_overdue | exam_reminder | library_overdue
 *
 * Auth:
 *  - Header x-jobs-secret = NOTIFICATION_JOBS_SECRET (cron; supports allTenants)
 *  - Or login with communication-automation:manage / admin:super
 *
 * Example cron:
 *   curl -X POST "$BASE/api/communications/jobs/run" \
 *     -H "x-jobs-secret: $NOTIFICATION_JOBS_SECRET" \
 *     -H "Content-Type: application/json" \
 *     -d '{"allTenants":true}'
 */
export async function POST(req: NextRequest) {
  const secret = process.env.NOTIFICATION_JOBS_SECRET
  const headerSecret =
    req.headers.get("x-jobs-secret") || req.headers.get("x-cron-secret")

  const Ctrl = (
    await import(
      "@/lib/backend/modules/communication/notification-jobs.controller.js"
    )
  ).default

  if (secret && headerSecret && headerSecret === secret) {
    return invokeBackendController(Ctrl, "runJobs", req)
  }

  return invokeBackendController(Ctrl, "runJobs", req, undefined, {
    permission: ["communication-automation:manage", "admin:super"],
  })
}
