import * as XLSX from "xlsx"
import { prisma } from "../../lib/prisma.js"
import { rowsFromMatrix } from "../../../timetable/import-format.js"
import { planTimetableImport, toImportView } from "./timetable-import-plan.js"

const IMPORT_TX_TIMEOUT_MS = 120000

export async function importTimetableWorkbook(buffer, tenantId, academicYearId, { preview = false } = {}) {
  const workbook = XLSX.read(buffer, { type: "buffer" })
  const sheetName = workbook.SheetNames[0]
  if (!sheetName) return { fileError: "The file has no sheet." }
  const matrix = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { header: 1, defval: "", raw: true })
  const parsed = rowsFromMatrix(matrix)
  if (parsed.fileError) return { fileError: parsed.fileError }

  const catalog = await loadCatalog(tenantId, academicYearId)
  if (!catalog.academicYear) return { fileError: "Academic year not found." }

  const plan = planTimetableImport(parsed.rows, catalog)
  if (plan.fileError) return { fileError: plan.fileError }
  if (!preview && plan.summary.writes > 0) {
    await applyTimetablePlan(plan, tenantId)
  }
  return toImportView(plan)
}

async function loadCatalog(tenantId, academicYearId) {
  const academicYear = await prisma.academicYear.findFirst({
    where: { id: academicYearId, tenantId },
    select: { id: true, name: true, status: true },
  })
  if (!academicYear) return { academicYear: null }

  const [
    courses,
    grades,
    sections,
    subjects,
    teachers,
    structures,
    periods,
    sectionSubjects,
    capabilities,
    assignments,
    availability,
    entries,
  ] = await Promise.all([
    prisma.course.findMany({ where: { tenantId }, select: { id: true, courseName: true } }),
    prisma.grade.findMany({ where: { tenantId }, select: { id: true, gradeName: true, courseId: true } }),
    prisma.section.findMany({
      where: { tenantId },
      select: { id: true, sectionName: true, gradeId: true, structureId: true, sectionInChargeId: true },
    }),
    prisma.subject.findMany({
      where: { tenantId },
      select: { id: true, subjectName: true, courseId: true, isCommon: true, applicableGradeIds: true },
    }),
    prisma.teacher.findMany({
      where: { tenantId, deletedAt: null },
      select: { id: true, fullName: true, employeeCode: true, employeeType: true, status: true },
    }),
    prisma.timetableStructure.findMany({ where: { tenantId }, select: { id: true, name: true } }),
    prisma.timetablePeriod.findMany({
      where: { tenantId },
      select: { id: true, structureId: true, name: true, type: true, startTime: true, endTime: true, sortOrder: true },
    }),
    prisma.sectionSubject.findMany({
      where: { tenantId },
      select: { id: true, sectionId: true, subjectId: true },
    }),
    prisma.teacherCapability.findMany({
      where: { tenantId },
      select: {
        id: true,
        teacherId: true,
        subjectId: true,
        courseId: true,
        gradeId: true,
        sectionId: true,
        canBeClassTeacher: true,
      },
    }),
    prisma.teacherAssignment.findMany({
      where: { tenantId, academicYearId },
      select: { id: true, teacherId: true, sectionSubjectId: true, role: true },
    }),
    prisma.teacherAvailability.findMany({
      where: { tenantId },
      select: { id: true, teacherId: true, dayOfWeek: true, startTime: true, endTime: true, isAvailable: true },
    }),
    prisma.timetableEntry.findMany({
      where: { tenantId, academicYearId },
      select: {
        id: true,
        dayOfWeek: true,
        periodId: true,
        room: true,
        teacherAssignmentId: true,
        sectionSubjectId: true,
        period: { select: { startTime: true, endTime: true } },
        sectionSubject: {
          select: {
            sectionId: true,
            subjectId: true,
            subject: { select: { subjectName: true } },
          },
        },
        teacherAssignment: {
          select: { teacherId: true, teacher: { select: { fullName: true } } },
        },
      },
    }),
  ])

  return {
    academicYear,
    courses,
    grades,
    sections,
    subjects,
    teachers,
    structures,
    periods,
    sectionSubjects,
    capabilities,
    assignments,
    availability,
    entries: entries
      .filter((entry) => entry.period && entry.sectionSubject)
      .map((entry) => ({
        id: entry.id,
        dayOfWeek: entry.dayOfWeek,
        periodId: entry.periodId,
        startTime: entry.period.startTime,
        endTime: entry.period.endTime,
        sectionId: entry.sectionSubject.sectionId,
        subjectId: entry.sectionSubject.subjectId,
        subjectName: entry.sectionSubject.subject?.subjectName || "a subject",
        teacherId: entry.teacherAssignment?.teacherId || null,
        teacherName: entry.teacherAssignment?.teacher?.fullName || null,
        teacherAssignmentId: entry.teacherAssignmentId,
        sectionSubjectId: entry.sectionSubjectId,
        room: entry.room,
      })),
  }
}

async function applyTimetablePlan(plan, tenantId) {
  const { creates } = plan
  try {
    await prisma.$transaction(async (tx) => {
      const structureIds = new Map()
      const periodIds = new Map()
      const subjectIds = new Map()
      const sectionSubjectIds = new Map()
      const assignmentIds = new Map()

      for (const structure of creates.structures) {
        const created = await tx.timetableStructure.create({
          data: {
            tenantId,
            name: structure.name,
            description: "Imported from timetable",
          },
        })
        structureIds.set(structure.key, created.id)
        for (const period of structure.periods) {
          const createdPeriod = await tx.timetablePeriod.create({
            data: {
              tenantId,
              structureId: created.id,
              name: period.name,
              type: period.type,
              startTime: period.startTime,
              endTime: period.endTime,
              sortOrder: period.sortOrder,
            },
          })
          periodIds.set(period.key, createdPeriod.id)
        }
      }

      for (const period of creates.periods) {
        const createdPeriod = await tx.timetablePeriod.create({
          data: {
            tenantId,
            structureId: period.structureId,
            name: period.name,
            type: period.type,
            startTime: period.startTime,
            endTime: period.endTime,
            sortOrder: period.sortOrder,
          },
        })
        periodIds.set(period.key, createdPeriod.id)
      }

      for (const update of creates.periodSortUpdates) {
        await tx.timetablePeriod.updateMany({
          where: { id: update.id, tenantId },
          data: { sortOrder: update.sortOrder },
        })
      }

      for (const subject of creates.subjects) {
        const created = await tx.subject.create({
          data: {
            tenantId,
            courseId: subject.courseId,
            subjectName: subject.subjectName,
            isCommon: false,
            applicableGradeIds: subject.applicableGradeIds,
          },
        })
        subjectIds.set(subject.key, created.id)
      }

      for (const add of creates.subjectGradeAdds) {
        await tx.subject.updateMany({
          where: { id: add.subjectId, tenantId },
          data: { applicableGradeIds: add.gradeIds },
        })
      }

      for (const link of creates.sectionSubjects) {
        const subjectId = link.subjectId || subjectIds.get(link.subjectKey)
        if (!subjectId) throw new Error("Import could not match a subject. Preview the file again.")
        const created = await tx.sectionSubject.create({
          data: { tenantId, sectionId: link.sectionId, subjectId, isElective: false },
        })
        sectionSubjectIds.set(link.key, created.id)
      }

      for (const capability of creates.capabilities) {
        const subjectId = capability.subjectId || subjectIds.get(capability.subjectKey)
        if (!subjectId) throw new Error("Import could not match a subject. Preview the file again.")
        await tx.teacherCapability.create({
          data: {
            tenantId,
            teacherId: capability.teacherId,
            subjectId,
            courseId: capability.courseId,
            gradeId: capability.gradeId,
            expertiseLevel: "intermediate",
            isPrimary: capability.isPrimary,
            priorityScore: 50,
            canBeClassTeacher: capability.canBeClassTeacher,
            remarks: "Imported from timetable",
          },
        })
      }

      for (const update of creates.capabilityUpdates) {
        await tx.teacherCapability.updateMany({
          where: { id: update.id, tenantId },
          data: { canBeClassTeacher: true },
        })
      }

      for (const assignment of creates.assignments) {
        const sectionSubjectId = assignment.sectionSubjectId || sectionSubjectIds.get(assignment.sectionSubjectKey)
        if (!sectionSubjectId) throw new Error("Import could not match a class subject. Preview the file again.")
        const created = await tx.teacherAssignment.create({
          data: {
            tenantId,
            academicYearId: plan.academicYearId,
            teacherId: assignment.teacherId,
            sectionSubjectId,
            role: assignment.role,
          },
        })
        assignmentIds.set(assignment.key, created.id)
      }

      for (const update of creates.assignmentUpdates) {
        await tx.teacherAssignment.updateMany({
          where: { id: update.id, tenantId },
          data: { role: update.role },
        })
      }

      for (const slot of creates.availability) {
        await tx.teacherAvailability.create({
          data: {
            tenantId,
            teacherId: slot.teacherId,
            dayOfWeek: slot.dayOfWeek,
            startTime: slot.startTime,
            endTime: slot.endTime,
            isAvailable: true,
          },
        })
      }

      for (const flip of creates.availabilityFlips) {
        await tx.teacherAvailability.updateMany({
          where: { id: flip.id, tenantId },
          data: { isAvailable: true },
        })
      }

      for (const entry of creates.entries) {
        const periodId = entry.periodId || periodIds.get(entry.periodKey)
        const sectionSubjectId = entry.sectionSubjectId || sectionSubjectIds.get(entry.sectionSubjectKey)
        const teacherAssignmentId = entry.assignmentId || assignmentIds.get(entry.assignmentKey)
        if (!periodId || !sectionSubjectId || !teacherAssignmentId) {
          throw new Error("Import could not place a period. Preview the file again.")
        }
        await tx.timetableEntry.create({
          data: {
            tenantId,
            academicYearId: plan.academicYearId,
            dayOfWeek: entry.dayOfWeek,
            periodId,
            sectionSubjectId,
            teacherAssignmentId,
            room: entry.room,
          },
        })
      }

      for (const fill of creates.entryTeacherFills) {
        const teacherAssignmentId = fill.assignmentId || assignmentIds.get(fill.assignmentKey)
        if (!teacherAssignmentId) throw new Error("Import could not match a teacher. Preview the file again.")
        await tx.timetableEntry.updateMany({
          where: { id: fill.id, tenantId },
          data: { teacherAssignmentId },
        })
      }

      for (const update of creates.sectionUpdates) {
        const structureId = update.structureId || (update.structureKey ? structureIds.get(update.structureKey) : null)
        if (update.structureKey && !structureId) {
          throw new Error("Import could not save the bell. Preview the file again.")
        }
        await tx.section.updateMany({
          where: { id: update.sectionId, tenantId },
          data: {
            ...(structureId ? { structureId } : {}),
            ...(update.sectionInChargeId ? { sectionInChargeId: update.sectionInChargeId } : {}),
          },
        })
      }
    }, { timeout: IMPORT_TX_TIMEOUT_MS, maxWait: 15000 })
  } catch (error) {
    if (error?.code === "P2002") {
      throw new Error("Some of these timetable rows were saved by someone else. Preview the file again.")
    }
    throw error
  }
}
