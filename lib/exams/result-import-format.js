/** CSV contract for subject marks from an exam the school already held. */

export const RESULT_IMPORT_COLUMNS = [
  "admission_number",
  "grade",
  "section",
  "roll_number",
  "subject",
  "marks",
  "max_marks",
  "pass_marks",
  "absent",
  "overwrite",
]

const TEMPLATE_LINES = [
  RESULT_IMPORT_COLUMNS.join(","),
  ",L.K.G,A,1,English,18,20,8,,",
  ",L.K.G,A,1,Maths,0,20,8,,",
  ",L.K.G,A,2,Telugu,,20,8,yes,",
  ",7,A,12,Social,64,100,40,,yes",
]

export const RESULT_IMPORT_TEMPLATE = `${TEMPLATE_LINES.join("\n")}\n`

export const RESULT_IMPORT_HEADER_ERROR =
  "Could not find the header row. Download the template. Include subject and marks or absent, and admission_number or grade, section, and roll_number."

export const RESULT_IMPORT_ROW_CAP = 50000

const HEADER_MAP = {
  admission_number: "admission_number",
  admission_no: "admission_number",
  admissionno: "admission_number",
  admission: "admission_number",
  adm_no: "admission_number",
  admissionnumber: "admission_number",
  grade: "grade",
  class: "grade",
  grade_name: "grade",
  class_name: "grade",
  section: "section",
  sec: "section",
  section_name: "section",
  division: "section",
  roll_number: "roll_number",
  roll_no: "roll_number",
  rollno: "roll_number",
  roll: "roll_number",
  subject: "subject",
  subject_name: "subject",
  paper: "subject",
  marks: "marks",
  marks_obtained: "marks",
  score: "marks",
  obtained: "marks",
  marks_scored: "marks",
  max_marks: "max_marks",
  max: "max_marks",
  maximum: "max_marks",
  out_of: "max_marks",
  total_marks: "max_marks",
  full_marks: "max_marks",
  pass_marks: "pass_marks",
  pass: "pass_marks",
  passing_marks: "pass_marks",
  pass_mark: "pass_marks",
  minimum_marks: "pass_marks",
  absent: "absent",
  is_absent: "absent",
  ab: "absent",
  overwrite: "overwrite",
  replace: "overwrite",
}

const ABSENT_YES = new Set(["yes", "y", "true", "1", "absent", "ab"])
const ABSENT_NO = new Set(["", "no", "n", "false", "0"])
const OVERWRITE_YES = new Set(["yes", "y", "true", "1"])
const OVERWRITE_NO = new Set(["", "no", "n", "false", "0"])

function text(value) {
  if (value == null) return ""
  if (value instanceof Date) return ""
  return String(value).trim().replace(/\s+/g, " ")
}

function canonicalHeader(cell) {
  const key = String(cell ?? "")
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[\s/.-]+/g, "_")
    .replace(/[^a-z0-9_]/g, "")
  return HEADER_MAP[key] || ""
}

function nearlyTwoDecimals(value) {
  const rounded = Math.round(value * 100) / 100
  return Math.abs(value - rounded) <= 1e-6 ? rounded : null
}

export function parseMarks(value) {
  if (value == null) return { empty: true }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return { error: "Marks must be a number." }
    const marks = nearlyTwoDecimals(value)
    if (marks == null) return { error: "Marks can have at most 2 decimal places." }
    return { marks }
  }
  const raw = text(value)
  if (!raw) return { empty: true }
  if (raw.startsWith("=")) return { error: "Marks must be a number." }
  if (!/^-?\d+(\.\d+)?$/.test(raw)) return { error: "Marks must be a number." }
  const marks = nearlyTwoDecimals(Number(raw))
  if (marks == null) return { error: "Marks can have at most 2 decimal places." }
  return { marks }
}

export function parseWhole(value, label) {
  if (value == null) return { empty: true }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return { error: `${label} must be a whole number.` }
    const whole = nearlyTwoDecimals(value)
    if (whole == null || Math.abs(whole - Math.trunc(whole)) > 1e-6) {
      return { error: `${label} must be a whole number.` }
    }
    return { value: Math.trunc(whole) }
  }
  const raw = text(value)
  if (!raw) return { empty: true }
  if (!/^-?\d+(\.0+)?$/.test(raw)) return { error: `${label} must be a whole number.` }
  return { value: Math.trunc(Number(raw)) }
}

function parseYesNo(value, yesWords, noWords, error) {
  if (value === true) return { yes: true }
  if (value === false) return { yes: false }
  if (typeof value === "number" && Number.isFinite(value)) {
    if (value === 1) return { yes: true }
    if (value === 0) return { yes: false }
    return { error }
  }
  const raw = text(value).toLowerCase()
  if (noWords.has(raw)) return { yes: false }
  if (yesWords.has(raw)) return { yes: true }
  return { error }
}

export function parseAbsent(value) {
  return parseYesNo(value, ABSENT_YES, ABSENT_NO, "Absent must be yes or blank.")
}

export function parseOverwrite(value) {
  return parseYesNo(value, OVERWRITE_YES, OVERWRITE_NO, "Overwrite must be yes or blank.")
}

function cell(record, key) {
  return record[key]
}

function present(value) {
  if (value == null) return false
  if (typeof value === "number") return true
  if (typeof value === "boolean") return true
  if (value instanceof Date) return true
  return text(value) !== ""
}

export function rowsFromMatrix(matrix) {
  if (!Array.isArray(matrix) || matrix.length === 0) {
    return { fileError: "The file has no rows.", rows: [] }
  }

  let headerIndex = -1
  let headerMap = []
  const scanLimit = Math.min(matrix.length, 30)
  for (let index = 0; index < scanLimit; index += 1) {
    const mapped = (matrix[index] || []).map(canonicalHeader)
    const presentHeaders = new Set(mapped.filter(Boolean))
    const hasSubject = presentHeaders.has("subject")
    const hasScore = presentHeaders.has("marks") || presentHeaders.has("absent")
    const hasAdmission = presentHeaders.has("admission_number")
    const hasClassRoll = presentHeaders.has("roll_number") && presentHeaders.has("grade") && presentHeaders.has("section")
    if (hasSubject && hasScore && (hasAdmission || hasClassRoll)) {
      headerIndex = index
      headerMap = mapped
      break
    }
  }

  if (headerIndex < 0) {
    return { fileError: RESULT_IMPORT_HEADER_ERROR, rows: [] }
  }

  const rows = []
  for (let index = headerIndex + 1; index < matrix.length; index += 1) {
    const line = matrix[index] || []
    const record = { row: index + 1 }
    let any = false
    headerMap.forEach((key, column) => {
      if (!key) return
      const value = line[column]
      if (present(value)) any = true
      if (record[key] == null || record[key] === "") record[key] = value
    })
    if (!any) continue

    const marks = parseMarks(cell(record, "marks"))
    const maxMarks = parseWhole(cell(record, "max_marks"), "Max marks")
    const passMarks = parseWhole(cell(record, "pass_marks"), "Pass marks")
    const absent = parseAbsent(cell(record, "absent"))
    const overwrite = parseOverwrite(cell(record, "overwrite"))
    rows.push({
      row: record.row,
      admissionNumber: text(cell(record, "admission_number")),
      grade: text(cell(record, "grade")),
      section: text(cell(record, "section")),
      rollNumber: cell(record, "roll_number") == null ? "" : cell(record, "roll_number"),
      subject: text(cell(record, "subject")),
      marks: marks.empty ? null : marks.marks ?? null,
      marksError: marks.error || "",
      maxMarks: maxMarks.empty ? null : maxMarks.value ?? null,
      maxError: maxMarks.error || "",
      passMarks: passMarks.empty ? null : passMarks.value ?? null,
      passError: passMarks.error || "",
      absent: absent.yes === true,
      absentError: absent.error || "",
      overwrite: overwrite.yes === true,
      overwriteError: overwrite.error || "",
    })
  }

  if (rows.length === 0) return { fileError: "The file has no result rows.", rows: [] }
  if (rows.length > RESULT_IMPORT_ROW_CAP) {
    return { fileError: `Import is limited to ${RESULT_IMPORT_ROW_CAP.toLocaleString("en-US")} rows.`, rows: [] }
  }
  return { fileError: null, rows }
}

export function templateAsRows() {
  const matrix = RESULT_IMPORT_TEMPLATE.trim()
    .split(/\r?\n/)
    .map((line) => line.split(","))
  return rowsFromMatrix(matrix)
}
