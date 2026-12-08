/**
 * Map a student's current-year enrollment to Learn grade 7–12,
 * and the linked school course to a Learn board slug.
 * Never sends student names or ids to Learn.
 */

import { boardSlugFromSyllabusName } from "./board-from-syllabus.js"

const EXPLICIT_GRADE = /\b(?:grade|class|std)\s*[-:]?\s*(\d{1,2})\b/i
const EXPLICIT_ORD = /\b(\d{1,2})(?:th|st|nd|rd)\s*(?:grade|class|std)\b/i

export function explicitGradeFromQuestion(question) {
  const text = String(question || "")
  const match = text.match(EXPLICIT_GRADE) || text.match(EXPLICIT_ORD)
  if (!match) return null
  const n = Number(match[1])
  if (n >= 7 && n <= 12) return n
  return null
}

export function questionHasExplicitGrade(question) {
  return explicitGradeFromQuestion(question) != null
}

/**
 * An explicit class on this question replaces a grade carried from an
 * earlier enrollment-scoped turn.
 */
export function scopeWithExplicitGrade(learnScope, question) {
  const grade = explicitGradeFromQuestion(question)
  const scope = learnScope && typeof learnScope === "object" && !Array.isArray(learnScope)
    ? { ...learnScope }
    : {}
  if (grade == null) return { grade: null, scope }
  delete scope.grade
  delete scope.gradeSource
  scope.grade = grade
  scope.gradeSource = "question"
  return { grade, scope }
}

export function mapGradeNameToLearn(name) {
  if (!name) return null
  const digits = String(name).match(/\b(\d{1,2})\b/)
  if (digits) {
    const n = Number(digits[1])
    if (n >= 7 && n <= 12) return n
  }
  return null
}

/**
 * @param {{ tenantId: string, userId: string, userType: string, studentId?: string | null }} identity
 * @returns {Promise<number | null>}
 */
export async function resolveEnrollmentGrade(identity) {
  const studentId =
    typeof identity.studentId === "string" && identity.studentId.trim()
      ? identity.studentId.trim()
      : null
  if (!studentId && identity.userType !== "student") return null

  const { prisma } = await import("../../lib/prisma.js")
  const year = await prisma.academicYear.findFirst({
    where: { tenantId: identity.tenantId, status: "active" },
    select: { id: true },
  })
  if (!year) return null

  const sid = studentId
  if (!sid) return null

  const enrollment = await prisma.studentEnrollment.findFirst({
    where: {
      tenantId: identity.tenantId,
      studentId: sid,
      academicYearId: year.id,
      status: "active",
    },
    select: { grade: { select: { gradeName: true } } },
  })
  return mapGradeNameToLearn(enrollment?.grade?.gradeName)
}

function boardFromSyllabus(syllabus) {
  if (!syllabus || syllabus.status !== "published") return null
  return boardSlugFromSyllabusName(syllabus.name)
}

async function boardFromStudentEnrollment(prisma, tenantId, studentId, academicYearId) {
  const enrollment = await prisma.studentEnrollment.findFirst({
    where: {
      tenantId,
      studentId,
      academicYearId,
      status: "active",
    },
    select: {
      grade: {
        select: {
          course: {
            select: {
              platformSyllabus: { select: { name: true, status: true } },
            },
          },
        },
      },
    },
  })
  return boardFromSyllabus(enrollment?.grade?.course?.platformSyllabus)
}

async function uniqueBoardFromTeacher(prisma, tenantId, userId, academicYearId) {
  const teacher = await prisma.teacher.findFirst({
    where: { tenantId, userId, deletedAt: null },
    select: { id: true },
  })
  if (!teacher) return null

  const rows = await prisma.teacherAssignment.findMany({
    where: { tenantId, teacherId: teacher.id, academicYearId },
    select: {
      sectionSubject: {
        select: {
          section: {
            select: {
              grade: {
                select: {
                  course: {
                    select: {
                      platformSyllabus: { select: { name: true, status: true } },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  })

  const boards = new Set()
  for (const row of rows) {
    const board = boardFromSyllabus(
      row.sectionSubject?.section?.grade?.course?.platformSyllabus,
    )
    if (board) boards.add(board)
  }
  if (boards.size === 1) return [...boards][0]
  return null
}

/**
 * @param {{ tenantId: string, userId: string, userType: string, studentId?: string | null }} identity
 * @returns {Promise<string | null>}
 */
export async function resolveLearnBoard(identity) {
  const { prisma } = await import("../../lib/prisma.js")
  const year = await prisma.academicYear.findFirst({
    where: { tenantId: identity.tenantId, status: "active" },
    select: { id: true },
  })
  if (!year) return null

  const studentId =
    typeof identity.studentId === "string" && identity.studentId.trim()
      ? identity.studentId.trim()
      : null
  if (studentId) {
    return boardFromStudentEnrollment(prisma, identity.tenantId, studentId, year.id)
  }

  return uniqueBoardFromTeacher(prisma, identity.tenantId, identity.userId, year.id)
}
