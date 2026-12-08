import { NextRequest } from "next/server";
import { invokeBackendController } from "@/lib/api/server-adapter";
import LeaveController from "@/lib/backend/modules/leave/leave.controller";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  // leave:approve OR leave:manage (admin) — Guard inside adapter so 403 is not a 500
  return invokeBackendController(LeaveController, "approveRequest", req, params, {
    permission: ["leave:approve", "leave:manage"],
  });
}
