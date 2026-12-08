import * as XLSX from "xlsx"
import { prisma } from "../../lib/prisma.js"
import { money } from "./fee-totals.js"
import { rowsFromMatrix } from "../../../fees/opening-payment-format.js"
import {
  OPENING_PAYMENT_REMARK,
  openingPaymentView,
  planOpeningPayments,
  sectionDefaultFee,
} from "../../../fees/opening-payment-plan.js"
import { resolveTransportPricingForEnrollments } from "../transportation/transport-fee.service.js"
import { resolveHostelPricingForEnrollments } from "../hostel/hostel-fee.service.js"
import { BOOKS, ensureCategory, postPair, settlementBook } from "../accounts/ledger-posting.js"

export async function importOpeningPayments(buffer, tenantId, academicYearId, { preview = false, userId = null } = {}) {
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
    select: { id: true, name: true, status: true },
  })
  if (!academicYear) return { fileError: "Academic year not found." }
  if (academicYear.status !== "active") {
    return { fileError: "Choose the active academic year before importing payments." }
  }

  const catalog = await loadCatalog(tenantId, academicYearId)
  const plan = planOpeningPayments(parsed.rows, catalog)
  if (!preview && plan.summary.writes > 0) {
    const failures = await applyOpeningPlan(plan, tenantId, userId)
    if (failures.length) {
      for (const failure of failures) plan.skipped.push(failure)
      plan.payments = plan.payments.filter((payment) => !failures.some((failure) => failure.studentFeeId === payment.studentFeeId))
      plan.concessions = plan.concessions.filter(
        (concession) => !failures.some((failure) => failure.studentFeeId === concession.studentFeeId),
      )
      plan.defaults = (plan.defaults || []).filter(
        (row) => !failures.some((failure) => failure.studentFeeId === `default:${row.enrollmentId}`),
      )
      plan.summary = {
        ...plan.summary,
        ready: plan.payments.length,
        skipped: plan.skipped.length,
        concessions: plan.concessions.length,
        amount: money(plan.payments.reduce((sum, payment) => sum + payment.amount, 0)),
        writes: plan.payments.length + plan.concessions.length,
        defaults: plan.defaults.length,
      }
    }
  }
  return openingPaymentView(plan, academicYear)
}

async function loadCatalog(tenantId, academicYearId) {
  const [enrollments, receipts] = await Promise.all([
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
        schoolTransportOptedIn: true,
        hostelOptedIn: true,
        grade: { select: { gradeName: true } },
        section: {
          select: {
            sectionName: true,
            sectionFees: {
              where: { academicYearId },
              select: {
                terms: { select: { id: true, name: true, dueDate: true, sortOrder: true } },
                feeHeads: {
                  select: {
                    feeHeadId: true,
                    amount: true,
                    feeHead: { select: { name: true, code: true } },
                  },
                },
              },
            },
          },
        },
        student: { select: { firstName: true, lastName: true, admissionNumber: true } },
        studentFee: {
          select: {
            id: true,
            totalActualFee: true,
            totalNegotiatedFee: true,
            discountType: true,
            discountValue: true,
            payments: {
              select: {
                transactionId: true,
                termId: true,
                amountPaid: true,
                status: true,
                refunds: { select: { amount: true } },
              },
            },
          },
        },
      },
    }),
    prisma.feePayment.findMany({
      where: { tenantId, transactionId: { not: null } },
      select: { transactionId: true },
    }),
  ])

  const needsDefault = enrollments.filter((enrollment) => !enrollment.studentFee)
  const transportIds = needsDefault.filter((enrollment) => enrollment.schoolTransportOptedIn).map((enrollment) => enrollment.id)
  const hostelIds = needsDefault.filter((enrollment) => enrollment.hostelOptedIn).map((enrollment) => enrollment.id)
  const [transportHead, hostelHead, transportPricing, hostelPricing] = await Promise.all([
    transportIds.length ? optionalFeeHead(tenantId, "transport", ["Transportation", "Transport"]) : null,
    hostelIds.length ? optionalFeeHead(tenantId, "hostel", ["Hostel", "Hostel Fee"]) : null,
    transportIds.length ? resolveTransportPricingForEnrollments(tenantId, transportIds) : new Map(),
    hostelIds.length ? resolveHostelPricingForEnrollments(tenantId, hostelIds) : new Map(),
  ])

  return {
    transactionIds: receipts.map((receipt) => receipt.transactionId).filter(Boolean),
    students: enrollments.map((enrollment) => {
      const sectionFee = enrollment.section?.sectionFees?.[0] || null
      return {
        enrollmentId: enrollment.id,
        admissionNumber: enrollment.student?.admissionNumber || "",
        fullName: [enrollment.student?.firstName, enrollment.student?.lastName].filter(Boolean).join(" ") || "Student",
        gradeName: enrollment.grade?.gradeName || "",
        sectionName: enrollment.section?.sectionName || "",
        rollNumber: enrollment.rollNumber || "",
        terms: (sectionFee?.terms || []).map((term) => ({
          id: term.id,
          name: term.name,
          dueDate: ymdLocal(term.dueDate),
          sortOrder: term.sortOrder || 0,
        })),
        sectionDefault: enrollment.studentFee
          ? null
          : sectionDefaultFee({
              heads: (sectionFee?.feeHeads || []).map((head) => ({
                feeHeadId: head.feeHeadId,
                amount: Number(head.amount),
                code: head.feeHead?.code || "",
                name: head.feeHead?.name || "",
              })),
              transport: {
                optedIn: Boolean(enrollment.schoolTransportOptedIn),
                feeHeadId: transportHead?.id || "",
                amount: Number(transportPricing.get(enrollment.id)?.amount || 0),
              },
              hostel: {
                optedIn: Boolean(enrollment.hostelOptedIn),
                feeHeadId: hostelHead?.id || "",
                amount: Number(hostelPricing.get(enrollment.id)?.amount || 0),
              },
            }),
        studentFee: enrollment.studentFee
          ? {
              id: enrollment.studentFee.id,
              totalActualFee: Number(enrollment.studentFee.totalActualFee),
              totalNegotiatedFee: Number(enrollment.studentFee.totalNegotiatedFee),
              discountType: enrollment.studentFee.discountType,
              discountValue: Number(enrollment.studentFee.discountValue || 0),
              payments: enrollment.studentFee.payments.map((payment) => ({
                transactionId: payment.transactionId || "",
                termId: payment.termId,
                amountPaid: Number(payment.amountPaid),
                status: payment.status,
                refunds: payment.refunds.map((refund) => ({ amount: Number(refund.amount) })),
              })),
            }
          : null,
      }
    }),
  }
}

async function optionalFeeHead(tenantId, code, names) {
  return prisma.feeHead.findFirst({
    where: {
      tenantId,
      OR: [{ code }, { name: { in: names, mode: "insensitive" } }],
    },
    select: { id: true },
  })
}

function scaleHeads(heads, actual, negotiated) {
  const actualAmount = money(actual)
  const negotiatedAmount = money(negotiated)
  const ratio = actualAmount > 0 ? negotiatedAmount / actualAmount : 1
  return heads.map((head) => ({
    tenantId: head.tenantId,
    feeHeadId: head.feeHeadId,
    actualAmount: money(head.actualAmount),
    negotiatedAmount: money(money(head.actualAmount) * ratio),
  }))
}

function ymdLocal(value) {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${date.getFullYear()}-${month}-${day}`
}

function paidOnDate(ymd) {
  const match = String(ymd || "").match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return new Date()
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
}

async function ensureImportedStudentFee(tx, tenantId, enrollmentId, plannedFeeId, defaults, actorId) {
  if (plannedFeeId && !String(plannedFeeId).startsWith("default:")) return plannedFeeId
  const existing = await tx.studentFee.findFirst({
    where: { tenantId, enrollmentId },
    select: { id: true },
  })
  if (existing) return existing.id
  const fallback = defaults.get(enrollmentId)
  if (!fallback?.heads?.length) throw new Error("Section fee not found.")
  const created = await tx.studentFee.create({
    data: {
      tenantId,
      enrollmentId,
      allocationMethod: "equal",
      totalActualFee: fallback.totalActualFee,
      totalNegotiatedFee: fallback.totalActualFee,
      createdById: actorId,
      feeHeads: {
        create: fallback.heads.map((head) => ({
          feeHeadId: head.feeHeadId,
          actualAmount: head.amount,
          negotiatedAmount: head.amount,
        })),
      },
    },
    select: { id: true },
  })
  return created.id
}

async function resolveActorId(tenantId, userId) {
  if (!userId) return null
  const user = await prisma.user.findFirst({
    where: { id: userId, tenantId },
    select: { id: true },
  })
  return user?.id || null
}

async function studentFeesCategory(tenantId, tx) {
  return ensureCategory(tx, tenantId, BOOKS.studentFees)
}

async function applyOpeningPlan(plan, tenantId, userId) {
  const failures = []
  const groups = new Map()
  for (const concession of plan.concessions) {
    groups.set(concession.studentFeeId, { concession, payments: [] })
  }
  for (const payment of plan.payments) {
    if (!groups.has(payment.studentFeeId)) groups.set(payment.studentFeeId, { concession: null, payments: [] })
    groups.get(payment.studentFeeId).payments.push(payment)
  }

  const categoryId = plan.payments.length ? (await studentFeesCategory(tenantId, prisma)).id : null
  const actorId = await resolveActorId(tenantId, userId)
  const defaults = new Map((plan.defaults || []).map((row) => [row.enrollmentId, row]))
  for (const [plannedFeeId, group] of groups) {
    try {
      await prisma.$transaction(async (tx) => {
        const enrollmentId = group.payments[0]?.enrollmentId || group.concession?.enrollmentId
        const studentFeeId = await ensureImportedStudentFee(tx, tenantId, enrollmentId, plannedFeeId, defaults, actorId)
        if (group.concession) {
          const heads = await tx.studentFeeHead.findMany({ where: { tenantId, studentFeeId } })
          const scaled = scaleHeads(heads, group.concession.totalActualFee, group.concession.totalNegotiatedFee)
          if (heads.length) await tx.studentFeeHead.deleteMany({ where: { tenantId, studentFeeId } })
          await tx.studentFee.update({
            where: { id: studentFeeId, tenantId },
            data: {
              discountType: "fixed",
              discountValue: group.concession.discountValue,
              discountReason: group.concession.discountReason || null,
              totalNegotiatedFee: group.concession.totalNegotiatedFee,
              ...(scaled.length
                ? {
                    feeHeads: {
                      create: scaled.map((head) => ({
                        feeHeadId: head.feeHeadId,
                        actualAmount: head.actualAmount,
                        negotiatedAmount: head.negotiatedAmount,
                      })),
                    },
                  }
                : {}),
            },
          })
        }

        if (!group.payments.length) return
        for (const payment of group.payments) {
          const existing = await tx.feePayment.findFirst({
            where: {
              tenantId,
              transactionId: { equals: payment.transactionId, mode: "insensitive" },
            },
            select: { id: true },
          })
          if (existing) continue
          const paymentDate = paidOnDate(payment.paidOn)
          const created = await tx.feePayment.create({
            data: {
              tenantId,
              studentFeeId,
              termId: payment.termId,
              amountPaid: payment.amount,
              paymentDate,
              paymentMethod: payment.paymentMethod,
              transactionId: payment.transactionId,
              status: "paid",
              remarks: OPENING_PAYMENT_REMARK,
              createdById: actorId,
            },
          })
          const settlement = await ensureCategory(tx, tenantId, settlementBook(payment.paymentMethod), actorId)
          await postPair(tx, {
            tenantId,
            amount: payment.amount,
            description: "Fee payment brought forward",
            transactionDate: paymentDate,
            debitCategoryId: settlement.id,
            creditCategoryId: categoryId,
            referenceType: "fee_payment",
            referenceId: created.id,
            partyType: "student",
            partyId: payment.enrollmentId,
            createdById: actorId,
          })
        }
      })
    } catch (error) {
      console.error("Opening fee import failed for", plannedFeeId, error)
      const sample = group.payments[0] || group.concession
      failures.push({
        row: sample?.row || 0,
        studentFeeId: plannedFeeId,
        message: group.payments.length
          ? `Payments for ${sample?.studentName || "this student"} could not be saved.`
          : `The concession for ${sample?.studentName || "this student"} could not be saved.`,
      })
    }
  }
  return failures
}
