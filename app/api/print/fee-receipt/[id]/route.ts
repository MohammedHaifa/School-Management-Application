import { NextRequest } from "next/server"
import { Guard } from "@/lib/backend/rbac/guards.js"
import { pdfResponse, printError, tenantUser } from "@/lib/backend/modules/print/pdf-http.js"
import { buildFeeReceiptPdf, loadPrintContext } from "@/lib/backend/modules/print/pdf-document.js"
import FeeService from "@/lib/backend/modules/fees/fee.service.js"

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await Guard.action(req, "fee-payments:read")
    const { tenantId } = await tenantUser(req)
    const { id } = await params
    const [ctx, payment] = await Promise.all([
      loadPrintContext(tenantId),
      FeeService.getPaymentById(id, tenantId),
    ])
    if (!ctx) return printError(Object.assign(new Error("Institute not found."), { statusCode: 404 }))
    if (!payment) return printError(Object.assign(new Error("Payment not found."), { statusCode: 404 }))

    const bytes = await buildFeeReceiptPdf({
      school: ctx.school,
      letterhead: ctx.letterhead,
      payment,
    })
    const name = (payment.receiptNumber || `receipt-${id.slice(0, 8)}`).replace(/[^\w.-]+/g, "-")
    return pdfResponse(bytes, `${name}.pdf`)
  } catch (error) {
    return printError(error)
  }
}
