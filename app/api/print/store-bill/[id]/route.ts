import { NextRequest } from "next/server"
import { Guard } from "@/lib/backend/rbac/guards.js"
import { pdfResponse, printError, tenantUser } from "@/lib/backend/modules/print/pdf-http.js"
import { buildStoreBillPdf, loadPrintContext } from "@/lib/backend/modules/print/pdf-document.js"
import StoreService from "@/lib/backend/modules/store/store.service.js"

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await Guard.action(req, "store:read")
    const { tenantId } = await tenantUser(req)
    const { id } = await params
    const [ctx, order] = await Promise.all([
      loadPrintContext(tenantId),
      StoreService.getOrderById(id, tenantId),
    ])
    if (!ctx) return printError(Object.assign(new Error("Institute not found."), { statusCode: 404 }))
    if (!order) return printError(Object.assign(new Error("Store order not found."), { statusCode: 404 }))

    const bytes = await buildStoreBillPdf({
      school: ctx.school,
      letterhead: ctx.letterhead,
      order,
    })
    return pdfResponse(bytes, `store-bill-${id.slice(0, 8)}.pdf`)
  } catch (error) {
    return printError(error)
  }
}
