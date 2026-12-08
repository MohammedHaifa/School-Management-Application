import { NextRequest } from "next/server"
import { Guard } from "@/lib/backend/rbac/guards.js"
import { pdfResponse, printError, tenantUser } from "@/lib/backend/modules/print/pdf-http.js"
import { buildFeeReceiptPdf, loadPrintContext } from "@/lib/backend/modules/print/pdf-document.js"

export async function GET(req: NextRequest) {
  try {
    await Guard.action(req, "settings:read")
    const { tenantId } = await tenantUser(req)
    const ctx = await loadPrintContext(tenantId)
    if (!ctx) return printError(Object.assign(new Error("Institute not found."), { statusCode: 404 }))

    const bytes = await buildFeeReceiptPdf({
      school: ctx.school,
      letterhead: ctx.letterhead,
      payment: {
        id: "sample",
        receiptNumber: "RCP-SAMPLE",
        paymentDate: new Date(),
        amountPaid: 20000,
        paymentMethod: "cash",
        status: "paid",
        transactionId: null,
        remarks: "Sample document for letterhead preview.",
        term: { name: "Term 1" },
        studentFee: {
          enrollment: {
            student: { firstName: "Aarav", lastName: "Sharma" },
          },
        },
      },
    })
    return pdfResponse(bytes, "letterhead-sample.pdf")
  } catch (error) {
    return printError(error)
  }
}
