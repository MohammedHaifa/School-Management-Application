/** CSV contract for fees already collected. One row is one payment, or a concession. */

export const OPENING_PAYMENT_COLUMNS = [
  "admission_number",
  "grade",
  "section",
  "roll_number",
  "term",
  "amount_paid",
  "paid_on",
  "mode",
  "receipt_no",
  "concession",
  "concession_reason",
]

const TEMPLATE_LINES = [
  OPENING_PAYMENT_COLUMNS.join(","),
  "VPS-24018,,,,Term 1,10000,2025-06-10,cash,R-101,,",
  ",Grade 4,A,12,Term 1,10000,2025-06-10,upi,,2000,Sibling",
  ",Grade 4,A,14,,15000,2025-08-01,cash,,,",
]

export const OPENING_PAYMENT_TEMPLATE = `${TEMPLATE_LINES.join("\n")}\n`

export const OPENING_PAYMENT_HEADER_ERROR =
  "Could not find the header row. Download the template. Include amount_paid, and admission_number or grade, section, and roll_number."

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
  term: "term",
  term_name: "term",
  fee_term: "term",
  amount_paid: "amount_paid",
  amount: "amount_paid",
  paid: "amount_paid",
  paid_amount: "amount_paid",
  amount_received: "amount_paid",
  paid_on: "paid_on",
  date: "paid_on",
  payment_date: "paid_on",
  paid_date: "paid_on",
  mode: "mode",
  payment_mode: "mode",
  payment_method: "mode",
  method: "mode",
  receipt_no: "receipt_no",
  receipt: "receipt_no",
  receipt_number: "receipt_no",
  transaction_id: "receipt_no",
  transaction: "receipt_no",
  concession: "concession",
  discount: "concession",
  concession_amount: "concession",
  concession_reason: "concession_reason",
  reason: "concession_reason",
  discount_reason: "concession_reason",
}

const MODES = {
  cash: "cash",
  card: "card",
  "bank transfer": "bank_transfer",
  bank_transfer: "bank_transfer",
  "bank-transfer": "bank_transfer",
  neft: "bank_transfer",
  rtgs: "bank_transfer",
  imps: "bank_transfer",
  upi: "upi",
  gpay: "upi",
  phonepe: "upi",
  cheque: "cheque",
  check: "cheque",
  online: "online",
  other: "other",
}

const EMPTY_MARKS = new Set(["", "-", "nil", "na", "n/a", "none"])

export function text(value) {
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

function cleanMoneyText(value) {
  return text(value)
    .replace(/₹/g, "")
    .replace(/,/g, "")
    .replace(/^rs\.?\s*/i, "")
    .trim()
}

export function parseAmount(value) {
  if (value == null) return { empty: true }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return { error: "Amount must be a number." }
    if (value === 0) return { empty: true }
    if (value < 0) return { error: "Amount must be greater than 0." }
    return { amount: Math.round(value * 100) / 100 }
  }
  const raw = text(value)
  if (EMPTY_MARKS.has(raw.toLowerCase())) return { empty: true }
  if (/%/.test(raw)) return { error: "Enter the amount in rupees." }
  const cleaned = cleanMoneyText(raw)
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return { error: "Amount must be a number." }
  const amount = Math.round(Number(cleaned) * 100) / 100
  if (amount === 0) return { empty: true }
  return { amount }
}

function ymd(year, month, day) {
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)))
  if (
    date.getUTCFullYear() !== Number(year) ||
    date.getUTCMonth() !== Number(month) - 1 ||
    date.getUTCDate() !== Number(day)
  ) {
    return null
  }
  const monthText = String(date.getUTCMonth() + 1).padStart(2, "0")
  const dayText = String(date.getUTCDate()).padStart(2, "0")
  return `${date.getUTCFullYear()}-${monthText}-${dayText}`
}

export function parsePaidOn(value) {
  if (value == null || text(value) === "") return { empty: true }
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return { error: "Paid on date is not valid." }
    return {
      date: ymd(value.getFullYear(), value.getMonth() + 1, value.getDate()),
    }
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    if (value < 20000 || value > 80000) return { error: "Paid on date is not valid." }
    const date = new Date(Date.UTC(1899, 11, 30) + Math.round(value) * 86400000)
    return { date: ymd(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()) }
  }
  const raw = text(value)
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (iso) {
    const date = ymd(iso[1], iso[2], iso[3])
    return date ? { date } : { error: `Paid on "${raw}" is not a date. Use YYYY-MM-DD.` }
  }
  const dmy = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/)
  if (dmy) {
    const date = ymd(dmy[3], dmy[2], dmy[1])
    return date ? { date } : { error: `Paid on "${raw}" is not a date. Use YYYY-MM-DD.` }
  }
  return { error: `Paid on "${raw}" is not a date. Use YYYY-MM-DD.` }
}

export function parseMode(value) {
  const raw = text(value)
  if (!raw) return { mode: "other" }
  const mode = MODES[raw.toLowerCase()]
  if (!mode) {
    return {
      error: `Payment mode "${raw}" is not recognised. Use cash, upi, bank transfer, card, cheque, online, or other.`,
    }
  }
  return { mode }
}

function cell(record, key) {
  return record[key]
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
    const present = new Set(mapped.filter(Boolean))
    const hasAmount = present.has("amount_paid")
    const hasAdmission = present.has("admission_number")
    const hasClassRoll = present.has("roll_number") && present.has("grade") && present.has("section")
    if (hasAmount && (hasAdmission || hasClassRoll)) {
      headerIndex = index
      headerMap = mapped
      break
    }
  }

  if (headerIndex < 0) {
    return { fileError: OPENING_PAYMENT_HEADER_ERROR, rows: [] }
  }

  const rows = []
  for (let index = headerIndex + 1; index < matrix.length; index += 1) {
    const line = matrix[index] || []
    const record = { row: index + 1 }
    let any = false
    headerMap.forEach((key, column) => {
      if (!key) return
      const value = line[column]
      if (value != null && text(value) !== "" && !(value instanceof Date)) any = true
      if (typeof value === "number") any = true
      if (value instanceof Date) any = true
      if (record[key] == null || record[key] === "") record[key] = value
    })
    if (!any) continue

    const amount = parseAmount(cell(record, "amount_paid"))
    const concession = parseAmount(cell(record, "concession"))
    const paidOn = parsePaidOn(cell(record, "paid_on"))
    const mode = parseMode(cell(record, "mode"))
    const parsed = {
      row: record.row,
      admissionNumber: text(cell(record, "admission_number")),
      grade: text(cell(record, "grade")),
      section: text(cell(record, "section")),
      rollNumber: cell(record, "roll_number") == null ? "" : cell(record, "roll_number"),
      term: text(cell(record, "term")),
      receipt: text(cell(record, "receipt_no")),
      reason: text(cell(record, "concession_reason")),
      amount: amount.amount ?? null,
      amountError: amount.error || "",
      concession: concession.empty ? null : concession.amount ?? null,
      concessionError: concession.error || "",
      paidOn: paidOn.date || "",
      paidOnError: paidOn.error || "",
      mode: mode.mode || "",
      modeError: mode.error || "",
    }
    const touched =
      parsed.amount != null ||
      parsed.concession != null ||
      parsed.amountError ||
      parsed.concessionError ||
      parsed.paidOnError ||
      parsed.modeError
    if (touched) rows.push(parsed)
  }

  if (rows.length === 0) return { fileError: "The file has no payment rows.", rows: [] }
  if (rows.length > 5000) return { fileError: "Import is limited to 5,000 rows.", rows: [] }
  return { fileError: null, rows }
}

export function templateAsRows() {
  const matrix = OPENING_PAYMENT_TEMPLATE.trim()
    .split(/\r?\n/)
    .map((line) => line.split(","))
  return rowsFromMatrix(matrix)
}
