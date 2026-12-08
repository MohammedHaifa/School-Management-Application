import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import {
  RESULT_IMPORT_COLUMNS,
  RESULT_IMPORT_HEADER_ERROR,
  parseAbsent,
  parseMarks,
  parseOverwrite,
  parseWhole,
  rowsFromMatrix,
  templateAsRows,
} from "./result-import-format.js"

const HEADER = [...RESULT_IMPORT_COLUMNS]

test("template header and sample rows", () => {
  const parsed = templateAsRows()
  assert.equal(parsed.fileError, null)
  assert.equal(parsed.rows.length, 4)
  assert.equal(parsed.rows[0].grade, "L.K.G")
  assert.equal(parsed.rows[0].marks, 18)
  assert.equal(parsed.rows[1].marks, 0)
  assert.equal(parsed.rows[1].subject, "Maths")
  assert.equal(parsed.rows[2].marks, null)
  assert.equal(parsed.rows[2].absent, true)
  assert.equal(parsed.rows[2].overwrite, false)
  assert.equal(parsed.rows[3].overwrite, true)
  assert.equal(parsed.rows[3].subject, "Social")
})

test("header scan accepts row 30 and rejects a later header", () => {
  const late = Array.from({ length: 29 }, () => ["note"])
  late.push(HEADER)
  late.push(["", "L.K.G", "A", "1", "English", 18, 20, 8, "", ""])
  assert.equal(rowsFromMatrix(late).rows.length, 1)

  const tooLate = Array.from({ length: 30 }, () => ["note"])
  tooLate.push(HEADER)
  tooLate.push(["", "L.K.G", "A", "1", "English", 18, 20, 8, "", ""])
  assert.equal(rowsFromMatrix(tooLate).fileError, RESULT_IMPORT_HEADER_ERROR)
})

test("missing header and empty file", () => {
  assert.equal(rowsFromMatrix([]).fileError, "The file has no rows.")
  assert.match(rowsFromMatrix([["name", "score"]]).fileError, /Could not find the header row/)
  assert.equal(rowsFromMatrix([HEADER, ["", "", "", "", "", "", "", "", "", ""]]).fileError, "The file has no result rows.")
})

test("row cap is 50,000", () => {
  const matrix = [HEADER]
  for (let index = 0; index < 50001; index += 1) {
    matrix.push(["", "L.K.G", "A", String(index + 1), "English", 1, 20, 8, "", ""])
  }
  assert.equal(rowsFromMatrix(matrix).fileError, "Import is limited to 50,000 rows.")
})

test("blank rows are dropped and numeric zero is kept", () => {
  const parsed = rowsFromMatrix([
    HEADER,
    ["", "", "", "", "", "", "", "", "", ""],
    ["", "L.K.G", "A", "1", "Maths", 0, 20, 8, "", ""],
  ])
  assert.equal(parsed.rows.length, 1)
  assert.equal(parsed.rows[0].marks, 0)
  assert.equal(parsed.rows[0].row, 3)
})

test("aliases and overwrite tokens", () => {
  const parsed = rowsFromMatrix([
    ["Admission No", "Class", "Sec", "Roll No", "Paper", "Score", "Max", "Pass", "AB", "Replace"],
    ["adm1", "LKG", "A", "1", "English", "18", "20", "8", "ab", "yes"],
    ["adm2", "LKG", "A", "2", "English", "1", "20", "8", "A", "maybe"],
  ])
  assert.equal(parsed.fileError, null)
  assert.equal(parsed.rows[0].admissionNumber, "adm1")
  assert.equal(parsed.rows[0].absent, true)
  assert.equal(parsed.rows[0].overwrite, true)
  assert.equal(parsed.rows[1].absentError, "Absent must be yes or blank.")
  assert.equal(parsed.rows[1].overwriteError, "Overwrite must be yes or blank.")
})

test("marks parsing keeps zero and rejects formulas and long decimals", () => {
  assert.deepEqual(parseMarks(0), { marks: 0 })
  assert.deepEqual(parseMarks("18.50"), { marks: 18.5 })
  assert.deepEqual(parseMarks(""), { empty: true })
  assert.equal(parseMarks("=18").error, "Marks must be a number.")
  assert.equal(parseMarks(18.555).error, "Marks can have at most 2 decimal places.")
  assert.equal(parseWhole(100.0, "Max marks").value, 100)
  assert.equal(parseWhole(100.5, "Max marks").error, "Max marks must be a whole number.")
  assert.equal(parseWhole(0, "Pass marks").value, 0)
  assert.equal(parseAbsent(true).yes, true)
  assert.equal(parseAbsent("no").yes, false)
  assert.equal(parseOverwrite(1).yes, true)
  assert.equal(parseOverwrite(0).yes, false)
  assert.equal(parseOverwrite("").yes, false)
})

test("format module stays free of prisma, xlsx, and react", () => {
  const source = readFileSync(new URL("./result-import-format.js", import.meta.url), "utf8")
  assert.doesNotMatch(source, /prisma|xlsx|react/i)
})
