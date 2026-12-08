import { gradeMatchKeys, labelsShareKey, sectionMatchKeys } from "../timetable/import-format.js"
import { applyStudentFeeDiscount, computeBalance, computeFeeTotals, money } from "../backend/modules/fees/fee-totals.js"

export const OPENING_PAYMENT_REMARK = "Brought forward"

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

function termKey(name) {
  return text(name).toLowerCase()
}

function rupees(amount) {
  return `₹${money(amount).toLocaleString("en-IN")}`
}

function classLabel(student) {
  return [student.gradeName, student.sectionName].filter(Boolean).join(" ")
}

function dueYmd(term) {
  const value = term?.dueDate
  if (!value) return ""
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10)
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${date.getFullYear()}-${month}-${day}`
}

export function openingTransactionId(enrollmentId, termName) {
  const term = termKey(termName).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "term"
  return `opening:${enrollmentId}:${term}`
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
  const found = students.filter(
    (student) =>
      labelsShareKey(student.gradeName, row.grade, gradeMatchKeys) &&
      labelsShareKey(student.sectionName, row.section, sectionMatchKeys) &&
      rollKey(student.rollNumber) === rollKey(row.rollNumber),
  )
  const label = `${text(row.grade)} ${text(row.section)}`.trim()
  if (found.length === 0) return { error: `No student with roll ${text(row.rollNumber)} in ${label} is in this year.` }
  if (found.length > 1) return { error: `More than one student in ${label} has roll ${text(row.rollNumber)}.` }
  return { student: found[0] }
}

function findTerm(terms, name) {
  const key = termKey(name)
  const matches = (terms || []).filter((term) => termKey(term.name) === key)
  if (matches.length === 1) return { term: matches[0] }
  if (matches.length === 0) return { error: `Term "${text(name)}" is not on this student's section fee.` }
  return { error: `More than one term is named ${text(name)} on this section.` }
}

function sortTerms(terms) {
  return [...(terms || [])].sort((left, right) => {
    const byDue = dueYmd(left).localeCompare(dueYmd(right))
    if (byDue !== 0) return byDue
    return (left.sortOrder || 0) - (right.sortOrder || 0)
  })
}

function paidOnTerm(payments, termId) {
  return computeFeeTotals((payments || []).filter((payment) => payment.termId === termId)).netPaid
}

/**
 * Pour a paid-so-far amount into terms from the oldest due date.
 * Each term takes up to its equal share. The last term keeps any remainder.
 */
export function splitOpeningAmount({ amount, negotiated, terms, payments }) {
  const ordered = sortTerms(terms)
  if (!ordered.length) return { error: "This section has no terms. Add terms on the section fee first." }
  const share = money(money(negotiated) / ordered.length)
  let left = money(amount)
  const slices = []
  for (let index = 0; index < ordered.length; index += 1) {
    if (left <= 0) break
    const term = ordered[index]
    const room = money(Math.max(0, share - paidOnTerm(payments, term.id)))
    const last = index === ordered.length - 1
    if (!last && room <= 0) continue
    const take = money(last ? left : Math.min(left, room))
    if (take <= 0) continue
    slices.push({ term, amount: take })
    left = money(left - take)
  }
  if (left > 0) return { error: "This section has no terms. Add terms on the section fee first." }
  return { slices }
}

function rowProblems(row) {
  return [row.amountError, row.concessionError, row.paidOnError, row.modeError].filter(Boolean)
}

function isTransportHead(head) {
  if (head?.code === "transport") return true
  return /^(transportation|transport)$/i.test(text(head?.name))
}

function isHostelHead(head) {
  if (head?.code === "hostel") return true
  return /^(hostel|hostel fee)$/i.test(text(head?.name))
}

/** The fee a student keeps while they are still on the section default. */
export function sectionDefaultFee({ heads = [], transport = null, hostel = null } = {}) {
  const list = []
  for (const head of heads) {
    if (!head?.feeHeadId) continue
    if (isTransportHead(head) || isHostelHead(head)) continue
    list.push({ feeHeadId: head.feeHeadId, amount: money(head.amount) })
  }
  if (transport?.optedIn && transport.feeHeadId) {
    list.push({ feeHeadId: transport.feeHeadId, amount: money(transport.amount) })
  }
  if (hostel?.optedIn && hostel.feeHeadId) {
    list.push({ feeHeadId: hostel.feeHeadId, amount: money(hostel.amount) })
  }
  const totalActualFee = money(list.reduce((sum, head) => sum + head.amount, 0))
  if (!list.length || totalActualFee <= 0) return null
  return { totalActualFee, heads: list }
}

function resolveFee(student) {
  if (student.studentFee?.id) return student.studentFee
  const fallback = student.sectionDefault
  if (!fallback?.heads?.length || money(fallback.totalActualFee) <= 0) return null
  return {
    id: `default:${student.enrollmentId}`,
    totalActualFee: money(fallback.totalActualFee),
    totalNegotiatedFee: money(fallback.totalActualFee),
    discountType: null,
    discountValue: 0,
    payments: [],
    fromSectionDefault: true,
  }
}

function netPaid(payments) {
  return computeFeeTotals(payments || []).netPaid
}

function summarize(plan, rowCount) {
  plan.summary = {
    rows: rowCount,
    ready: plan.payments.length,
    skipped: plan.skipped.length,
    unchanged: plan.unchanged.length,
    concessions: plan.concessions.length,
    amount: money(plan.payments.reduce((sum, payment) => sum + payment.amount, 0)),
    writes: plan.payments.length + plan.concessions.length,
    defaults: plan.defaults.length,
  }
  return plan
}

export function planOpeningPayments(rows, catalog) {
  const students = Array.isArray(catalog?.students) ? catalog.students : []
  const used = new Set()
  for (const id of catalog?.transactionIds || []) {
    const key = text(id).toLowerCase()
    if (key) used.add(key)
  }
  for (const student of students) {
    for (const payment of student.studentFee?.payments || []) {
      const key = text(payment.transactionId).toLowerCase()
      if (key) used.add(key)
    }
  }
  const createdThisFile = new Set()
  const plan = { payments: [], concessions: [], skipped: [], unchanged: [], defaults: [] }
  const groups = new Map()

  for (const row of rows || []) {
    const problems = rowProblems(row)
    if (problems.length) {
      plan.skipped.push({ row: row.row, message: problems[0] })
      continue
    }
    const matched = matchStudent(students, row)
    if (matched.error) {
      plan.skipped.push({ row: row.row, message: matched.error })
      continue
    }
    if (!groups.has(matched.student.enrollmentId)) {
      groups.set(matched.student.enrollmentId, { student: matched.student, rows: [] })
    }
    groups.get(matched.student.enrollmentId).rows.push(row)
  }

  for (const group of groups.values()) {
    planStudent(group, plan, used, createdThisFile)
  }

  return summarize(plan, (rows || []).length)
}

function planStudent(group, plan, used, createdThisFile) {
  const { student, rows } = group
  const fee = resolveFee(student)
  if (!fee?.id) {
    const where = classLabel(student)
    for (const row of rows) {
      plan.skipped.push({
        row: row.row,
        message: `Add a section fee for ${where || student.fullName} before importing payments.`,
      })
    }
    return
  }
  const paymentCount = plan.payments.length
  const concessionCount = plan.concessions.length

  const concessions = rows.filter((row) => row.concession != null)
  const amounts = [...new Set(concessions.map((row) => money(row.concession)))]
  if (amounts.length > 1) {
    for (const row of rows) {
      plan.skipped.push({ row: row.row, message: `Concession amounts do not agree for ${student.fullName}.` })
    }
    return
  }

  const payments = (fee.payments || []).map((payment) => ({
    status: payment.status || "paid",
    amountPaid: money(payment.amountPaid),
    termId: payment.termId || null,
    transactionId: payment.transactionId || "",
    refunds: (payment.refunds || []).map((refund) => ({ amount: money(refund.amount) })),
  }))
  let negotiated = money(fee.totalNegotiatedFee)
  const concessionAmount = amounts[0]
  if (concessionAmount != null) {
    const actual = money(fee.totalActualFee)
    if (concessionAmount > actual) {
      for (const row of rows) {
        plan.skipped.push({ row: row.row, message: `Concession for ${student.fullName} is higher than the fee.` })
      }
      return
    }
    const sameFixed = fee.discountType === "fixed" && money(fee.discountValue) === concessionAmount
    if (!sameFixed && (fee.discountType || money(fee.discountValue) > 0)) {
      for (const row of rows) {
        plan.skipped.push({
          row: row.row,
          message: `${student.fullName} already has a different concession.`,
        })
      }
      return
    }
    if (sameFixed) {
      negotiated = money(fee.totalNegotiatedFee)
    } else {
      const applied = applyStudentFeeDiscount({
        totalActualFee: actual,
        discountType: "fixed",
        discountValue: concessionAmount,
      })
      if (applied.totalNegotiatedFee < netPaid(payments)) {
        for (const row of rows) {
          plan.skipped.push({
            row: row.row,
            message: `Concession for ${student.fullName} leaves the fee below what is already paid.`,
          })
        }
        return
      }
      negotiated = applied.totalNegotiatedFee
      const reason = concessions.map((row) => text(row.reason)).find(Boolean) || ""
      plan.concessions.push({
        row: concessions[0].row,
        studentFeeId: fee.id,
        enrollmentId: student.enrollmentId,
        studentName: student.fullName,
        discountValue: concessionAmount,
        discountReason: reason,
        totalActualFee: actual,
        totalNegotiatedFee: negotiated,
      })
    }
  }

  for (const row of rows) {
    if (row.amount == null) continue
    const balance = computeBalance(negotiated, payments)
    if (row.amount > balance) {
      plan.skipped.push({
        row: row.row,
        message: `Amount for ${student.fullName} is above the open balance of ${rupees(balance)}.`,
      })
      continue
    }
    if (text(row.term)) {
      const found = findTerm(student.terms, row.term)
      if (found.error) {
        plan.skipped.push({ row: row.row, message: found.error })
        continue
      }
      const paidOn = row.paidOn || dueYmd(found.term)
      if (!paidOn) {
        plan.skipped.push({ row: row.row, message: `Add a paid_on date for ${found.term.name}.` })
        continue
      }
      const claimed = claimTransaction({
        used,
        createdThisFile,
        receipt: row.receipt,
        enrollmentId: student.enrollmentId,
        termName: found.term.name,
      })
      if (claimed.unchanged) {
        plan.unchanged.push({ row: row.row, message: `This payment for ${student.fullName} was already imported.` })
        continue
      }
      if (claimed.error) {
        plan.skipped.push({ row: row.row, message: claimed.error })
        continue
      }
      pushPayment(plan, payments, {
        row,
        student,
        fee,
        term: found.term,
        amount: row.amount,
        paidOn,
        mode: row.mode || "other",
        transactionId: claimed.id,
      })
      continue
    }

    const split = splitOpeningAmount({
      amount: row.amount,
      negotiated,
      terms: student.terms,
      payments,
    })
    if (split.error) {
      plan.skipped.push({ row: row.row, message: split.error })
      continue
    }
    const claimedSlices = []
    let blocked = null
    for (const slice of split.slices) {
      const claimed = claimTransaction({
        used,
        createdThisFile,
        receipt: claimedSlices.length === 0 ? row.receipt : "",
        enrollmentId: student.enrollmentId,
        termName: slice.term.name,
        reserve: false,
      })
      if (claimed.unchanged || claimed.error) {
        blocked = claimed.unchanged
          ? { unchanged: true, message: `This payment for ${student.fullName} was already imported.` }
          : { error: claimed.error }
        break
      }
      const paidOn = row.paidOn || dueYmd(slice.term)
      if (!paidOn) {
        blocked = { error: `Add a paid_on date for ${slice.term.name}.` }
        break
      }
      claimedSlices.push({ ...slice, paidOn, transactionId: claimed.id })
    }
    if (blocked) {
      if (blocked.unchanged) plan.unchanged.push({ row: row.row, message: blocked.message })
      else plan.skipped.push({ row: row.row, message: blocked.error })
      continue
    }
    for (const slice of claimedSlices) {
      const key = slice.transactionId.toLowerCase()
      used.add(key)
      createdThisFile.add(key)
      pushPayment(plan, payments, {
        row,
        student,
        fee,
        term: slice.term,
        amount: slice.amount,
        paidOn: slice.paidOn,
        mode: row.mode || "other",
        transactionId: slice.transactionId,
      })
    }
  }

  if (
    fee.fromSectionDefault &&
    (plan.payments.length > paymentCount || plan.concessions.length > concessionCount)
  ) {
    plan.defaults.push({
      enrollmentId: student.enrollmentId,
      totalActualFee: money(fee.totalActualFee),
      heads: student.sectionDefault.heads,
    })
  }
}

function claimTransaction({ used, createdThisFile, receipt, enrollmentId, termName, reserve = true }) {
  const id = text(receipt) || openingTransactionId(enrollmentId, termName)
  if (text(receipt).length > 80) return { error: "Receipt number is too long." }
  const key = id.toLowerCase()
  if (used.has(key)) {
    if (!text(receipt) && createdThisFile.has(key)) {
      return { error: `Add a receipt number to record another payment for ${text(termName)}.` }
    }
    if (text(receipt)) return { error: `Receipt ${text(receipt)} is already used.` }
    return { unchanged: true }
  }
  if (reserve) {
    used.add(key)
    createdThisFile.add(key)
  }
  return { id }
}

function pushPayment(plan, payments, input) {
  plan.payments.push({
    row: input.row.row,
    studentFeeId: input.fee.id,
    enrollmentId: input.student.enrollmentId,
    studentName: input.student.fullName,
    termId: input.term.id,
    termName: input.term.name,
    amount: money(input.amount),
    paidOn: input.paidOn,
    paymentMethod: input.mode,
    transactionId: input.transactionId,
  })
  payments.push({
    status: "paid",
    amountPaid: money(input.amount),
    termId: input.term.id,
    transactionId: input.transactionId,
    refunds: [],
  })
}

export function openingPaymentView(plan, academicYear) {
  return {
    academicYear: academicYear ? { id: academicYear.id, name: academicYear.name } : null,
    summary: plan.summary,
    skipped: plan.skipped.map((item) => ({ row: item.row, message: item.message })),
    skippedCount: plan.skipped.length,
    unchanged: plan.unchanged.map((item) => ({ row: item.row, message: item.message })),
    payments: plan.payments.map((payment) => ({
      row: payment.row,
      studentName: payment.studentName,
      termName: payment.termName,
      amount: payment.amount,
      paidOn: payment.paidOn,
      paymentMethod: payment.paymentMethod,
      receipt: String(payment.transactionId || "").startsWith("opening:") ? "" : payment.transactionId,
    })),
    concessions: plan.concessions.map((concession) => ({
      studentName: concession.studentName,
      amount: concession.discountValue,
      reason: concession.discountReason || "",
    })),
  }
}
