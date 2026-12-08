import assert from "node:assert/strict"
import test from "node:test"
import { PDFDocument } from "pdf-lib"
import { buildClassTimetablePdf } from "./pdf-academic.js"
import { normalizeLetterhead } from "./letterhead.js"

test("class timetable pdf draws a landscape week grid", async () => {
  const bytes = await buildClassTimetablePdf({
    school: {
      schoolName: "Radha School of Learning",
      caption: "Weekly teaching grid",
      contactAddress: { city: "Hyderabad" },
      contactPhone: "9000000000",
      contactEmail: "office@school.test",
      logo: null,
    },
    letterhead: normalizeLetterhead({ showLogo: false, showSignatures: false }),
    sectionName: "Grade 7 - A",
    academicYearName: "2026-2027",
    periods: [
      { id: "p1", name: "P1", type: "class", startTime: 510, endTime: 555, sortOrder: 0 },
      { id: "p2", name: "P2", type: "class", startTime: 555, endTime: 600, sortOrder: 1 },
      { id: "br", name: "Break", type: "break", startTime: 600, endTime: 615, sortOrder: 2 },
      { id: "p3", name: "P3", type: "class", startTime: 615, endTime: 660, sortOrder: 3 },
      { id: "ln", name: "Lunch", type: "lunch", startTime: 660, endTime: 700, sortOrder: 4 },
      { id: "p4", name: "P4", type: "class", startTime: 700, endTime: 745, sortOrder: 5 },
      { id: "p5", name: "P5", type: "sports", startTime: 745, endTime: 790, sortOrder: 6 },
    ],
    entries: [
      {
        periodId: "p1",
        dayOfWeek: 0,
        room: "Room 12",
        sectionSubject: { subject: { subjectName: "Mathematics" } },
        teacherAssignment: { teacher: { fullName: "Priya Sharma" } },
      },
      {
        periodId: "p2",
        dayOfWeek: 0,
        room: null,
        sectionSubject: { subject: { subjectName: "English" } },
        teacherAssignment: { teacher: { fullName: "Ravi Kumar" } },
      },
      {
        periodId: "p1",
        dayOfWeek: 1,
        sectionSubject: { subject: { subjectName: "Science" } },
        teacherAssignment: { teacher: { fullName: "Anita Rao" } },
      },
    ],
  })

  const pdf = await PDFDocument.load(bytes)
  assert.equal(pdf.getPageCount(), 1)
  const page = pdf.getPage(0)
  const { width, height } = page.getSize()
  assert.ok(width > height, "timetable pdf is landscape")
  assert.ok(bytes.length > 2000)
})
