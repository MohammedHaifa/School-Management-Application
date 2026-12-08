import { gradeMatchKeys, labelsShareKey, sectionMatchKeys, subjectAliasKey } from "../timetable/import-format.js"

const EXAM_TYPES = new Set(["weekly", "quarterly", "half_yearly", "annually"])
const CLOSED_EXAM_STATUSES = new Set(["cancelled", "archived", "locked"])
const SAMPLE_LIMIT = 100

function text(value) {
  if (value == null) return ""
  return String(value).trim().replace(/\s+/g, " ")
}

function rollKey(value) {
  if (typeof value === "number" && Number.isFinite(value)) return String(Number(value))
  const raw = text(value).toLowerCase()
  if (/^\d+\.0+$/.test(raw) || /^\d+$/.test(raw)) return String(Number(raw))
  return raw
}

function classLabel(student) {
  return [student.gradeName, student.sectionName].filter(Boolean).join(" ")
}

function classAgrees(student, row) {
  if (row.grade && !labelsShareKey(student.gradeName, row.grade, gradeMatchKeys)) return false
  if (row.section && !labelsShareKey(student.sectionName, row.section, sectionMatchKeys)) return false
  if (text(row.rollNumber) && rollKey(row.rollNumber) !== rollKey(student.rollNumber)) return false
  return true
}

function matchStudent(students, row) {
  const admission = text(row.admissionNumber)
  if (admission) {
    const found = students.filter((student) => text(student.admissionNumber).toLowerCase() === admission.toLowerCase())
    if (found.length === 0) return { error: `No student with admission number ${admission} is in this year.` }
    if (found.length > 1) return { error: `More than one student has admission number ${admission}.` }
    const student = found[0]
    if (!classAgrees(student, row)) {
      const where = classLabel(student)
      const roll = text(student.rollNumber)
      return {
        error: `Admission number ${admission} belongs to ${student.fullName}${where ? `, ${where}` : ""}${roll ? `, roll ${roll}` : ""}.`,
      }
    }
    return { student }
  }

  if (!text(row.grade) || !text(row.section) || !text(row.rollNumber)) {
    return { error: "Add an admission number, or the grade, section, and roll number." }
  }
  const label = `${text(row.grade)} ${text(row.section)}`.trim()
  const found = students.filter(
    (student) =>
      labelsShareKey(student.gradeName, row.grade, gradeMatchKeys) &&
      labelsShareKey(student.sectionName, row.section, sectionMatchKeys) &&
      rollKey(student.rollNumber) === rollKey(row.rollNumber),
  )
  if (found.length === 0) return { error: `No student with roll ${text(row.rollNumber)} in ${label} is in this year.` }
  if (found.length > 1) return { error: `More than one student in ${label} has roll ${text(row.rollNumber)}.` }
  return { student: found[0] }
}

export function kolkataDay(value) {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date)
  const year = parts.find((part) => part.type === "year")?.value
  const month = parts.find((part) => part.type === "month")?.value
  const day = parts.find((part) => part.type === "day")?.value
  if (!year || !month || !day) return ""
  return `${year}-${month}-${day}`
}

function isoDay(value) {
  if (value == null || value === "") return ""
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10)
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  return date.toISOString().slice(0, 10)
}

function calendarDate(value) {
  const raw = text(value)
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return ""
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return ""
  return raw
}

function roundedStored(value) {
  if (value == null || value === "") return null
  const number = Number(value)
  if (!Number.isFinite(number)) return null
  return Math.round(number * 100) / 100
}

function sameMark(stored, next) {
  const storedAbsent = Boolean(stored?.isAbsent)
  if (storedAbsent !== next.isAbsent) return false
  if (next.isAbsent) return stored?.marksObtained == null || stored?.marksObtained === ""
  return roundedStored(stored?.marksObtained) === next.marksObtained
}

function storedSentence(stored, student, subject) {
  if (stored?.isAbsent) return `An absent mark is already stored for ${student.fullName} in ${subject}.`
  const score = roundedStored(stored?.marksObtained)
  return `A mark of ${score ?? ""} is already stored for ${student.fullName} in ${subject}.`
}

function hasTopicTemplate(paper) {
  return Array.isArray(paper?.breakupTemplate) && paper.breakupTemplate.length > 0
}

function emptySummary() {
  return {
    rows: 0,
    ready: 0,
    skipped: 0,
    unchanged: 0,
    updates: 0,
    students: 0,
    subjects: 0,
    creating: false,
    schedulesToCreate: 0,
    papersToCreate: 0,
    targetsToAdd: 0,
  }
}

function emptyShell() {
  return {
    createExam: false,
    reuseExamId: null,
    examName: "",
    examType: "",
    startDate: "",
    endDate: "",
    status: "",
    targets: [],
    schedules: [],
    papers: [],
  }
}

function failed(fileError) {
  return {
    fileError,
    summary: emptySummary(),
    exam: null,
    sections: [],
    marks: [],
    updates: [],
    skipped: [],
    unchanged: [],
    sample: [],
    shell: emptyShell(),
  }
}

function rowError(row) {
  return row.overwriteError || row.absentError || row.marksError || row.maxError || row.passError || ""
}

function subjectOnSection(sectionSubjects, sectionId, subject) {
  const key = subjectAliasKey(subject)
  return (sectionSubjects || []).filter(
    (item) => item.sectionId === sectionId && subjectAliasKey(item.subjectName) === key,
  )
}

function nonCancelledSchedules(schedules, examId, sectionId) {
  return (schedules || []).filter(
    (schedule) => schedule.examId === examId && schedule.sectionId === sectionId && schedule.status !== "cancelled",
  )
}

function paperFor(papers, scheduleId, sectionSubjectId) {
  return (papers || []).find(
    (paper) => paper.scheduleId === scheduleId && paper.sectionSubjectId === sectionSubjectId,
  ) || null
}

function markFor(marks, paperId, enrollmentId) {
  if (!paperId) return null
  return (marks || []).find((mark) => mark.examPaperId === paperId && mark.enrollmentId === enrollmentId) || null
}

function place(student) {
  return `${student.gradeName} ${student.sectionName}`.trim()
}

/**
 * Plan subject marks for one exam. Nothing here writes.
 * choices: { examName, examType, examDate }
 * catalog: academicYear, students, sectionSubjects, electives, exams, schedules, papers, marks
 */
export function planResultImport(rows, catalog, choices = {}) {
  const list = Array.isArray(rows) ? rows : []
  const students = catalog?.students || []
  const sectionSubjects = catalog?.sectionSubjects || []
  const electiveKeys = new Set(
    (catalog?.electives || []).map((item) => `${item.enrollmentId}:${item.sectionSubjectId}`),
  )
  const examName = text(choices.examName)
  if (!examName) return failed("Choose an exam name.")

  const named = (catalog?.exams || []).filter((exam) => text(exam.name).toLowerCase() === examName.toLowerCase())
  if (named.length > 1) return failed(`More than one exam is named ${examName} this year.`)
  const existing = named[0] || null
  if (existing && CLOSED_EXAM_STATUSES.has(existing.status)) return failed("Choose an exam that is still in use.")

  const skipped = []
  const unchanged = []
  const candidates = []

  for (const row of list) {
    const problem = rowError(row)
    if (problem) {
      skipped.push({ row: row.row, message: problem })
      continue
    }
    const matched = matchStudent(students, row)
    if (matched.error) {
      skipped.push({ row: row.row, message: matched.error })
      continue
    }
    const student = matched.student
    const located = { sectionId: student.sectionId, gradeName: student.gradeName, sectionName: student.sectionName }
    if (!text(row.subject)) {
      skipped.push({ row: row.row, message: "Add a subject.", ...located })
      continue
    }
    const subjects = subjectOnSection(sectionSubjects, student.sectionId, row.subject)
    if (subjects.length === 0) {
      skipped.push({
        row: row.row,
        message: `No subject named ${row.subject} is on ${place(student)}.`,
        ...located,
      })
      continue
    }
    if (subjects.length > 1) {
      skipped.push({
        row: row.row,
        message: `More than one subject on ${place(student)} matches ${row.subject}.`,
        ...located,
      })
      continue
    }
    const sectionSubject = subjects[0]
    if (sectionSubject.isElective && !electiveKeys.has(`${student.enrollmentId}:${sectionSubject.id}`)) {
      skipped.push({
        row: row.row,
        message: `${student.fullName} has not chosen ${sectionSubject.subjectName}.`,
        ...located,
      })
      continue
    }
    const absent = row.absent === true
    const hasMarks = row.marks != null
    if (absent && hasMarks) {
      skipped.push({
        row: row.row,
        message: "This row has both marks and absent. Keep the marks, or mark absent and leave marks empty.",
        ...located,
      })
      continue
    }
    if (!absent && !hasMarks) {
      skipped.push({ row: row.row, message: "Add marks, or mark the student absent.", ...located })
      continue
    }
    candidates.push({
      row: row.row,
      student,
      sectionSubject,
      marksObtained: absent ? null : row.marks,
      isAbsent: absent,
      maxMarks: row.maxMarks == null ? null : row.maxMarks,
      passMarks: row.passMarks == null ? null : row.passMarks,
      overwrite: row.overwrite === true,
    })
  }

  const groups = new Map()
  for (const candidate of candidates) {
    const key = `${candidate.student.enrollmentId}:${candidate.sectionSubject.id}`
    const group = groups.get(key) || []
    group.push(candidate)
    groups.set(key, group)
  }

  const keepers = []
  for (const group of groups.values()) {
    group.sort((left, right) => left.row - right.row)
    const first = group[0]
    const disagree = group.some(
      (item) => item.isAbsent !== first.isAbsent || item.marksObtained !== first.marksObtained,
    )
    if (disagree) {
      for (const item of group) {
        skipped.push({
          row: item.row,
          message: `Two rows give different marks for ${item.student.fullName} in ${item.sectionSubject.subjectName}.`,
          sectionId: item.student.sectionId,
          gradeName: item.student.gradeName,
          sectionName: item.student.sectionName,
        })
      }
      continue
    }
    keepers.push(first)
    for (const item of group.slice(1)) {
      unchanged.push({
        row: item.row,
        message: `This row repeats ${item.sectionSubject.subjectName} for ${item.student.fullName}.`,
        sectionId: item.student.sectionId,
        gradeName: item.student.gradeName,
        sectionName: item.student.sectionName,
      })
    }
  }

  const willNeedShell = keepers.length > 0 && !existing
  if (willNeedShell) {
    const examType = text(choices.examType)
    if (!EXAM_TYPES.has(examType)) return failed("Choose an exam type.")
    const examDate = calendarDate(choices.examDate)
    const start = kolkataDay(catalog?.academicYear?.startDate)
    const end = kolkataDay(catalog?.academicYear?.endDate)
    if (!examDate || !start || !end || examDate < start || examDate > end) {
      return failed("Choose an exam date inside this academic year.")
    }
  }

  const examDate = existing ? isoDay(existing.startDate) : calendarDate(choices.examDate)
  const examType = existing ? existing.examType : text(choices.examType)
  const examStatus = existing ? existing.status : "completed"

  const sectionSchedules = new Map()
  const ready = []
  for (const keeper of keepers) {
    const sectionId = keeper.student.sectionId
    if (!sectionSchedules.has(sectionId)) {
      const matches = existing ? nonCancelledSchedules(catalog?.schedules, existing.id, sectionId) : []
      sectionSchedules.set(sectionId, matches)
    }
    const matches = sectionSchedules.get(sectionId)
    if (matches.length > 1) {
      skipped.push({
        row: keeper.row,
        message: `More than one schedule for ${examName} in ${place(keeper.student)}. Keep one schedule, then import again.`,
        sectionId,
        gradeName: keeper.student.gradeName,
        sectionName: keeper.student.sectionName,
      })
      continue
    }
    ready.push({ ...keeper, schedule: matches[0] || null })
  }

  const byPaper = new Map()
  for (const item of ready) {
    const key = item.sectionSubject.id
    const group = byPaper.get(key) || []
    group.push(item)
    byPaper.set(key, group)
  }

  const accepted = []
  const papersToCreate = new Map()
  for (const group of byPaper.values()) {
    const sample = group[0]
    const schedule = sample.schedule
    const paper = schedule ? paperFor(catalog?.papers, schedule.id, sample.sectionSubject.id) : null
    const where = place(sample.student)
    const subjectName = sample.sectionSubject.subjectName
    if (paper && hasTopicTemplate(paper)) {
      for (const item of group) {
        skipped.push({
          row: item.row,
          message: `${subjectName} on ${where} already has topic marks. Enter the total on the marks screen.`,
          sectionId: item.student.sectionId,
          gradeName: item.student.gradeName,
          sectionName: item.student.sectionName,
        })
      }
      continue
    }
    if (paper) {
      for (const item of group) {
        if (item.maxMarks != null && item.maxMarks !== Number(paper.maxMarks)) {
          skipped.push({
            row: item.row,
            message: `Max marks for ${subjectName} in ${where} are ${Number(paper.maxMarks)} on the paper and ${item.maxMarks} in this row.`,
            sectionId: item.student.sectionId,
            gradeName: item.student.gradeName,
            sectionName: item.student.sectionName,
          })
          continue
        }
        if (item.passMarks != null && item.passMarks !== Number(paper.passMarks)) {
          skipped.push({
            row: item.row,
            message: `Pass marks for ${subjectName} in ${where} are ${Number(paper.passMarks)} on the paper and ${item.passMarks} in this row.`,
            sectionId: item.student.sectionId,
            gradeName: item.student.gradeName,
            sectionName: item.student.sectionName,
          })
          continue
        }
        const maxMarks = Number(paper.maxMarks)
        if (item.marksObtained != null && (item.marksObtained < 0 || item.marksObtained > maxMarks)) {
          skipped.push({
            row: item.row,
            message: `Marks must be between 0 and ${maxMarks}.`,
            sectionId: item.student.sectionId,
            gradeName: item.student.gradeName,
            sectionName: item.student.sectionName,
          })
          continue
        }
        accepted.push({ ...item, paper, maxMarks, passMarks: Number(paper.passMarks), createPaper: false })
      }
      continue
    }

    const maxValues = [...new Set(group.map((item) => item.maxMarks).filter((value) => value != null))]
    const passValues = [...new Set(group.map((item) => item.passMarks).filter((value) => value != null))]
    if (maxValues.length > 1) {
      for (const item of group) {
        skipped.push({
          row: item.row,
          message: `Max marks for ${subjectName} in ${where} are not the same on every row.`,
          sectionId: item.student.sectionId,
          gradeName: item.student.gradeName,
          sectionName: item.student.sectionName,
        })
      }
      continue
    }
    if (passValues.length > 1) {
      for (const item of group) {
        skipped.push({
          row: item.row,
          message: `Pass marks for ${subjectName} in ${where} are not the same on every row.`,
          sectionId: item.student.sectionId,
          gradeName: item.student.gradeName,
          sectionName: item.student.sectionName,
        })
      }
      continue
    }
    const maxMarks = maxValues[0]
    const passMarks = passValues[0]
    if (maxMarks == null || maxMarks < 1) {
      for (const item of group) {
        skipped.push({
          row: item.row,
          message: maxMarks == null
            ? `Add max marks for ${subjectName} in ${where}.`
            : "Max marks must be a whole number of at least 1.",
          sectionId: item.student.sectionId,
          gradeName: item.student.gradeName,
          sectionName: item.student.sectionName,
        })
      }
      continue
    }
    if (passMarks == null || passMarks < 1 || passMarks > maxMarks) {
      for (const item of group) {
        skipped.push({
          row: item.row,
          message: passMarks == null
            ? `Add pass marks for ${subjectName} in ${where}.`
            : `Pass marks must be a whole number from 1 to ${maxMarks}.`,
          sectionId: item.student.sectionId,
          gradeName: item.student.gradeName,
          sectionName: item.student.sectionName,
        })
      }
      continue
    }
    for (const item of group) {
      if (item.marksObtained != null && item.marksObtained > maxMarks) {
        skipped.push({
          row: item.row,
          message: `Marks must be between 0 and ${maxMarks}.`,
          sectionId: item.student.sectionId,
          gradeName: item.student.gradeName,
          sectionName: item.student.sectionName,
        })
        continue
      }
      accepted.push({ ...item, paper: null, maxMarks, passMarks, createPaper: true })
    }
    papersToCreate.set(sample.sectionSubject.id, {
      sectionId: sample.student.sectionId,
      sectionSubjectId: sample.sectionSubject.id,
      maxMarks,
      passMarks,
      gradeName: sample.student.gradeName,
      sectionName: sample.student.sectionName,
    })
  }

  const marks = []
  const updates = []
  for (const item of accepted) {
    const stored = markFor(catalog?.marks, item.paper?.id, item.student.enrollmentId)
    const next = { marksObtained: item.marksObtained, isAbsent: item.isAbsent }
    if (stored && sameMark(stored, next)) {
      unchanged.push({
        row: item.row,
        message: stored.isAbsent
          ? `An absent mark is already stored for ${item.student.fullName} in ${item.sectionSubject.subjectName}.`
          : `A mark of ${roundedStored(stored.marksObtained)} is already stored for ${item.student.fullName} in ${item.sectionSubject.subjectName}.`,
        sectionId: item.student.sectionId,
        gradeName: item.student.gradeName,
        sectionName: item.student.sectionName,
      })
      continue
    }
    if (stored && !item.overwrite) {
      skipped.push({
        row: item.row,
        message: storedSentence(stored, item.student, item.sectionSubject.subjectName),
        sectionId: item.student.sectionId,
        gradeName: item.student.gradeName,
        sectionName: item.student.sectionName,
      })
      continue
    }
    const common = {
      row: item.row,
      enrollmentId: item.student.enrollmentId,
      studentName: item.student.fullName,
      gradeName: item.student.gradeName,
      sectionName: item.student.sectionName,
      rollNumber: item.student.rollNumber,
      sectionId: item.student.sectionId,
      gradeId: item.student.gradeId,
      sectionSubjectId: item.sectionSubject.id,
      subjectName: item.sectionSubject.subjectName,
      marksObtained: item.marksObtained,
      isAbsent: item.isAbsent,
      maxMarks: item.maxMarks,
      passMarks: item.passMarks,
    }
    if (stored) {
      updates.push({
        ...common,
        examMarkId: stored.id,
        expectedMarksObtained: stored.marksObtained == null || stored.marksObtained === "" ? null : Number(stored.marksObtained),
        expectedIsAbsent: Boolean(stored.isAbsent),
      })
    } else {
      marks.push(common)
    }
  }

  const insertPapers = new Set(marks.map((mark) => mark.sectionSubjectId))
  for (const sectionSubjectId of [...papersToCreate.keys()]) {
    if (!insertPapers.has(sectionSubjectId)) papersToCreate.delete(sectionSubjectId)
  }

  const createExam = !existing && marks.length > 0
  if (createExam && !EXAM_TYPES.has(examType)) return failed("Choose an exam type.")
  if (createExam && !examDate) return failed("Choose an exam date inside this academic year.")

  const scheduleBySection = new Map()
  for (const mark of marks) {
    if (scheduleBySection.has(mark.sectionId)) continue
    const matches = sectionSchedules.get(mark.sectionId) || []
    scheduleBySection.set(mark.sectionId, {
      sectionId: mark.sectionId,
      gradeName: mark.gradeName,
      sectionName: mark.sectionName,
      gradeId: mark.gradeId,
      create: matches.length === 0,
      reuseScheduleId: matches[0]?.id || null,
    })
  }

  const shellPapers = []
  for (const mark of [...marks, ...updates]) {
    if (shellPapers.some((paper) => paper.sectionSubjectId === mark.sectionSubjectId)) continue
    const creating = papersToCreate.has(mark.sectionSubjectId)
    const schedule = sectionSchedules.get(mark.sectionId)?.[0] || null
    const paper = schedule ? paperFor(catalog?.papers, schedule.id, mark.sectionSubjectId) : null
    if (!creating && !paper) continue
    shellPapers.push({
      sectionId: mark.sectionId,
      sectionSubjectId: mark.sectionSubjectId,
      create: creating,
      reusePaperId: paper?.id || null,
      maxMarks: creating ? papersToCreate.get(mark.sectionSubjectId).maxMarks : Number(paper.maxMarks),
      passMarks: creating ? papersToCreate.get(mark.sectionSubjectId).passMarks : Number(paper.passMarks),
      examDate,
    })
  }

  const gradeIds = [...new Set(marks.map((mark) => mark.gradeId).filter(Boolean))]
  const sectionIds = [...new Set(marks.map((mark) => mark.sectionId).filter(Boolean))]
  const targets = [
    ...gradeIds.map((gradeId) => ({ gradeId })),
    ...sectionIds.map((sectionId) => ({ sectionId })),
  ]

  const shell = {
    createExam,
    reuseExamId: existing?.id || null,
    examName: existing ? existing.name : examName,
    examType: createExam || existing ? examType : "",
    startDate: createExam || existing ? examDate : "",
    endDate: createExam || existing ? (existing ? isoDay(existing.endDate) : examDate) : "",
    status: createExam || existing ? examStatus : "",
    targets: createExam || marks.length ? targets : [],
    schedules: [...scheduleBySection.values()].map((schedule) => ({
      sectionId: schedule.sectionId,
      create: schedule.create,
      reuseScheduleId: schedule.reuseScheduleId,
      name: `${existing ? existing.name : examName} — ${schedule.gradeName} ${schedule.sectionName}`.trim(),
      startDate: existing ? isoDay(existing.startDate) : examDate,
      endDate: existing ? isoDay(existing.endDate) : examDate,
    })),
    papers: shellPapers.filter((paper) => insertPapers.has(paper.sectionSubjectId)),
  }

  if (!createExam && marks.length === 0) {
    shell.targets = []
    shell.schedules = shell.schedules.filter((schedule) => !schedule.create)
  }

  const plan = {
    fileError: null,
    summary: emptySummary(),
    exam: {
      name: existing ? existing.name : examName,
      examType: existing ? existing.examType : (createExam ? examType : text(choices.examType)),
      startDate: existing ? isoDay(existing.startDate) : (createExam ? examDate : calendarDate(choices.examDate)),
      endDate: existing ? isoDay(existing.endDate) : (createExam ? examDate : calendarDate(choices.examDate)),
      status: existing ? existing.status : (createExam ? "completed" : ""),
      creating: createExam,
      reusing: Boolean(existing),
    },
    sections: [],
    marks,
    updates,
    skipped,
    unchanged,
    sample: [],
    shell,
  }
  return refreshResultPlan(plan, { ...catalog, rows: list.length })
}

export function refreshResultPlan(plan, catalog = {}) {
  const marks = plan.marks || []
  const updates = plan.updates || []
  const skipped = plan.skipped || []
  const unchanged = plan.unchanged || []
  const shell = plan.shell || emptyShell()
  const students = new Set([...marks, ...updates].map((item) => item.enrollmentId))
  const subjects = new Set([...marks, ...updates].map((item) => item.sectionSubjectId))
  const sectionIds = new Set(
    [...marks, ...updates, ...skipped, ...unchanged].map((item) => item.sectionId).filter(Boolean),
  )
  const existingExamId = shell.reuseExamId
  const scheduleIds = new Set(
    (catalog.schedules || [])
      .filter((schedule) => schedule.examId === existingExamId && schedule.status !== "cancelled")
      .map((schedule) => schedule.id),
  )
  const papersBySchedule = (catalog.papers || []).filter((paper) => scheduleIds.has(paper.scheduleId))
  const sections = [...sectionIds].map((sectionId) => {
    const sample = [...marks, ...updates, ...skipped, ...unchanged].find((item) => item.sectionId === sectionId)
    const sectionPapers = papersBySchedule.filter((paper) => {
      const subject = (catalog.sectionSubjects || []).find((item) => item.id === paper.sectionSubjectId)
      return subject?.sectionId === sectionId
    })
    const paperIds = new Set(sectionPapers.map((paper) => paper.id))
    const stored = (catalog.marks || []).filter((mark) => paperIds.has(mark.examPaperId))
    const storedKeys = new Set(stored.map((mark) => `${mark.examPaperId}:${mark.enrollmentId}`))
    const insertCount = marks.filter((mark) => mark.sectionId === sectionId).length
    const subjectIds = new Set(
      stored.map((mark) => sectionPapers.find((paper) => paper.id === mark.examPaperId)?.sectionSubjectId).filter(Boolean),
    )
    for (const mark of marks) {
      if (mark.sectionId === sectionId) subjectIds.add(mark.sectionSubjectId)
    }
    for (const mark of updates) {
      if (mark.sectionId === sectionId) subjectIds.add(mark.sectionSubjectId)
    }
    const sectionSubjectCount = (catalog.sectionSubjects || []).filter((item) => item.sectionId === sectionId).length
    return {
      grade: sample?.gradeName || "",
      section: sample?.sectionName || "",
      sectionId,
      ready: insertCount,
      skipped: skipped.filter((item) => item.sectionId === sectionId).length,
      papersToCreate: (shell.papers || []).filter((paper) => paper.sectionId === sectionId && paper.create).length,
      sectionSubjectCount,
      subjectsInFile: subjectIds.size,
      marksAfterConfirm: storedKeys.size + insertCount,
    }
  })
  sections.sort((left, right) => `${left.grade} ${left.section}`.localeCompare(`${right.grade} ${right.section}`))

  const sampleSource = [
    ...marks.map((mark) => ({ ...mark, action: "insert" })),
    ...updates.map((mark) => ({ ...mark, action: "replace" })),
  ].sort((left, right) => left.row - right.row)
  plan.sample = sampleSource.slice(0, SAMPLE_LIMIT).map((mark) => ({
    row: mark.row,
    studentName: mark.studentName,
    grade: mark.gradeName,
    section: mark.sectionName,
    roll: mark.rollNumber ?? "",
    subject: mark.subjectName,
    marks: mark.isAbsent ? null : mark.marksObtained,
    absent: mark.isAbsent,
    max: mark.maxMarks,
    pass: mark.passMarks,
    action: mark.action,
  }))
  plan.sections = sections
  plan.summary = {
    rows: catalog.rows ?? plan.summary?.rows ?? marks.length + updates.length + skipped.length + unchanged.length,
    ready: marks.length,
    skipped: skipped.length,
    unchanged: unchanged.length,
    updates: updates.length,
    students: students.size,
    subjects: subjects.size,
    creating: Boolean(shell.createExam),
    schedulesToCreate: (shell.schedules || []).filter((schedule) => schedule.create).length,
    papersToCreate: (shell.papers || []).filter((paper) => paper.create).length,
    targetsToAdd: shell.createExam || marks.length ? (shell.targets || []).length : 0,
  }
  return plan
}
