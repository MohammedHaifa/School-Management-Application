import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { kolkataDay, planResultImport } from "./result-import-plan.js"

const YEAR = {
  id: "year-1",
  name: "2026-2027",
  startDate: "2026-06-11T18:30:00.000Z",
  endDate: "2027-03-21T18:30:00.000Z",
  status: "active",
}

const CHOICES = { examName: "Quarterly", examType: "quarterly", examDate: "2026-09-15" }

function student(overrides = {}) {
  return {
    enrollmentId: "enr-1",
    fullName: "Aadhya P",
    admissionNumber: "",
    rollNumber: "1",
    gradeId: "g-lkg",
    gradeName: "L.K.G",
    sectionId: "sec-lkg-a",
    sectionName: "A",
    ...overrides,
  }
}

function subject(overrides = {}) {
  return {
    id: "ss-eng",
    sectionId: "sec-lkg-a",
    subjectName: "English",
    isElective: false,
    ...overrides,
  }
}

function row(overrides = {}) {
  return {
    row: 2,
    admissionNumber: "",
    grade: "L.K.G",
    section: "A",
    rollNumber: "1",
    subject: "English",
    marks: 18,
    marksError: "",
    maxMarks: 20,
    maxError: "",
    passMarks: 8,
    passError: "",
    absent: false,
    absentError: "",
    overwrite: false,
    overwriteError: "",
    ...overrides,
  }
}

function catalog(overrides = {}) {
  return {
    academicYear: YEAR,
    students: [student()],
    sectionSubjects: [subject()],
    electives: [],
    exams: [],
    schedules: [],
    papers: [],
    marks: [],
    ...overrides,
  }
}

test("kolkata window includes both days the year UI shows", () => {
  assert.equal(kolkataDay("2026-06-11T18:30:00.000Z"), "2026-06-12")
  assert.equal(kolkataDay("2027-03-21T18:30:00.000Z"), "2027-03-22")
})

test("grade, section, and roll match, including aliases and numeric rolls", () => {
  const plan = planResultImport(
    [row({ grade: "LKG", section: "Section A", rollNumber: "12.0", row: 2 })],
    catalog({
      students: [student({ rollNumber: "12" })],
    }),
    CHOICES,
  )
  assert.equal(plan.fileError, null)
  assert.equal(plan.summary.ready, 1)
  assert.equal(plan.marks[0].enrollmentId, "enr-1")
  assert.equal(plan.exam.creating, true)
  assert.equal(plan.exam.status, "completed")
  assert.equal(plan.shell.createExam, true)
  assert.equal(plan.summary.papersToCreate, 1)
})

test("section A on two grades does not cross-match", () => {
  const plan = planResultImport(
    [row({ grade: "7", section: "A", rollNumber: "1", subject: "English" })],
    catalog({
      students: [
        student(),
        student({
          enrollmentId: "enr-7",
          fullName: "Rishi M",
          gradeId: "g-7",
          gradeName: "7",
          sectionId: "sec-7-a",
          sectionName: "A",
        }),
      ],
      sectionSubjects: [
        subject(),
        subject({ id: "ss-7-eng", sectionId: "sec-7-a", subjectName: "English" }),
      ],
    }),
    CHOICES,
  )
  assert.equal(plan.marks[0].enrollmentId, "enr-7")
  assert.equal(plan.marks[0].sectionId, "sec-7-a")
})

test("admission number wins, and a class clash does not fall through", () => {
  const plan = planResultImport(
    [row({ admissionNumber: "adm0001", grade: "7", section: "A", rollNumber: "9" })],
    catalog({
      students: [student({ admissionNumber: "ADM0001", rollNumber: "1" })],
    }),
    CHOICES,
  )
  assert.equal(plan.summary.ready, 0)
  assert.match(plan.skipped[0].message, /belongs to Aadhya P, L\.K\.G A, roll 1/)
})

test("duplicate roll in a section is skipped", () => {
  const plan = planResultImport(
    [row()],
    catalog({
      students: [
        student(),
        student({ enrollmentId: "enr-2", fullName: "Other", rollNumber: "1" }),
      ],
    }),
    CHOICES,
  )
  assert.match(plan.skipped[0].message, /More than one student/)
})

test("subject aliases match Maths and Social, and an unknown subject is skipped", () => {
  const maths = planResultImport(
    [row({ subject: "Mathematics", maxMarks: 20, passMarks: 8 })],
    catalog({ sectionSubjects: [subject({ id: "ss-math", subjectName: "Maths" })] }),
    CHOICES,
  )
  assert.equal(maths.marks[0].subjectName, "Maths")

  const social = planResultImport(
    [row({ subject: "Social Science" })],
    catalog({ sectionSubjects: [subject({ id: "ss-soc", subjectName: "Social" })] }),
    CHOICES,
  )
  assert.equal(social.marks[0].subjectName, "Social")

  const missing = planResultImport([row({ subject: "Chemistry" })], catalog(), CHOICES)
  assert.match(missing.skipped[0].message, /No subject named Chemistry/)
  assert.equal(missing.shell.createExam, false)
})

test("an unselected elective is skipped and a selected one is ready", () => {
  const elective = subject({ id: "ss-art", subjectName: "Art", isElective: true })
  const base = catalog({ sectionSubjects: [elective] })
  const skipped = planResultImport([row({ subject: "Art" })], base, CHOICES)
  assert.match(skipped.skipped[0].message, /has not chosen Art/)

  const ready = planResultImport(
    [row({ subject: "Art" })],
    catalog({
      sectionSubjects: [elective],
      electives: [{ enrollmentId: "enr-1", sectionSubjectId: "ss-art" }],
    }),
    CHOICES,
  )
  assert.equal(ready.summary.ready, 1)
})

test("zero is a score, a blank mark is skipped, and absent stores a null score", () => {
  const zero = planResultImport([row({ marks: 0 })], catalog(), CHOICES)
  assert.equal(zero.marks[0].marksObtained, 0)
  assert.equal(zero.marks[0].isAbsent, false)

  const blank = planResultImport([row({ marks: null })], catalog(), CHOICES)
  assert.match(blank.skipped[0].message, /Add marks, or mark the student absent/)

  const absent = planResultImport([row({ marks: null, absent: true })], catalog(), CHOICES)
  assert.equal(absent.marks[0].isAbsent, true)
  assert.equal(absent.marks[0].marksObtained, null)

  const both = planResultImport([row({ marks: 0, absent: true })], catalog(), CHOICES)
  assert.match(both.skipped[0].message, /both marks and absent/)
})

test("identical marks stay unchanged and a different mark follows overwrite", () => {
  const paper = {
    id: "paper-1",
    scheduleId: "sch-1",
    sectionSubjectId: "ss-eng",
    maxMarks: 20,
    passMarks: 8,
    breakupTemplate: null,
  }
  const stored = {
    id: "mark-1",
    examPaperId: "paper-1",
    enrollmentId: "enr-1",
    marksObtained: 18,
    isAbsent: false,
    gradeLabel: "A",
    breakup: [{ title: "old" }],
    remarks: "neat",
  }
  const base = catalog({
    exams: [{ id: "exam-1", name: "Quarterly", examType: "quarterly", status: "completed", startDate: "2026-09-15", endDate: "2026-09-15" }],
    schedules: [{ id: "sch-1", examId: "exam-1", sectionId: "sec-lkg-a", status: "completed", startDate: "2026-09-15", endDate: "2026-09-15" }],
    papers: [paper],
    marks: [stored],
  })

  const same = planResultImport([row({ maxMarks: null, passMarks: null })], base, { examName: "Quarterly" })
  assert.equal(same.summary.unchanged, 1)
  assert.equal(same.summary.updates, 0)
  assert.equal(same.exam.reusing, true)
  assert.equal(same.exam.creating, false)

  const blocked = planResultImport([row({ marks: 10, maxMarks: null, passMarks: null })], base, { examName: "Quarterly" })
  assert.equal(blocked.summary.updates, 0)
  assert.match(blocked.skipped[0].message, /already stored/)

  const replaced = planResultImport(
    [row({ marks: 10, maxMarks: null, passMarks: null, overwrite: true })],
    base,
    { examName: "Quarterly" },
  )
  assert.equal(replaced.summary.updates, 1)
  assert.equal(replaced.summary.ready, 0)
  assert.equal(replaced.updates[0].examMarkId, "mark-1")
  assert.equal(replaced.updates[0].marksObtained, 10)
  assert.equal(replaced.updates[0].expectedMarksObtained, 18)
  assert.equal(replaced.sample[0].action, "replace")
  assert.equal(replaced.shell.createExam, false)
})

test("two disagreeing rows for one student and subject are both skipped", () => {
  const plan = planResultImport(
    [row({ row: 2, marks: 10 }), row({ row: 3, marks: 12, overwrite: true })],
    catalog(),
    CHOICES,
  )
  assert.equal(plan.summary.ready, 0)
  assert.equal(plan.summary.updates, 0)
  assert.match(plan.skipped[0].message, /different marks/)
  assert.match(plan.skipped[1].message, /different marks/)
})

test("an existing paper keeps its max and pass", () => {
  const paper = {
    id: "paper-1",
    scheduleId: "sch-1",
    sectionSubjectId: "ss-eng",
    maxMarks: 20,
    passMarks: 8,
    breakupTemplate: null,
  }
  const base = catalog({
    exams: [{ id: "exam-1", name: "Quarterly", examType: "half_yearly", status: "draft", startDate: "2026-09-15", endDate: "2026-09-15" }],
    schedules: [{ id: "sch-1", examId: "exam-1", sectionId: "sec-lkg-a", status: "completed" }],
    papers: [paper],
  })
  const blank = planResultImport([row({ maxMarks: null, passMarks: null })], base, { examName: "Quarterly" })
  assert.equal(blank.summary.ready, 1)
  assert.equal(blank.marks[0].maxMarks, 20)
  assert.equal(blank.shell.papers[0].create, false)
  assert.equal(blank.exam.status, "draft")

  const clash = planResultImport([row({ maxMarks: 100, passMarks: 8 })], base, { examName: "Quarterly" })
  assert.match(clash.skipped[0].message, /20 on the paper and 100/)
  assert.equal(clash.shell.papers.length, 0)
})

test("a new paper requires an agreed max and a pass from 1 through that max", () => {
  const missingPass = planResultImport([row({ passMarks: null })], catalog(), CHOICES)
  assert.match(missingPass.skipped[0].message, /Add pass marks/)
  assert.equal(missingPass.shell.createExam, false)

  const zeroPass = planResultImport([row({ passMarks: 0 })], catalog(), CHOICES)
  assert.match(zeroPass.skipped[0].message, /from 1 to 20/)

  const agreed = planResultImport(
    [row({ row: 2, maxMarks: 20, passMarks: 8 }), row({ row: 3, rollNumber: "2", maxMarks: null, passMarks: null })],
    catalog({
      students: [student(), student({ enrollmentId: "enr-2", fullName: "Diya", rollNumber: "2" })],
    }),
    CHOICES,
  )
  assert.equal(agreed.summary.ready, 2)
  assert.equal(agreed.summary.papersToCreate, 1)
  assert.equal(agreed.shell.papers[0].maxMarks, 20)
  assert.equal(agreed.shell.papers[0].passMarks, 8)
})

test("two schedules for one section skip that section", () => {
  const plan = planResultImport([row({ maxMarks: null, passMarks: null })], catalog({
    exams: [{ id: "exam-1", name: "Quarterly", examType: "quarterly", status: "completed", startDate: "2026-09-15", endDate: "2026-09-15" }],
    schedules: [
      { id: "sch-1", examId: "exam-1", sectionId: "sec-lkg-a", status: "completed" },
      { id: "sch-2", examId: "exam-1", sectionId: "sec-lkg-a", status: "pending" },
    ],
  }), { examName: "Quarterly" })
  assert.match(plan.skipped[0].message, /More than one schedule/)
  assert.equal(plan.marks.length, 0)
})

test("a cancelled exam is a file error and a topic template is skipped", () => {
  const cancelled = planResultImport([row()], catalog({
    exams: [{ id: "exam-1", name: "Quarterly", examType: "quarterly", status: "cancelled", startDate: "2026-09-15", endDate: "2026-09-15" }],
  }), CHOICES)
  assert.equal(cancelled.fileError, "Choose an exam that is still in use.")
  assert.equal(cancelled.marks.length, 0)

  const topic = planResultImport([row({ maxMarks: null, passMarks: null, overwrite: true })], catalog({
    exams: [{ id: "exam-1", name: "Quarterly", examType: "quarterly", status: "completed", startDate: "2026-09-15", endDate: "2026-09-15" }],
    schedules: [{ id: "sch-1", examId: "exam-1", sectionId: "sec-lkg-a", status: "completed" }],
    papers: [{
      id: "paper-1",
      scheduleId: "sch-1",
      sectionSubjectId: "ss-eng",
      maxMarks: 20,
      passMarks: 8,
      breakupTemplate: [{ title: "Chapter 1", maxMarks: 20 }],
    }],
  }), { examName: "Quarterly" })
  assert.match(topic.skipped[0].message, /topic marks/)
  assert.equal(topic.summary.updates, 0)
})

test("the exam date must sit inside the Asia/Kolkata year", () => {
  const early = planResultImport([row()], catalog(), { ...CHOICES, examDate: "2026-06-11" })
  assert.equal(early.fileError, "Choose an exam date inside this academic year.")
  const last = planResultImport([row()], catalog(), { ...CHOICES, examDate: "2027-03-22" })
  assert.equal(last.fileError, null)
  assert.equal(last.shell.startDate, "2027-03-22")
  const missingType = planResultImport([row()], catalog(), { examName: "Quarterly", examDate: "2026-09-15" })
  assert.equal(missingType.fileError, "Choose an exam type.")
})

test("preview counts marks against the section subject list", () => {
  const plan = planResultImport([row()], catalog({
    sectionSubjects: [
      subject(),
      subject({ id: "ss-math", subjectName: "Maths" }),
      subject({ id: "ss-tel", subjectName: "Telugu" }),
    ],
  }), CHOICES)
  assert.equal(plan.sections[0].sectionSubjectCount, 3)
  assert.equal(plan.sections[0].subjectsInFile, 1)
  assert.equal(plan.sections[0].marksAfterConfirm, 1)
})

test("planner module stays free of prisma, xlsx, and react", () => {
  const source = readFileSync(new URL("./result-import-plan.js", import.meta.url), "utf8")
  assert.doesNotMatch(source, /prisma|xlsx|react/i)
})
