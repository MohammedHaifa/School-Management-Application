import { statementDocument } from "../../../accounts/statements.js"
import {
  MARGIN,
  MUTED,
  addPage,
  createPdfContext,
  drawKv,
  drawTable,
  drawTitle,
  finish,
  money,
} from "./pdf-document.js"

function showDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""))
  if (!match) return value || "—"
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
}

function tableColumns(section) {
  const count = section.columns.length
  const nameWidth = count === 2 ? 0.62 : count === 3 ? 0.46 : 0.4
  const rest = (1 - nameWidth) / Math.max(count - 1, 1)
  return section.columns.map((column, index) => ({
    key: column.key,
    label: column.label,
    width: index === 0 ? nameWidth : rest,
    align: column.align,
  }))
}

function tableRows(section) {
  return section.rows.map((row) => {
    const out = {}
    for (const column of section.columns) {
      const value = row[column.key]
      out[column.key] = column.align === "right" && typeof value === "number" ? money(value) : String(value ?? "")
    }
    return out
  })
}

export async function buildStatementPdf({ school, letterhead, statements, report, from, to }) {
  const doc = statementDocument(statements, report)
  const ctx = await createPdfContext(school, letterhead)
  const pageCtx = addPage(ctx)
  let y = drawTitle(pageCtx.page, ctx, pageCtx.y, doc.title)
  y = drawKv(pageCtx.page, ctx, y, [
    { label: "From", value: showDate(from) },
    { label: "To", value: showDate(to) },
  ])

  for (const section of doc.sections) {
    y -= 8
    if (y < MARGIN + 90) {
      const next = addPage(ctx)
      pageCtx.page = next.page
      y = next.y
    }
    if (section.heading) {
      pageCtx.page.drawText(section.heading.toUpperCase(), {
        x: MARGIN,
        y,
        size: 8,
        font: ctx.bold,
        color: MUTED,
      })
      y -= 16
    }
    y = drawTable(pageCtx, ctx, y, tableColumns(section), tableRows(section))
  }

  finish(ctx)
  return ctx.pdf.save()
}
