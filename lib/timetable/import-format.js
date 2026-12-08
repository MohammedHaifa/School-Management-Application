/** CSV contract for the timetable import. One row is one period in one section. */

export const TIMETABLE_IMPORT_COLUMNS = [
  "grade",
  "section",
  "day",
  "period",
  "start_time",
  "end_time",
  "subject",
  "teacher",
  "room",
  "class_teacher",
  "course",
]

const TEMPLATE_LINES = [
  TIMETABLE_IMPORT_COLUMNS.join(","),
  "7,A,Monday,P1,08:30,09:15,Mathematics,Priya Sharma,,yes,",
  "7,A,Monday,P2,09:15,10:00,English,Ravi Kumar,Room 12,,",
  "7,A,Monday,Break,10:00,10:15,Break,,,,",
  "7,A,Monday,P3,10:15,11:00,Science,Anita Rao,,",
  "7,B,Monday,P1,08:30,09:15,English,Ravi Kumar,,,",
  "7,B,Monday,P2,09:15,10:00,Mathematics,Priya Sharma,,",
  "7,B,Monday,Break,10:00,10:15,Break,,,,",
  "7,B,Monday,P3,10:15,11:00,English,Ravi Kumar,,",
]

export const TIMETABLE_IMPORT_TEMPLATE = `${TEMPLATE_LINES.join("\n")}\n`

export const TIMETABLE_IMPORT_HEADER_ERROR =
  "Could not find the header row. Download the template. The columns are grade, section, day, period, start_time, end_time, subject, teacher, room, class_teacher, and course."

const HEADER_MAP = {
  grade: "grade",
  class: "grade",
  grade_name: "grade",
  class_name: "grade",
  section: "section",
  sec: "section",
  section_name: "section",
  division: "section",
  day: "day",
  day_of_week: "day",
  weekday: "day",
  period: "period",
  period_name: "period",
  period_no: "period",
  period_number: "period",
  start_time: "start_time",
  start: "start_time",
  from: "start_time",
  period_start: "start_time",
  end_time: "end_time",
  end: "end_time",
  to: "end_time",
  period_end: "end_time",
  subject: "subject",
  subject_name: "subject",
  teacher: "teacher",
  teacher_name: "teacher",
  faculty: "teacher",
  faculty_name: "teacher",
  employee_code: "teacher",
  room: "room",
  room_no: "room",
  room_number: "room",
  classroom: "room",
  class_teacher: "class_teacher",
  is_class_teacher: "class_teacher",
  ct: "class_teacher",
  course: "course",
  course_name: "course",
}

const DAYS = {
  monday: "Monday",
  mon: "Monday",
  tuesday: "Tuesday",
  tue: "Tuesday",
  tues: "Tuesday",
  wednesday: "Wednesday",
  wed: "Wednesday",
  thursday: "Thursday",
  thu: "Thursday",
  thur: "Thursday",
  thurs: "Thursday",
  friday: "Friday",
  fri: "Friday",
  saturday: "Saturday",
  sat: "Saturday",
}

const ROMAN_TO_ARABIC = {
  i: "1",
  ii: "2",
  iii: "3",
  iv: "4",
  v: "5",
  vi: "6",
  vii: "7",
  viii: "8",
  ix: "9",
  x: "10",
  xi: "11",
  xii: "12",
}

const ARABIC_TO_ROMAN = Object.fromEntries(
  Object.entries(ROMAN_TO_ARABIC).map(([roman, arabic]) => [arabic, roman]),
)

const SUBJECT_ALIASES = {
  math: "mathematics",
  maths: "mathematics",
  mathematics: "mathematics",
  eng: "english",
  english: "english",
  sci: "science",
  science: "science",
  sst: "social science",
  social: "social science",
  "social studies": "social science",
  "social science": "social science",
  pe: "physical education",
  pt: "physical education",
  pet: "physical education",
  games: "physical education",
  "physical education": "physical education",
  cs: "computer science",
  computer: "computer science",
  computers: "computer science",
  "computer science": "computer science",
  gk: "general knowledge",
  "general knowledge": "general knowledge",
  bio: "biology",
  biology: "biology",
  phy: "physics",
  physics: "physics",
  chem: "chemistry",
  chemistry: "chemistry",
  hindi: "hindi",
  telugu: "telugu",
  sanskrit: "sanskrit",
  evs: "evs",
  "environmental science": "evs",
}

const BREAK_LABEL = /^(break|recess|interval|short break|assembly)$/i
const LUNCH_LABEL = /^(lunch|lunch break)$/i
const REQUIRED_HEADERS = ["grade", "day", "period", "start_time", "end_time", "subject", "teacher"]

export function text(value) {
  if (value == null) return ""
  if (value instanceof Date) return ""
  return String(value).trim().replace(/\s+/g, " ")
}

export function canonicalHeader(cell) {
  const key = text(cell)
    .replace(/^\uFEFF/, "")
    .toLowerCase()
    .replace(/[\s/-]+/g, "_")
    .replace(/[^a-z0-9_]/g, "")
  return HEADER_MAP[key] || null
}

export function parseClock(value) {
  if (value == null || value === "") return null
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.getHours() * 60 + value.getMinutes()
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    if (value < 0) return null
    const fraction = value % 1
    if (value >= 1 && fraction === 0) return null
    const minutes = Math.round((value < 1 ? value : fraction) * 24 * 60)
    if (minutes < 0 || minutes >= 24 * 60) return null
    return minutes
  }
  const match = text(value).toLowerCase().match(/^(\d{1,2})[:.](\d{2})(?:[:.]\d{2})?\s*(am|pm)?$/)
  if (!match) return null
  let hours = Number(match[1])
  const minutes = Number(match[2])
  const suffix = match[3]
  if (minutes > 59 || hours > 23) return null
  if (suffix && hours > 12) return null
  if (suffix === "pm" && hours < 12) hours += 12
  if (suffix === "am" && hours === 12) hours = 0
  return hours * 60 + minutes
}

export function formatClock(minutes) {
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`
}

export function parseDay(value) {
  const key = text(value).toLowerCase()
  if (!key) return { error: "Day is required." }
  if (key === "sunday" || key === "sun") {
    return { error: "Sunday is not on the school timetable. Add that period by hand if the school teaches on Sunday." }
  }
  const day = DAYS[key]
  if (!day) return { error: `Day "${text(value)}" is not a school day. Use Monday through Saturday.` }
  return { day }
}

export function parseYes(value) {
  const key = text(value).toLowerCase()
  return key === "yes" || key === "y" || key === "true" || key === "1" || key === "ct" || key === "class teacher"
}

export function gradeMatchKeys(name) {
  const compact = text(name).toLowerCase().replace(/^(grade|class|std|standard)\s+/, "")
  const ordinal = compact.replace(/(\d+)\s*(st|nd|rd|th)\b/, "$1")
  const alnum = ordinal.replace(/[^a-z0-9]/g, "")
  const keys = new Set()
  if (alnum) keys.add(alnum)
  if (/^\d+$/.test(alnum)) {
    const number = String(Number(alnum))
    keys.add(number)
    if (ARABIC_TO_ROMAN[number]) keys.add(ARABIC_TO_ROMAN[number])
  } else if (ROMAN_TO_ARABIC[alnum]) {
    keys.add(ROMAN_TO_ARABIC[alnum])
  }
  return keys
}

export function sectionMatchKeys(name) {
  const raw = text(name).toLowerCase()
  const stripped = raw.replace(/^(section|sec)\.?\s*/, "").replace(/[^a-z0-9]/g, "")
  const keys = new Set()
  const compact = raw.replace(/[^a-z0-9]/g, "")
  if (compact) keys.add(compact)
  if (stripped) keys.add(stripped)
  return keys
}

export function labelsShareKey(left, right, keyFn) {
  const rightKeys = keyFn(right)
  for (const key of keyFn(left)) {
    if (key && rightKeys.has(key)) return true
  }
  return false
}

export function splitGradeSection(gradeText, sectionText) {
  const section = text(sectionText)
  const grade = text(gradeText)
  if (section) return { grade, section }
  if (!grade) return { grade: "", section: "" }
  const match = grade.match(
    /^(?:grade|class|std|standard)?\s*([ivx]{1,4}|\d{1,2})(?:\s*(?:st|nd|rd|th))?\s*(?:[-/]|section|sec\.?)?\s*([a-z][a-z0-9]{0,3})$/i,
  )
  if (!match) return { grade, section: "" }
  return { grade: match[1], section: match[2] }
}

export function isCombinedSection(section) {
  return /[+&/]|\band\b/i.test(text(section))
}

export function subjectAliasKey(name) {
  const cleaned = text(name).toLowerCase().replace(/[.\-_]+/g, " ").replace(/\s+/g, " ")
  return SUBJECT_ALIASES[cleaned] || cleaned
}

export function periodKind(subject, periodName) {
  const subjectText = text(subject)
  const periodText = text(periodName)
  if (LUNCH_LABEL.test(subjectText) || (!subjectText && LUNCH_LABEL.test(periodText))) return "lunch"
  if (BREAK_LABEL.test(subjectText) || (!subjectText && BREAK_LABEL.test(periodText))) return "break"
  return "class"
}

export function isElectiveLabel(subject) {
  return /\b(electives?|optionals?)\b/i.test(text(subject))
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
    if (REQUIRED_HEADERS.every((header) => present.has(header))) {
      headerIndex = index
      headerMap = mapped
      break
    }
  }

  if (headerIndex < 0) {
    return { fileError: TIMETABLE_IMPORT_HEADER_ERROR, rows: [] }
  }

  const rows = []
  for (let index = headerIndex + 1; index < matrix.length; index += 1) {
    const line = matrix[index] || []
    const record = { row: index + 1 }
    let any = false
    headerMap.forEach((key, column) => {
      if (!key) return
      const value = line[column]
      if (value != null && text(value) !== "") any = true
      if (record[key] == null || record[key] === "") record[key] = value
    })
    if (any) rows.push(record)
  }

  if (rows.length === 0) return { fileError: "The file has no timetable rows.", rows: [] }
  if (rows.length > 5000) return { fileError: "Import is limited to 5,000 rows.", rows: [] }
  return { fileError: null, rows }
}

export function templateAsRows() {
  const matrix = TIMETABLE_IMPORT_TEMPLATE.trim().split(/\r?\n/).map((line) => line.split(","))
  return rowsFromMatrix(matrix)
}
