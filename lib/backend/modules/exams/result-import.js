import { Prisma } from "@prisma/client"
import * as XLSX from "xlsx"
import { prisma } from "../../lib/prisma.js"
import { rowsFromMatrix } from "../../../exams/result-import-format.js"
import { planResultImport, refreshResultPlan } from "../../../exams/result-import-plan.js"

const CLOSED_EXAM_STATUSES = new Set(["cancelled", "archived", "locked"])
const EXAM_TYPES = new Set(["weekly", "quarterly", "half_yearly", "annually"])
const MARK_CHUNK = 500
const SHELL_TX = { timeout: 30000, maxWait: 15000 }

function text(value) {
  if (value == null) return ""
  return String(value).trim().replace(/\s+/g, " ")
}

function isUniqueViolation(error) {
  return error?.code === "P2002"
}

function roundedStored(value) {
  if (value == null || value === "") return null
  const number = Number(value)
  if (!Number.isFinite(number)) return null
  return Math.round(number * 100) / 100
}

function sameStoredMark(stored, next) {
  const storedAbsent = Boolean(stored?.isAbsent)
  const nextAbsent = Boolean(next?.isAbsent)
  if (storedAbsent !== nextAbsent) return false
  if (nextAbsent) return stored?.marksObtained == null
  return roundedStored(stored?.marksObtained) === roundedStored(next?.marksObtained)
}

function storedSentence(stored, name, subject) {
  if (stored?.isAbsent) return `An absent mark is already stored for ${name} in ${subject}.`
  const score = roundedStored(stored?.marksObtained)
  return `A mark of ${score ?? ""} is already stored for ${name} in ${subject}.`
}

function couldNotSave(name) {
  return `Marks for ${name} could not be saved.`
}

function scheduleSkipMessage(examName, mark) {
  const where = `${mark.gradeName} ${mark.sectionName}`.trim()
  return `More than one schedule for ${examName} in ${where}. Keep one schedule, then import again.`
}

function skipMark(plan, mark, message) {
  plan.skipped.push({
    row: mark.row,
    message,
    sectionId: mark.sectionId,
    gradeName: mark.gradeName,
    sectionName: mark.sectionName,
  })
}

function present(plan, { examId = null, createdExam = false } = {}) {
  return {
    summary: plan.summary,
    exam: plan.exam,
    sections: plan.sections,
    skipped: plan.skipped,
    unchanged: plan.unchanged,
    sample: plan.sample,
    examId: examId || plan.shell?.reuseExamId || null,
    createdExam: Boolean(createdExam),
  }
}

function logImport(preview, view, createdPapers = 0) {
  console.info("Exam result import", {
    preview: Boolean(preview),
    rows: view.summary?.rows ?? 0,
    ready: view.summary?.ready ?? 0,
    skipped: view.summary?.skipped ?? 0,
    unchanged: view.summary?.unchanged ?? 0,
    updates: view.summary?.updates ?? 0,
    createdExam: Boolean(view.createdExam),
    createdPapers,
    examId: view.examId || null,
  })
}

async function resolveActorId(tenantId, userId) {
  if (!userId) return null
  const user = await prisma.user.findFirst({
    where: { id: userId, tenantId },
    select: { id: true },
  })
  return user?.id || null
}

async function loadCatalog(tenantId, academicYear) {
  const academicYearId = academicYear.id
  const [enrollments, sectionSubjects, electives, exams] = await Promise.all([
    prisma.studentEnrollment.findMany({
      where: {
        tenantId,
        academicYearId,
        status: "active",
        student: { deletedAt: null },
      },
      select: {
        id: true,
        rollNumber: true,
        gradeId: true,
        sectionId: true,
        grade: { select: { gradeName: true } },
        section: { select: { sectionName: true } },
        student: { select: { firstName: true, lastName: true, admissionNumber: true } },
      },
    }),
    prisma.sectionSubject.findMany({
      where: { tenantId },
      select: {
        id: true,
        sectionId: true,
        isElective: true,
        subject: { select: { subjectName: true } },
      },
    }),
    prisma.studentEnrollmentElective.findMany({
      where: { tenantId, enrollment: { tenantId, academicYearId } },
      select: { enrollmentId: true, sectionSubjectId: true },
    }),
    prisma.exam.findMany({
      where: { tenantId, academicYearId },
      select: {
        id: true,
        name: true,
        examType: true,
        status: true,
        startDate: true,
        endDate: true,
      },
    }),
  ])

  const examIds = exams.map((exam) => exam.id)
  const schedules = examIds.length
    ? await prisma.examSchedule.findMany({
        where: { tenantId, examId: { in: examIds } },
        select: { id: true, examId: true, sectionId: true, status: true },
      })
    : []
  const scheduleIds = schedules.map((schedule) => schedule.id)
  const papers = scheduleIds.length
    ? await prisma.examSchedulePaper.findMany({
        where: { tenantId, scheduleId: { in: scheduleIds } },
        select: {
          id: true,
          scheduleId: true,
          sectionSubjectId: true,
          maxMarks: true,
          passMarks: true,
          breakupTemplate: true,
        },
      })
    : []
  const paperIds = papers.map((paper) => paper.id)
  const marks = paperIds.length
    ? await prisma.examMark.findMany({
        where: { tenantId, examPaperId: { in: paperIds } },
        select: {
          id: true,
          examPaperId: true,
          enrollmentId: true,
          marksObtained: true,
          isAbsent: true,
        },
      })
    : []

  return {
    academicYear,
    students: enrollments.map((enrollment) => ({
      enrollmentId: enrollment.id,
      admissionNumber: enrollment.student?.admissionNumber || "",
      fullName: [enrollment.student?.firstName, enrollment.student?.lastName].filter(Boolean).join(" ") || "Student",
      gradeName: enrollment.grade?.gradeName || "",
      sectionName: enrollment.section?.sectionName || "",
      rollNumber: enrollment.rollNumber || "",
      gradeId: enrollment.gradeId,
      sectionId: enrollment.sectionId,
    })),
    sectionSubjects: sectionSubjects.map((item) => ({
      id: item.id,
      sectionId: item.sectionId,
      subjectName: item.subject?.subjectName || "",
      isElective: Boolean(item.isElective),
    })),
    electives,
    exams,
    schedules,
    papers,
    marks,
  }
}

function dayOrNull(value) {
  const day = text(value)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null
  return new Date(day)
}

function actorFields(actorId) {
  return actorId ? { createdById: actorId, updatedById: actorId } : {}
}

/**
 * Create or reuse the exam shell. A unique collision aborts the Postgres
 * transaction, so this function lets P2002 escape instead of continuing.
 * completed keeps the exam visible to parents without the publish notification.
 */
async function writeShell(tx, tenantId, academicYearId, plan, actorId) {
  const shell = plan.shell
  const examName = text(shell.examName)
  const named = await tx.exam.findMany({
    where: {
      tenantId,
      academicYearId,
      name: { equals: examName, mode: "insensitive" },
    },
    select: { id: true, name: true, status: true },
  })
  if (named.length > 1) {
    return { fileError: `More than one exam is named ${examName} this year.` }
  }

  let exam = named[0] || null
  let createdExam = false
  if (exam && CLOSED_EXAM_STATUSES.has(exam.status)) {
    return { fileError: "Choose an exam that is still in use." }
  }
  if (!exam && plan.marks.length > 0) {
    const startDate = dayOrNull(shell.startDate)
    const endDate = dayOrNull(shell.endDate)
    if (!EXAM_TYPES.has(shell.examType)) return { fileError: "Choose an exam type." }
    if (!startDate || !endDate) return { fileError: "Choose an exam date inside this academic year." }
    exam = await tx.exam.create({
      data: {
        tenantId,
        academicYearId,
        name: examName,
        examType: shell.examType,
        startDate,
        endDate,
        status: "completed",
        source: "admin",
        ...actorFields(actorId),
      },
      select: { id: true, name: true, status: true },
    })
    createdExam = true
  }
  if (!exam) {
    return { examId: null, createdExam: false, paperIds: {}, skippedSections: [], createdPaperCount: 0 }
  }

  // ExamSchedule has no unique key on exam + section. Lock this exam, then count.
  await tx.$queryRaw`
    SELECT id FROM exams
    WHERE id = ${exam.id} AND "tenantId" = ${tenantId}
    FOR UPDATE
  `

  for (const target of shell.targets || []) {
    if (target.gradeId) {
      const existing = await tx.examTargetGrade.findFirst({
        where: { tenantId, examId: exam.id, gradeId: target.gradeId },
        select: { id: true },
      })
      if (!existing) {
        await tx.examTargetGrade.create({
          data: { tenantId, examId: exam.id, gradeId: target.gradeId },
        })
      }
    }
    if (target.sectionId) {
      const existing = await tx.examTargetSection.findFirst({
        where: { tenantId, examId: exam.id, sectionId: target.sectionId },
        select: { id: true },
      })
      if (!existing) {
        await tx.examTargetSection.create({
          data: { tenantId, examId: exam.id, sectionId: target.sectionId },
        })
      }
    }
  }

  const skippedSections = new Set()
  const scheduleIds = new Map()
  for (const item of shell.schedules || []) {
    const existing = await tx.examSchedule.findMany({
      where: {
        tenantId,
        examId: exam.id,
        sectionId: item.sectionId,
        status: { not: "cancelled" },
      },
      select: { id: true },
    })
    if (existing.length > 1) {
      skippedSections.add(item.sectionId)
      continue
    }
    if (existing.length === 1) {
      scheduleIds.set(item.sectionId, existing[0].id)
      continue
    }
    const startDate = dayOrNull(item.startDate)
    const endDate = dayOrNull(item.endDate)
    if (!startDate || !endDate) continue
    const created = await tx.examSchedule.create({
      data: {
        tenantId,
        examId: exam.id,
        sectionId: item.sectionId,
        name: item.name,
        status: "completed",
        startDate,
        endDate,
        ...actorFields(actorId),
      },
      select: { id: true },
    })
    scheduleIds.set(item.sectionId, created.id)
  }

  const paperIds = new Map()
  let createdPaperCount = 0
  for (const paper of shell.papers || []) {
    if (skippedSections.has(paper.sectionId)) continue
    const scheduleId = scheduleIds.get(paper.sectionId)
    if (!scheduleId) continue
    const existing = await tx.examSchedulePaper.findFirst({
      where: { tenantId, scheduleId, sectionSubjectId: paper.sectionSubjectId },
      select: { id: true },
    })
    if (existing) {
      paperIds.set(paper.sectionSubjectId, existing.id)
      continue
    }
    const examDate = dayOrNull(paper.examDate)
    if (!examDate || paper.maxMarks == null || paper.passMarks == null) continue
    const created = await tx.examSchedulePaper.create({
      data: {
        tenantId,
        scheduleId,
        sectionSubjectId: paper.sectionSubjectId,
        examDate,
        startTime: 540,
        endTime: 960,
        durationMinutes: 420,
        maxMarks: paper.maxMarks,
        passMarks: paper.passMarks,
        ...actorFields(actorId),
      },
      select: { id: true },
    })
    createdPaperCount += 1
    paperIds.set(paper.sectionSubjectId, created.id)
  }

  return {
    examId: exam.id,
    createdExam,
    paperIds: Object.fromEntries(paperIds),
    skippedSections: [...skippedSections],
    createdPaperCount,
  }
}

async function saveShell(tenantId, academicYearId, plan, actorId) {
  const run = () => prisma.$transaction(
    (tx) => writeShell(tx, tenantId, academicYearId, plan, actorId),
    SHELL_TX,
  )
  try {
    return await run()
  } catch (error) {
    if (!isUniqueViolation(error)) throw error
  }
  try {
    return await run()
  } catch (error) {
    if (isUniqueViolation(error)) return { fileError: "Results could not be saved." }
    throw error
  }
}

function markWrite(mark, paperId, tenantId, actorId) {
  return {
    tenantId,
    examPaperId: paperId,
    enrollmentId: mark.enrollmentId,
    marksObtained: mark.isAbsent ? null : mark.marksObtained,
    isAbsent: Boolean(mark.isAbsent),
    gradeLabel: null,
    ...actorFields(actorId),
  }
}

async function insertMarks(plan, paperIds, tenantId, actorId) {
  let loggedFailure = false
  const logFailure = (error, name) => {
    if (loggedFailure) return
    loggedFailure = true
    console.error("Exam result import could not save marks", {
      studentName: name,
      code: error?.code || "",
      message: error instanceof Error ? error.message : "",
    })
  }

  const pending = []
  for (const mark of plan.marks) {
    const paperId = paperIds.get(mark.sectionSubjectId)
    if (!paperId) {
      skipMark(plan, mark, couldNotSave(mark.studentName))
      continue
    }
    pending.push({ mark, paperId })
  }

  const saved = []
  for (let index = 0; index < pending.length; index += MARK_CHUNK) {
    const chunk = pending.slice(index, index + MARK_CHUNK)
    try {
      await prisma.examMark.createMany({
        data: chunk.map((item) => markWrite(item.mark, item.paperId, tenantId, actorId)),
      })
      saved.push(...chunk.map((item) => item.mark))
      continue
    } catch {
      // One row can reject the batch. Insert the chunk row by row.
    }
    for (const item of chunk) {
      const outcome = await insertOneMark(item.mark, item.paperId, tenantId, actorId, logFailure)
      if (outcome.saved) saved.push(item.mark)
      else if (outcome.unchanged) {
        plan.unchanged.push({
          row: item.mark.row,
          message: outcome.message,
          sectionId: item.mark.sectionId,
          gradeName: item.mark.gradeName,
          sectionName: item.mark.sectionName,
        })
      } else {
        skipMark(plan, item.mark, outcome.message)
      }
    }
  }
  plan.marks = saved
}

async function insertOneMark(mark, paperId, tenantId, actorId, logFailure) {
  try {
    await prisma.examMark.create({ data: markWrite(mark, paperId, tenantId, actorId) })
    return { saved: true }
  } catch (error) {
    if (isUniqueViolation(error)) {
      const stored = await prisma.examMark.findFirst({
        where: { tenantId, examPaperId: paperId, enrollmentId: mark.enrollmentId },
        select: { marksObtained: true, isAbsent: true },
      })
      if (!stored) return { saved: false, message: couldNotSave(mark.studentName) }
      if (sameStoredMark(stored, mark)) {
        return { saved: false, unchanged: true, message: storedSentence(stored, mark.studentName, mark.subjectName) }
      }
      return { saved: false, message: storedSentence(stored, mark.studentName, mark.subjectName) }
    }
    logFailure(error, mark.studentName)
    return { saved: false, message: couldNotSave(mark.studentName) }
  }
}

function stillExpected(stored, update) {
  return sameStoredMark(stored, {
    marksObtained: update.expectedMarksObtained,
    isAbsent: update.expectedIsAbsent,
  })
}

async function applyUpdates(plan, tenantId, actorId) {
  let loggedFailure = false
  const logFailure = (error, name) => {
    if (loggedFailure) return
    loggedFailure = true
    console.error("Exam result import could not save marks", {
      studentName: name,
      code: error?.code || "",
      message: error instanceof Error ? error.message : "",
    })
  }
  const saved = []
  for (const update of plan.updates) {
    try {
      const result = await prisma.examMark.updateMany({
        where: {
          id: update.examMarkId,
          tenantId,
          marksObtained: update.expectedMarksObtained,
          isAbsent: update.expectedIsAbsent,
        },
        data: {
          marksObtained: update.isAbsent ? null : update.marksObtained,
          isAbsent: Boolean(update.isAbsent),
          breakup: Prisma.DbNull,
          gradeLabel: null,
          ...(actorId ? { updatedById: actorId } : {}),
        },
      })
      if (result.count === 1) {
        saved.push(update)
        continue
      }
      const stored = await prisma.examMark.findFirst({
        where: { id: update.examMarkId, tenantId },
        select: { marksObtained: true, isAbsent: true },
      })
      if (!stored) {
        skipMark(plan, update, couldNotSave(update.studentName))
        continue
      }
      if (sameStoredMark(stored, update)) {
        plan.unchanged.push({
          row: update.row,
          message: storedSentence(stored, update.studentName, update.subjectName),
          sectionId: update.sectionId,
          gradeName: update.gradeName,
          sectionName: update.sectionName,
        })
        continue
      }
      if (stillExpected(stored, update)) {
        skipMark(plan, update, couldNotSave(update.studentName))
        continue
      }
      skipMark(plan, update, storedSentence(stored, update.studentName, update.subjectName))
    } catch (error) {
      logFailure(error, update.studentName)
      skipMark(plan, update, couldNotSave(update.studentName))
    }
  }
  plan.updates = saved
}

export async function importExamResults(
  buffer,
  tenantId,
  academicYearId,
  choices = {},
  { preview = false, userId = null } = {},
) {
  let workbook
  try {
    workbook = XLSX.read(buffer, { type: "buffer", cellDates: true })
  } catch {
    return { fileError: "Could not read this file. Use the template, or a .csv, .xlsx, or .xls file." }
  }
  const sheetName = workbook.SheetNames[0]
  if (!sheetName) return { fileError: "The file has no sheet." }
  const matrix = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { header: 1, defval: "", raw: true })
  const parsed = rowsFromMatrix(matrix)
  if (parsed.fileError) return { fileError: parsed.fileError }

  const academicYear = await prisma.academicYear.findFirst({
    where: { id: academicYearId, tenantId },
    select: { id: true, name: true, status: true, startDate: true, endDate: true },
  })
  if (!academicYear) return { fileError: "Academic year not found." }
  if (academicYear.status !== "active") {
    return { fileError: "Choose the active academic year before importing results." }
  }

  const catalog = await loadCatalog(tenantId, academicYear)
  const plan = planResultImport(parsed.rows, catalog, {
    examName: text(choices.examName),
    examType: text(choices.examType).toLowerCase(),
    examDate: text(choices.examDate),
  })
  if (plan.fileError) {
    console.info("Exam result import", { preview: Boolean(preview), fileError: plan.fileError })
    return { fileError: plan.fileError }
  }

  const nothingToWrite = plan.summary.ready === 0 && plan.summary.updates === 0 && !plan.shell.createExam
  if (preview || nothingToWrite) {
    const view = present(plan)
    logImport(preview, view, 0)
    return view
  }

  const actorId = await resolveActorId(tenantId, userId)
  let shellResult = {
    examId: plan.shell.reuseExamId || null,
    createdExam: false,
    paperIds: {},
    skippedSections: [],
    createdPaperCount: 0,
  }
  if (plan.marks.length > 0 || plan.shell.createExam) {
    shellResult = await saveShell(tenantId, academicYearId, plan, actorId)
    if (shellResult.fileError) {
      console.info("Exam result import", { preview: false, fileError: shellResult.fileError })
      return { fileError: shellResult.fileError }
    }
  }

  const skippedSections = new Set(shellResult.skippedSections || [])
  const paperIds = new Map(Object.entries(shellResult.paperIds || {}))
  const kept = []
  for (const mark of plan.marks) {
    if (skippedSections.has(mark.sectionId)) {
      skipMark(plan, mark, scheduleSkipMessage(plan.shell.examName, mark))
      continue
    }
    kept.push(mark)
  }
  plan.marks = kept

  await insertMarks(plan, paperIds, tenantId, actorId)
  await applyUpdates(plan, tenantId, actorId)
  refreshResultPlan(plan, { ...catalog, rows: parsed.rows.length })
  const view = present(plan, { examId: shellResult.examId, createdExam: shellResult.createdExam })
  logImport(false, view, shellResult.createdPaperCount)
  return view
}
