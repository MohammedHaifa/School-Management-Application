import assert from "node:assert/strict"
import test from "node:test"
import { parsePaidOn, rowsFromMatrix, templateAsRows } from "./opening-payment-format.js"
import { openingTransactionId, planOpeningPayments, sectionDefaultFee, splitOpeningAmount } from "./opening-payment-plan.js"

function moneyRound(amount) {
  return Math.round(amount * 100) / 100
}

function student(overrides = {}) {
  return {
    enrollmentId: "enr-1",
    admissionNumber: "VPS-24018",
    fullName: "Aanya Kapoor",
    gradeName: "Grade 4",
    sectionName: "A",
    rollNumber: "12",
    terms: [
      { id: "t1", name: "Term 1", dueDate: "2025-06-10", sortOrder: 1 },
      { id: "t2", name: "Term 2", dueDate: "2025-09-10", sortOrder: 2 },
      { id: "t3", name: "Term 3", dueDate: "2025-12-10", sortOrder: 3 },
    ],
    studentFee: {
      id: "fee-1",
      totalActualFee: 30000,
      totalNegotiatedFee: 30000,
      discountType: null,
      discountValue: 0,
      payments: [],
    },
    ...overrides,
  }
}

function paymentRow(overrides = {}) {
  return {
    row: 2,
    admissionNumber: "VPS-24018",
    grade: "",
    section: "",
    rollNumber: "",
    term: "Term 1",
    receipt: "",
    reason: "",
    amount: 10000,
    amountError: "",
    concession: null,
    concessionError: "",
    paidOn: "2025-06-10",
    paidOnError: "",
    mode: "cash",
    modeError: "",
    ...overrides,
  }
}

test("the opening payment template reads term rows, class rows, and a paid-so-far row", () => {
  const parsed = templateAsRows()
  assert.equal(parsed.fileError, null)
  assert.equal(parsed.rows.length, 3)
  assert.equal(parsed.rows[0].admissionNumber, "VPS-24018")
  assert.equal(parsed.rows[0].term, "Term 1")
  assert.equal(parsed.rows[0].amount, 10000)
  assert.equal(parsed.rows[1].admissionNumber, "")
  assert.equal(parsed.rows[1].rollNumber, "12")
  assert.equal(parsed.rows[1].concession, 2000)
  assert.equal(parsed.rows[2].term, "")
  assert.equal(parsed.rows[2].amount, 15000)
})

test("paid on accepts a calendar date and an excel serial", () => {
  assert.equal(parsePaidOn("10/06/2025").date, "2025-06-10")
  assert.equal(parsePaidOn("2025-06-10").date, "2025-06-10")
  const serial = (Date.UTC(2025, 5, 10) - Date.UTC(1899, 11, 30)) / 86400000
  assert.equal(parsePaidOn(serial).date, "2025-06-10")
})

test("aliases and rupee amounts are accepted", () => {
  const parsed = rowsFromMatrix([
    ["Admission No", "Amount", "Term", "Paid On", "Mode"],
    ["VPS-1", "₹10,000", "Term 1", "10-06-2025", "UPI"],
  ])
  assert.equal(parsed.fileError, null)
  assert.equal(parsed.rows[0].amount, 10000)
  assert.equal(parsed.rows[0].mode, "upi")
  assert.equal(parsed.rows[0].paidOn, "2025-06-10")
})

test("a term-wise file records each term and leaves the later term open", () => {
  const plan = planOpeningPayments(
    [
      paymentRow({ row: 2, term: "Term 1", amount: 10000, receipt: "R-101" }),
      paymentRow({ row: 3, term: "Term 2", amount: 10000, paidOn: "2025-09-08", receipt: "R-240", mode: "upi" }),
    ],
    { students: [student()] },
  )
  assert.equal(plan.summary.ready, 2)
  assert.equal(plan.summary.amount, 20000)
  assert.deepEqual(
    plan.payments.map((payment) => [payment.termName, payment.amount, payment.transactionId]),
    [
      ["Term 1", 10000, "R-101"],
      ["Term 2", 10000, "R-240"],
    ],
  )
})

test("a blank term fills the oldest terms up to each share", () => {
  const person = student()
  const split = splitOpeningAmount({ amount: 15000, negotiated: 30000, terms: person.terms, payments: [] })
  assert.deepEqual(
    split.slices.map((slice) => [slice.term.name, slice.amount]),
    [
      ["Term 1", 10000],
      ["Term 2", 5000],
    ],
  )

  const plan = planOpeningPayments([paymentRow({ term: "", amount: 15000, paidOn: "2025-08-01" })], {
    students: [person],
  })
  assert.equal(plan.summary.ready, 2)
  assert.equal(plan.payments[0].termId, "t1")
  assert.equal(plan.payments[0].amount, 10000)
  assert.equal(plan.payments[1].amount, 5000)
  assert.equal(plan.payments[0].paidOn, "2025-08-01")
})

test("a blank paid_on date uses the term due date", () => {
  const plan = planOpeningPayments([paymentRow({ paidOn: "" })], { students: [student()] })
  assert.equal(plan.payments[0].paidOn, "2025-06-10")
  assert.equal(plan.payments[0].transactionId, openingTransactionId("enr-1", "Term 1"))
})

test("grade, section, and roll identify a student who has no admission number", () => {
  const plan = planOpeningPayments(
    [paymentRow({ admissionNumber: "", grade: "4", section: "A", rollNumber: "012" })],
    { students: [student({ admissionNumber: "" })] },
  )
  assert.equal(plan.summary.ready, 1)
  assert.equal(plan.payments[0].studentName, "Aanya Kapoor")
})

test("an admission number that points at a different class is skipped", () => {
  const plan = planOpeningPayments(
    [paymentRow({ grade: "Grade 5", section: "B", rollNumber: "8" })],
    { students: [student()] },
  )
  assert.equal(plan.summary.ready, 0)
  assert.match(plan.skipped[0].message, /belongs to Aanya Kapoor/)
})

test("two students with the same roll are skipped", () => {
  const plan = planOpeningPayments(
    [paymentRow({ admissionNumber: "", grade: "Grade 4", section: "A", rollNumber: "12" })],
    {
      students: [
        student({ admissionNumber: "", enrollmentId: "enr-1" }),
        student({ admissionNumber: "", enrollmentId: "enr-2", fullName: "Rahul", studentFee: { ...student().studentFee, id: "fee-2" } }),
      ],
    },
  )
  assert.match(plan.skipped[0].message, /More than one student/)
})

test("a second payment for the same term needs its own receipt", () => {
  const plan = planOpeningPayments(
    [paymentRow({ row: 2, amount: 4000 }), paymentRow({ row: 3, amount: 4000 })],
    { students: [student()] },
  )
  assert.equal(plan.summary.ready, 1)
  assert.match(plan.skipped[0].message, /receipt number/)
})

test("a payment that was already imported is left unchanged", () => {
  const openingId = openingTransactionId("enr-1", "Term 1")
  const plan = planOpeningPayments([paymentRow()], {
    students: [
      student({
        studentFee: {
          ...student().studentFee,
          payments: [{ transactionId: openingId, termId: "t1", amountPaid: 10000, status: "paid", refunds: [] }],
        },
      }),
    ],
  })
  assert.equal(plan.summary.ready, 0)
  assert.equal(plan.summary.unchanged, 1)
})

test("a concession is applied before the open balance is checked", () => {
  const plan = planOpeningPayments(
    [paymentRow({ amount: 28000, concession: 2000, reason: "Sibling", term: "" })],
    { students: [student()] },
  )
  assert.equal(plan.summary.concessions, 1)
  assert.equal(plan.concessions[0].totalNegotiatedFee, 28000)
  assert.equal(plan.summary.amount, 28000)
  assert.equal(plan.summary.skipped, 0)

  const over = planOpeningPayments([paymentRow({ amount: 29000, concession: 2000, term: "Term 1" })], {
    students: [student()],
  })
  assert.equal(over.summary.ready, 0)
  assert.match(over.skipped[0].message, /open balance/)
})

test("concession amounts that disagree skip the student", () => {
  const plan = planOpeningPayments(
    [
      paymentRow({ row: 2, concession: 2000, amount: 1000 }),
      paymentRow({ row: 3, term: "Term 2", concession: 3000, amount: 1000, receipt: "R-2" }),
    ],
    { students: [student()] },
  )
  assert.equal(plan.summary.ready, 0)
  assert.equal(plan.summary.concessions, 0)
  assert.match(plan.skipped[0].message, /do not agree/)
})

test("an unknown term and a missing fee are skipped", () => {
  const unknown = planOpeningPayments([paymentRow({ term: "Half yearly" })], { students: [student()] })
  assert.match(unknown.skipped[0].message, /not on this student's section fee/)

  const missing = planOpeningPayments([paymentRow()], { students: [student({ studentFee: null })] })
  assert.match(missing.skipped[0].message, /Add a section fee/)
})

test("a student on the section default can be paid without a custom fee", () => {
  const plan = planOpeningPayments([paymentRow()], {
    students: [
      student({
        studentFee: null,
        sectionDefault: {
          totalActualFee: 25500,
          heads: [
            { feeHeadId: "tuition", amount: 13000 },
            { feeHeadId: "transport", amount: 12500 },
          ],
        },
      }),
    ],
  })
  assert.equal(plan.summary.ready, 1)
  assert.equal(plan.summary.defaults, 1)
  assert.equal(plan.payments[0].studentFeeId, "default:enr-1")
  assert.equal(plan.payments[0].amount, 10000)
})

test("the section default keeps tuition and adds transport only when the student opted in", () => {
  const heads = [
    { feeHeadId: "tuition", amount: 13000, name: "Tution Fee" },
    { feeHeadId: "section-transport", amount: 1000, code: "transport", name: "Transportation" },
  ]
  const opted = sectionDefaultFee({
    heads,
    transport: { optedIn: true, feeHeadId: "transport", amount: 12500 },
  })
  assert.equal(opted.totalActualFee, 25500)
  assert.deepEqual(
    opted.heads.map((head) => head.feeHeadId),
    ["tuition", "transport"],
  )

  const stayed = sectionDefaultFee({
    heads,
    transport: { optedIn: false, feeHeadId: "transport", amount: 12500 },
  })
  assert.equal(stayed.totalActualFee, 13000)
  assert.deepEqual(stayed.heads.map((head) => head.feeHeadId), ["tuition"])
})

test("the first concession reason is kept when later rows disagree", () => {
  const plan = planOpeningPayments(
    [
      paymentRow({ row: 2, concession: 2000, reason: "", amount: 1000 }),
      paymentRow({ row: 3, term: "Term 2", concession: 2000, reason: "Sibling", amount: 1000, receipt: "R-2" }),
    ],
    { students: [student()] },
  )
  assert.equal(plan.summary.ready, 2)
  assert.equal(plan.concessions[0].discountReason, "Sibling")
  assert.equal(plan.concessions[0].totalNegotiatedFee, 28000)
})

test("the last term absorbs leftover paise", () => {
  const split = splitOpeningAmount({ amount: 28000, negotiated: 28000, terms: student().terms, payments: [] })
  const total = split.slices.reduce((sum, slice) => sum + slice.amount, 0)
  assert.equal(moneyRound(total), 28000)
  assert.equal(split.slices[2].amount, 9333.34)
})

test("a percent amount is rejected", () => {
  const parsed = rowsFromMatrix([
    ["admission_number", "amount_paid", "concession"],
    ["VPS-1", "1000", "10%"],
  ])
  assert.match(parsed.rows[0].concessionError, /rupees/)
})

test("a file without the header is rejected", () => {
  const parsed = rowsFromMatrix([
    ["Name", "Money"],
    ["Aanya", "10000"],
  ])
  assert.match(parsed.fileError, /header row/)
})
