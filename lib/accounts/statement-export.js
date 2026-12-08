import * as XLSX from "xlsx"
import { statementDocument } from "./statements.js"

const SHEET_NAMES = {
  receipts: "Receipts and Payments",
  income: "Income and Expenditure",
  trial: "Trial Balance",
  balance: "Balance Sheet",
}

export function statementRows(statements, report, range = {}) {
  const doc = statementDocument(statements, report)
  const rows = []
  if (range.from || range.to) rows.push(["From", range.from || "", "To", range.to || ""])
  rows.push([doc.title])
  for (const section of doc.sections) {
    if (section.heading) {
      rows.push([])
      rows.push([section.heading])
    }
    rows.push(section.columns.map((column) => column.label))
    for (const row of section.rows) {
      rows.push(section.columns.map((column) => row[column.key] ?? ""))
    }
  }
  return rows
}

export function statementWorkbook(statements, report, range = {}) {
  const sheet = XLSX.utils.aoa_to_sheet(statementRows(statements, report, range))
  const book = XLSX.utils.book_new()
  const name = (SHEET_NAMES[report] || "Statement").slice(0, 31)
  XLSX.utils.book_append_sheet(book, sheet, name)
  return XLSX.write(book, { type: "buffer", bookType: "xlsx" })
}
