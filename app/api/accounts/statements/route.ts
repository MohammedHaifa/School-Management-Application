import { NextRequest, NextResponse } from "next/server"
import { statementWorkbook } from "@/lib/accounts/statement-export.js"
import AccountsService from "@/lib/backend/modules/accounts/accounts.service.js"
import { buildStatementPdf } from "@/lib/backend/modules/print/pdf-finance.js"
import { loadPrintContext } from "@/lib/backend/modules/print/pdf-document.js"
import { pdfResponse, printError, tenantUser } from "@/lib/backend/modules/print/pdf-http.js"
import { Guard } from "@/lib/backend/rbac/guards.js"

const REPORTS = new Set(["receipts", "income", "trial", "balance"])

function fileStem(report: string, from: string, to: string) {
  const safe = (value: string) => String(value || "open").replace(/[^\d-]/g, "") || "open"
  return `${report}-${safe(from)}-to-${safe(to)}`
}

export async function GET(req: NextRequest) {
  try {
    await Guard.action(req, "accounts:read")
    const { tenantId } = await tenantUser(req)
    const from = req.nextUrl.searchParams.get("from") || ""
    const to = req.nextUrl.searchParams.get("to") || ""
    const format = req.nextUrl.searchParams.get("format") || "json"
    const report = req.nextUrl.searchParams.get("report") || "receipts"
    if (format !== "json" && format !== "pdf" && format !== "xlsx") {
      return NextResponse.json({ status: "fail", data: null, message: "Choose PDF or Excel." }, { status: 400 })
    }
    if (!REPORTS.has(report)) {
      return NextResponse.json({ status: "fail", data: null, message: "Choose a statement." }, { status: 400 })
    }

    const statements = await AccountsService.getStatements(tenantId, { from, to })
    if (format === "json") {
      return NextResponse.json({
        status: "success",
        data: statements,
        message: "Statements retrieved successfully.",
      })
    }

    const stem = fileStem(report, from, to)
    if (format === "xlsx") {
      const bytes = statementWorkbook(statements, report, { from, to })
      return new NextResponse(new Uint8Array(bytes), {
        status: 200,
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${stem}.xlsx"`,
          "Cache-Control": "no-store",
        },
      })
    }

    const ctx = await loadPrintContext(tenantId)
    if (!ctx) return printError(Object.assign(new Error("Institute not found."), { statusCode: 404 }))
    const bytes = await buildStatementPdf({
      school: ctx.school,
      letterhead: ctx.letterhead,
      statements,
      report,
      from,
      to,
    })
    return pdfResponse(bytes, `${stem}.pdf`)
  } catch (error) {
    const statusCode = typeof error === "object" && error && "statusCode" in error
      ? Number((error as { statusCode?: number }).statusCode)
      : 0
    if (statusCode) return printError(error)
    console.error("Failed to build account statement:", error)
    return NextResponse.json({ status: "fail", data: null, message: "Could not build the statement." }, { status: 500 })
  }
}
