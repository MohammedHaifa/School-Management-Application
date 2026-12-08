import assert from "node:assert/strict"
import test from "node:test"
import * as XLSX from "xlsx"
import {
  parseClock,
  rowsFromMatrix,
  templateAsRows,
  TIMETABLE_IMPORT_COLUMNS,
  TIMETABLE_IMPORT_TEMPLATE,
} from "./import-format.js"

test("template header matches the published columns", () => {
  const parsed = templateAsRows()
  assert.equal(parsed.fileError, null)
  assert.equal(parsed.rows.length, 8)
  assert.equal(parsed.rows[0].teacher, "Priya Sharma")
  assert.equal(parsed.rows[0].class_teacher, "yes")
  assert.deepEqual(Object.keys(parsed.rows[0]).filter((key) => key !== "row").sort(), [...TIMETABLE_IMPORT_COLUMNS].sort())
})

test("clock values accept school spreadsheet times", () => {
  assert.equal(parseClock("08:30"), 8 * 60 + 30)
  assert.equal(parseClock("8:30 AM"), 8 * 60 + 30)
  assert.equal(parseClock("8:30 PM"), 20 * 60 + 30)
  assert.equal(parseClock("12:00 AM"), 0)
  assert.equal(parseClock("12:30 PM"), 12 * 60 + 30)
  assert.equal(parseClock("08:30:00"), 8 * 60 + 30)
  assert.equal(parseClock(8.5 / 24), 8 * 60 + 30)
  assert.equal(parseClock(""), null)
  assert.equal(parseClock("noon"), null)
  assert.equal(parseClock("13:00 PM"), null)
})

test("an Excel file of the template reads the same rows", () => {
  const workbook = XLSX.read(Buffer.from(TIMETABLE_IMPORT_TEMPLATE), { type: "buffer" })
  const matrix = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], {
    header: 1,
    defval: "",
    raw: true,
  })
  const parsed = rowsFromMatrix(matrix)
  assert.equal(parsed.fileError, null)
  assert.equal(parsed.rows.length, 8)
  assert.equal(parsed.rows[2].subject, "Break")
})

test("a title row above the header is ignored", () => {
  const parsed = rowsFromMatrix([
    ["Greenwood High — Monday timetable"],
    ["Grade", "Sec", "Day", "Period", "Start Time", "End Time", "Subject", "Faculty", "Room"],
    ["7", "A", "Mon", "P1", "8:30", "9:15", "Maths", "Priya Sharma", ""],
  ])
  assert.equal(parsed.fileError, null)
  assert.equal(parsed.rows.length, 1)
  assert.equal(parsed.rows[0].row, 3)
  assert.equal(parsed.rows[0].grade, "7")
  assert.equal(parsed.rows[0].section, "A")
  assert.equal(parsed.rows[0].day, "Mon")
  assert.equal(parsed.rows[0].teacher, "Priya Sharma")
})
