import assert from "node:assert/strict"
import test from "node:test"
import { templateAsRows } from "../../../timetable/import-format.js"
import { planTimetableImport } from "./timetable-import-plan.js"

function school(overrides = {}) {
  return {
    academicYear: { id: "ay", name: "2025-26", status: "active" },
    courses: [{ id: "c1", courseName: "Primary" }],
    grades: [{ id: "g7", gradeName: "7", courseId: "c1" }],
    sections: [
      { id: "sA", sectionName: "A", gradeId: "g7", structureId: null, sectionInChargeId: null },
      { id: "sB", sectionName: "B", gradeId: "g7", structureId: null, sectionInChargeId: null },
    ],
    subjects: [],
    teachers: [
      { id: "t1", fullName: "Priya Sharma", employeeCode: "T001", employeeType: "teacher", status: "active" },
      { id: "t2", fullName: "Ravi Kumar", employeeCode: "T002", employeeType: "teacher", status: "active" },
      { id: "t3", fullName: "Anita Rao", employeeCode: "T003", employeeType: "teacher", status: "active" },
    ],
    structures: [],
    periods: [],
    sectionSubjects: [],
    capabilities: [],
    assignments: [],
    availability: [],
    entries: [],
    ...overrides,
  }
}

function lesson(partial = {}) {
  return {
    row: 2,
    grade: "7",
    section: "A",
    day: "Monday",
    period: "P1",
    start_time: "08:30",
    end_time: "09:15",
    subject: "Mathematics",
    teacher: "Priya Sharma",
    room: "",
    class_teacher: "",
    course: "",
    ...partial,
  }
}

test("the sample timetable fills the bell, subjects, capability, availability, and grid", () => {
  const plan = planTimetableImport(templateAsRows().rows, school())
  assert.equal(plan.fileError, null)
  assert.equal(plan.summary.rows, 8)
  assert.equal(plan.summary.ready, 8)
  assert.equal(plan.summary.skipped, 0)
  assert.equal(plan.summary.unchanged, 0)
  assert.equal(plan.summary.structures, 1)
  assert.equal(plan.summary.periods, 4)
  assert.equal(plan.summary.subjects, 3)
  assert.equal(plan.summary.sectionSubjects, 5)
  assert.equal(plan.summary.capabilities, 3)
  assert.equal(plan.summary.assignments, 5)
  assert.equal(plan.summary.entries, 6)
  assert.equal(plan.summary.availabilityWindows, 3)
  assert.equal(plan.summary.sectionsAttached, 2)
  assert.equal(plan.summary.sectionInCharge, 1)
  assert.ok(plan.summary.writes > 0)
  assert.equal(plan.creates.structures[0].name, "Grade 7")
  assert.equal(plan.creates.structures[0].periods.find((period) => period.name === "Break").type, "break")
  assert.equal(plan.creates.assignments.filter((assignment) => assignment.role === "class_teacher").length, 1)
  assert.deepEqual(
    plan.creates.availability.find((slot) => slot.teacherId === "t1"),
    { teacherId: "t1", dayOfWeek: "Monday", startTime: 8 * 60 + 30, endTime: 10 * 60 },
  )
  assert.equal(plan.creates.availability.find((slot) => slot.teacherId === "t2").endTime, 11 * 60)
  assert.equal(plan.bells[0].created, true)
  assert.deepEqual(plan.bells[0].sections.sort(), ["7 A", "7 B"])
})

test("roman class labels and subject aliases match records the school already has", () => {
  const plan = planTimetableImport(
    [lesson({ grade: "VII-A", section: "", subject: "Maths" })],
    school({
      subjects: [
        {
          id: "sub-math",
          subjectName: "Mathematics",
          courseId: "c1",
          isCommon: false,
          applicableGradeIds: ["g7"],
        },
      ],
    }),
  )
  assert.equal(plan.summary.skipped, 0)
  assert.equal(plan.summary.entries, 1)
  assert.equal(plan.creates.subjects.length, 0)
  assert.equal(plan.creates.sectionSubjects[0].subjectId, "sub-math")
})

test("an unknown teacher is skipped and the other periods still import", () => {
  const plan = planTimetableImport(
    [
      lesson({ teacher: "R.K." }),
      lesson({
        row: 3,
        period: "P2",
        start_time: "09:15",
        end_time: "10:00",
        subject: "English",
        teacher: "Ravi Kumar",
      }),
    ],
    school(),
  )
  assert.equal(plan.summary.entries, 1)
  assert.equal(plan.summary.skipped, 1)
  assert.match(plan.skipped[0].message, /No staff member matches/)
})

test("the same teacher cannot be placed in two sections at once", () => {
  const plan = planTimetableImport(
    [
      lesson(),
      lesson({ row: 3, section: "B", subject: "English" }),
    ],
    school(),
  )
  assert.equal(plan.summary.entries, 1)
  assert.equal(plan.summary.skipped, 1)
  assert.match(plan.skipped[0].message, /already teaching/)
})

test("inactive staff and non-teachers stay manual", () => {
  const inactive = planTimetableImport([lesson()], school({
    teachers: [{ id: "t1", fullName: "Priya Sharma", employeeCode: "T001", employeeType: "teacher", status: "inactive" }],
  }))
  assert.match(inactive.skipped[0].message, /not active/)

  const driver = planTimetableImport([lesson({ teacher: "Ravi Driver" })], school({
    teachers: [{ id: "t9", fullName: "Ravi Driver", employeeCode: "D1", employeeType: "driver", status: "active" }],
  }))
  assert.match(driver.skipped[0].message, /not teaching staff/)
})

test("a grade that exists in two courses waits for the course column", () => {
  const catalog = school({
    courses: [
      { id: "c1", courseName: "Primary" },
      { id: "c2", courseName: "Secondary" },
    ],
    grades: [
      { id: "g7", gradeName: "7", courseId: "c1" },
      { id: "g7b", gradeName: "7", courseId: "c2" },
    ],
  })
  const missing = planTimetableImport([lesson()], catalog)
  assert.match(missing.skipped[0].message, /more than one course/)

  const picked = planTimetableImport([lesson({ course: "Primary" })], catalog)
  assert.equal(picked.summary.entries, 1)
})

test("electives, Sunday, and a mismatched bell are left for hand entry", () => {
  const elective = planTimetableImport([lesson({ subject: "Elective Hindi" })], school())
  assert.equal(elective.summary.entries, 0)
  assert.match(elective.skipped[0].message, /by hand/)
  assert.equal(elective.summary.periods, 1)

  const sunday = planTimetableImport([lesson({ day: "Sunday" })], school())
  assert.match(sunday.skipped[0].message, /Sunday/)
  assert.equal(sunday.summary.periods, 0)

  const clash = planTimetableImport([lesson()], school({
    sections: [{ id: "sA", sectionName: "A", gradeId: "g7", structureId: "st1", sectionInChargeId: null }],
    structures: [{ id: "st1", name: "Grade 7" }],
    periods: [{ id: "p1", structureId: "st1", name: "P1", type: "class", startTime: 9 * 60, endTime: 9 * 60 + 45, sortOrder: 0 }],
  }))
  assert.match(clash.skipped[0].message, /already 09:00-09:45/)
})

test("a row that is already on the timetable is left unchanged", () => {
  const plan = planTimetableImport([lesson()], school({
    sections: [{ id: "sA", sectionName: "A", gradeId: "g7", structureId: "st1", sectionInChargeId: "t1" }],
    structures: [{ id: "st1", name: "Grade 7" }],
    periods: [{ id: "p1", structureId: "st1", name: "P1", type: "class", startTime: 8 * 60 + 30, endTime: 9 * 60 + 15, sortOrder: 0 }],
    subjects: [{ id: "sub-math", subjectName: "Mathematics", courseId: "c1", isCommon: false, applicableGradeIds: ["g7"] }],
    sectionSubjects: [{ id: "ss1", sectionId: "sA", subjectId: "sub-math" }],
    capabilities: [{ id: "cap1", teacherId: "t1", subjectId: "sub-math", courseId: "c1", gradeId: "g7", canBeClassTeacher: true }],
    assignments: [{ id: "as1", teacherId: "t1", sectionSubjectId: "ss1", role: "subject_teacher" }],
    availability: [{ id: "av1", teacherId: "t1", dayOfWeek: "Monday", startTime: 8 * 60, endTime: 15 * 60, isAvailable: true }],
    entries: [{
      id: "e1",
      dayOfWeek: "Monday",
      periodId: "p1",
      startTime: 8 * 60 + 30,
      endTime: 9 * 60 + 15,
      sectionId: "sA",
      subjectId: "sub-math",
      subjectName: "Mathematics",
      teacherId: "t1",
      teacherName: "Priya Sharma",
      room: null,
    }],
  }))
  assert.equal(plan.summary.unchanged, 1)
  assert.equal(plan.summary.entries, 0)
  assert.equal(plan.summary.writes, 0)
})

test("sections with different bells stay on separate structures", () => {
  const plan = planTimetableImport(
    [
      lesson({ grade: "1", section: "A" }),
      lesson({
        row: 3,
        grade: "7",
        section: "A",
        start_time: "09:00",
        end_time: "09:45",
        teacher: "Ravi Kumar",
        subject: "English",
      }),
    ],
    school({
      grades: [
        { id: "g1", gradeName: "1", courseId: "c1" },
        { id: "g7", gradeName: "7", courseId: "c1" },
      ],
      sections: [
        { id: "s1", sectionName: "A", gradeId: "g1", structureId: null, sectionInChargeId: null },
        { id: "sA", sectionName: "A", gradeId: "g7", structureId: null, sectionInChargeId: null },
      ],
    }),
  )
  assert.equal(plan.summary.structures, 2)
  assert.equal(plan.summary.entries, 2)
})
