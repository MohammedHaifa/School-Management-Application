import { prisma } from "../../lib/prisma.js";
import { BOOKS, ensureCategory, postPair, settlementBook } from "../accounts/ledger-posting.js";
import {
  money,
  computeFeeTotals,
  computeBalance,
  refundableOnPayment,
  findNextDueDate,
  findOverdueTerm,
  collectionStatus,
  feeDiscountSummary,
  applyStudentFeeDiscount,
  receiptNumber,
} from "./fee-totals.js";

// ─── Helper: Resolve or create "Student Fees" account category ───────────────

const TRANSPORT_FEE_HEAD_CODE = "transport";
const TRANSPORT_FEE_HEAD_NAMES = ["Transportation", "Transport"];
const HOSTEL_FEE_HEAD_CODE = "hostel";
const HOSTEL_FEE_HEAD_NAMES = ["Hostel", "Hostel Fee"];

async function resolveStudentFeesCategory(tenantId, tx) {
  return ensureCategory(tx, tenantId, BOOKS.studentFees);
}

// ─── Fee Heads ───────────────────────────────────────────────────────────────

function mapFeeHeadIn(data = {}, tenantId) {
  const out = { tenantId };
  if (data.name !== undefined) out.name = data.name;
  if (data.description !== undefined) out.description = data.description || null;
  if (data.isOptional !== undefined) out.isOptional = data.isOptional ?? false;
  if (data.sortOrder !== undefined) out.sortOrder = data.sortOrder ?? 0;
  return out;
}

function mapFeeHeadOut(row) {
  if (!row) return null;
  return {
    id: row.id,
    tenantId: row.tenantId,
    name: row.name,
    description: row.description,
    code: row.code || null,
    isOptional: row.isOptional,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    _count: row._count
      ? {
          sectionFeeHeads: row._count.sectionFeeHeads,
          studentFeeHeads: row._count.studentFeeHeads,
          payments: row._count.feePayments,
        }
      : null,
  };
}

async function assertUniqueSortOrder(tenantId, sortOrder, excludeId) {
  if (sortOrder === undefined || sortOrder === null) return;
  const existing = await prisma.feeHead.findFirst({
    where: {
      tenantId,
      sortOrder,
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { id: true },
  });
  if (existing) {
    throw new Error("Another fee head already uses this sort order. Choose a different number.");
  }
}

async function createFeeHead(data, tenantId) {
  const payload = mapFeeHeadIn(data, tenantId);
  await assertUniqueSortOrder(tenantId, payload.sortOrder);
  const feeHead = await prisma.feeHead.create({ data: payload });
  return mapFeeHeadOut(feeHead);
}

async function getFeeHeadById(id, tenantId) {
  const feeHead = await prisma.feeHead.findFirst({
    where: { id, tenantId },
    include: { _count: { select: { sectionFeeHeads: true, studentFeeHeads: true, feePayments: true } } },
  });
  return mapFeeHeadOut(feeHead);
}

async function ensureTransportFeeHead(tenantId) {
  const byCode = await prisma.feeHead.findFirst({
    where: { tenantId, code: TRANSPORT_FEE_HEAD_CODE },
  });
  if (byCode) return byCode;

  const byName = await prisma.feeHead.findFirst({
    where: {
      tenantId,
      name: { in: TRANSPORT_FEE_HEAD_NAMES, mode: "insensitive" },
    },
  });
  if (byName) {
    return prisma.feeHead.update({
      where: { id: byName.id },
      data: { code: TRANSPORT_FEE_HEAD_CODE },
    });
  }

  const last = await prisma.feeHead.findFirst({
    where: { tenantId },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  });
  return prisma.feeHead.create({
    data: {
      tenantId,
      name: "Transportation",
      code: TRANSPORT_FEE_HEAD_CODE,
      description: "School transportation for students who opted into school transport.",
      isOptional: true,
      sortOrder: (last?.sortOrder ?? 0) + 1,
    },
  });
}

function isTransportHeadRow(head, transportHead) {
  if (!head) return false;
  if (transportHead && head.feeHeadId === transportHead.id) return true;
  const code = head.feeHead?.code || head.code;
  const name = head.feeHead?.name || head.name;
  if (code === TRANSPORT_FEE_HEAD_CODE) return true;
  return /^(transportation|transport)$/i.test(name || "");
}

function stripTransportHead(heads, transportHead) {
  return (Array.isArray(heads) ? heads : []).filter((head) => !isTransportHeadRow(head, transportHead));
}

function appendTransportHead(heads, transportHead, amount = 0) {
  if (!transportHead) return heads || [];
  const list = stripTransportHead(heads, transportHead);
  const value = money(amount);
  list.push({
    feeHeadId: transportHead.id,
    amount: value,
    actualAmount: value,
    negotiatedAmount: value,
    feeHead: { id: transportHead.id, name: transportHead.name },
  });
  return list;
}

async function transportAmountForEnrollment(tenantId, enrollmentId) {
  if (!enrollmentId) return 0;
  const { resolveTransportPricing } = await import("../transportation/transport-fee.service.js");
  const pricing = await resolveTransportPricing(tenantId, { enrollmentId });
  return money(pricing?.amount || 0);
}

async function withTransportHeadForEnrollment(tenantId, enrollmentOrId, heads) {
  let optedIn = false;
  if (enrollmentOrId && typeof enrollmentOrId === "object") {
    if (enrollmentOrId.schoolTransportOptedIn !== undefined) {
      optedIn = !!enrollmentOrId.schoolTransportOptedIn;
    } else if (enrollmentOrId.id) {
      const row = await prisma.studentEnrollment.findFirst({
        where: { id: enrollmentOrId.id, tenantId },
        select: { schoolTransportOptedIn: true },
      });
      optedIn = !!row?.schoolTransportOptedIn;
    }
  } else if (typeof enrollmentOrId === "string") {
    const row = await prisma.studentEnrollment.findFirst({
      where: { id: enrollmentOrId, tenantId },
      select: { schoolTransportOptedIn: true },
    });
    optedIn = !!row?.schoolTransportOptedIn;
  }
  if (!optedIn) return stripTransportHead(heads);
  const transportHead = await ensureTransportFeeHead(tenantId);
  const enrollmentId =
    enrollmentOrId && typeof enrollmentOrId === "object" ? enrollmentOrId.id : enrollmentOrId;
  const amount = await transportAmountForEnrollment(tenantId, enrollmentId);
  return appendTransportHead(heads, transportHead, amount);
}

async function ensureHostelFeeHead(tenantId) {
  const byCode = await prisma.feeHead.findFirst({
    where: { tenantId, code: HOSTEL_FEE_HEAD_CODE },
  });
  if (byCode) return byCode;

  const byName = await prisma.feeHead.findFirst({
    where: {
      tenantId,
      name: { in: HOSTEL_FEE_HEAD_NAMES, mode: "insensitive" },
    },
  });
  if (byName) {
    return prisma.feeHead.update({
      where: { id: byName.id },
      data: { code: HOSTEL_FEE_HEAD_CODE },
    });
  }

  const last = await prisma.feeHead.findFirst({
    where: { tenantId },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  });
  return prisma.feeHead.create({
    data: {
      tenantId,
      name: "Hostel",
      code: HOSTEL_FEE_HEAD_CODE,
      description: "Hostel rent for students who opted in as hostelers.",
      isOptional: true,
      sortOrder: (last?.sortOrder ?? 0) + 1,
    },
  });
}

function isHostelHeadRow(head, hostelHead) {
  if (!head) return false;
  if (hostelHead && head.feeHeadId === hostelHead.id) return true;
  const code = head.feeHead?.code || head.code;
  const name = head.feeHead?.name || head.name;
  if (code === HOSTEL_FEE_HEAD_CODE) return true;
  return /^(hostel|hostel fee)$/i.test(name || "");
}

function stripHostelHead(heads, hostelHead) {
  return (Array.isArray(heads) ? heads : []).filter((head) => !isHostelHeadRow(head, hostelHead));
}

function appendHostelHead(heads, hostelHead, amount = 0) {
  if (!hostelHead) return heads || [];
  const list = stripHostelHead(heads, hostelHead);
  const value = money(amount);
  list.push({
    feeHeadId: hostelHead.id,
    amount: value,
    actualAmount: value,
    negotiatedAmount: value,
    feeHead: { id: hostelHead.id, name: hostelHead.name },
  });
  return list;
}

async function hostelAmountForEnrollment(tenantId, enrollmentId) {
  if (!enrollmentId) return 0;
  const { resolveHostelPricing } = await import("../hostel/hostel-fee.service.js");
  const pricing = await resolveHostelPricing(tenantId, { enrollmentId });
  return money(pricing?.amount || 0);
}

async function withHostelHeadForEnrollment(tenantId, enrollmentOrId, heads) {
  let optedIn = false;
  if (enrollmentOrId && typeof enrollmentOrId === "object") {
    if (enrollmentOrId.hostelOptedIn !== undefined) {
      optedIn = !!enrollmentOrId.hostelOptedIn;
    } else if (enrollmentOrId.id) {
      const row = await prisma.studentEnrollment.findFirst({
        where: { id: enrollmentOrId.id, tenantId },
        select: { hostelOptedIn: true },
      });
      optedIn = !!row?.hostelOptedIn;
    }
  } else if (typeof enrollmentOrId === "string") {
    const row = await prisma.studentEnrollment.findFirst({
      where: { id: enrollmentOrId, tenantId },
      select: { hostelOptedIn: true },
    });
    optedIn = !!row?.hostelOptedIn;
  }
  if (!optedIn) return stripHostelHead(heads);
  const hostelHead = await ensureHostelFeeHead(tenantId);
  const enrollmentId =
    enrollmentOrId && typeof enrollmentOrId === "object" ? enrollmentOrId.id : enrollmentOrId;
  const amount = await hostelAmountForEnrollment(tenantId, enrollmentId);
  return appendHostelHead(heads, hostelHead, amount);
}

async function withOptionalHeadsForEnrollment(tenantId, enrollmentOrId, heads) {
  const withTransport = await withTransportHeadForEnrollment(tenantId, enrollmentOrId, heads);
  return withHostelHeadForEnrollment(tenantId, enrollmentOrId, withTransport);
}

async function getAllFeeHeads(tenantId, filters = {}) {
  await ensureTransportFeeHead(tenantId);
  await ensureHostelFeeHead(tenantId);
  const where = { tenantId };
  if (filters.search) {
    where.name = { contains: filters.search, mode: "insensitive" };
  }
  const feeHeads = await prisma.feeHead.findMany({
    where,
    orderBy: { sortOrder: "asc" },
    include: { _count: { select: { sectionFeeHeads: true, studentFeeHeads: true, feePayments: true } } },
  });
  return feeHeads.map(mapFeeHeadOut);
}

async function updateFeeHead(id, data, tenantId) {
  const payload = mapFeeHeadIn(data, tenantId);
  if (payload.sortOrder !== undefined) {
    await assertUniqueSortOrder(tenantId, payload.sortOrder, id);
  }
  const feeHead = await prisma.feeHead.update({
    where: { id, tenantId },
    data: payload,
  });
  return mapFeeHeadOut(feeHead);
}

async function deleteFeeHead(id, tenantId) {
  const feeHead = await prisma.feeHead.findFirst({
    where: { id, tenantId },
    include: {
      _count: { select: { sectionFeeHeads: true, studentFeeHeads: true, feePayments: true } },
    },
  });
  if (!feeHead) throw new Error("Fee head not found.");
  const used =
    (feeHead._count?.sectionFeeHeads || 0) +
    (feeHead._count?.studentFeeHeads || 0) +
    (feeHead._count?.feePayments || 0);
  if (used > 0) {
    throw new Error("Cannot delete a fee head that is used on section fees, student fees, or payments.");
  }
  await prisma.feeHead.delete({ where: { id, tenantId } });
  return { id };
}

// ─── Section Fees ────────────────────────────────────────────────────────────

function mapSectionFeeIn(data = {}, tenantId) {
  const out = { tenantId };
  if (data.sectionId !== undefined) out.sectionId = data.sectionId;
  if (data.academicYearId !== undefined) out.academicYearId = data.academicYearId;
  if (data.termCount !== undefined) out.termCount = data.termCount;
  if (data.heads !== undefined) {
    out.heads = data.heads;
  }
  if (data.terms !== undefined) {
    out.terms = data.terms;
  }
  return out;
}

function normalizeSectionTerms(terms = []) {
  return (Array.isArray(terms) ? terms : [])
    .map((term, index) => ({
      id: term.id || null,
      name: String(term.name || "").trim(),
      dueDate: term.dueDate,
      sortOrder: term.sortOrder ?? index,
    }))
    .filter((term) => term.name && term.dueDate);
}

const sectionFeeInclude = {
  section: { include: { grade: true } },
  academicYear: true,
  feeHeads: { include: { feeHead: true } },
  terms: {
    orderBy: { sortOrder: "asc" },
    include: { _count: { select: { payments: true } } },
  },
  _count: { select: { feeHeads: true, terms: true } },
};

function mapSectionFeeOut(row) {
  if (!row) return null;
  const terms = (row.terms || []).map((term) => ({
    id: term.id,
    name: term.name,
    dueDate: term.dueDate,
    sortOrder: term.sortOrder,
    paymentCount: term._count?.payments || 0,
  }));
  const headsTotal = money((row.feeHeads || []).reduce((sum, head) => sum + money(head.amount), 0));
  const termCount = terms.length || row.termCount || 1;
  const termFee = money(headsTotal / termCount);
  return {
    id: row.id,
    tenantId: row.tenantId,
    sectionId: row.sectionId,
    academicYearId: row.academicYearId,
    termCount,
    headsTotal,
    termFee,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    section: row.section
      ? { id: row.section.id, sectionName: row.section.sectionName, grade: row.section.grade ? { id: row.section.grade.id, gradeName: row.section.grade.gradeName } : null }
      : null,
    academicYear: row.academicYear
      ? { id: row.academicYear.id, name: row.academicYear.name }
      : null,
    heads: row.feeHeads
      ? row.feeHeads.map((h) => ({
          id: h.id,
          feeHeadId: h.feeHeadId,
          amount: Number(h.amount),
          feeHead: h.feeHead ? { id: h.feeHead.id, name: h.feeHead.name } : null,
        }))
      : null,
    terms,
    _count: row._count
      ? { feeHeads: row._count.feeHeads, terms: row._count.terms }
      : null,
  };
}

async function createSectionFee(data, tenantId) {
  const { heads, terms, ...sectionFeeData } = mapSectionFeeIn(data, tenantId);

  if (!sectionFeeData.sectionId || !sectionFeeData.academicYearId) {
    throw new Error("Section and academic year are required.");
  }
  if (!heads?.length) {
    throw new Error("Add at least one fee head.");
  }
  const headIds = heads.map((head) => head.feeHeadId).filter(Boolean);
  if (new Set(headIds).size !== headIds.length) {
    throw new Error("The same fee head cannot be selected more than once.");
  }

  const normalizedTerms = normalizeSectionTerms(terms);
  if (!normalizedTerms.length) {
    throw new Error("Add at least one payment term with a due date.");
  }
  sectionFeeData.termCount = normalizedTerms.length;

  const duplicate = await prisma.sectionFee.findFirst({
    where: {
      tenantId,
      sectionId: sectionFeeData.sectionId,
      academicYearId: sectionFeeData.academicYearId,
    },
    select: { id: true },
  });
  if (duplicate) {
    throw new Error("A fee structure already exists for this section and academic year.");
  }

  const sectionFee = await prisma.sectionFee.create({
    data: {
      ...sectionFeeData,
      feeHeads: {
        create: heads.map((h) => ({
          feeHeadId: h.feeHeadId,
          amount: h.amount,
        })),
      },
      terms: {
        create: normalizedTerms.map((term) => ({
          name: term.name,
          dueDate: new Date(term.dueDate),
          sortOrder: term.sortOrder,
        })),
      },
    },
    include: sectionFeeInclude,
  });
  return mapSectionFeeOut(sectionFee);
}

async function getSectionFeeById(id, tenantId) {
  const sectionFee = await prisma.sectionFee.findFirst({
    where: { id, tenantId },
    include: sectionFeeInclude,
  });
  return mapSectionFeeOut(sectionFee);
}

async function getAllSectionFees(tenantId, filters = {}) {
  const where = { tenantId };
  if (filters.sectionId) where.sectionId = filters.sectionId;
  if (filters.academicYearId) where.academicYearId = filters.academicYearId;

  const sectionFees = await prisma.sectionFee.findMany({
    where,
    include: sectionFeeInclude,
    orderBy: { createdAt: "desc" },
  });
  return sectionFees.map(mapSectionFeeOut);
}

async function updateSectionFee(id, data, tenantId) {
  const { heads, terms, ...sectionFeeData } = mapSectionFeeIn(data, tenantId);
  const normalizedTerms = terms !== undefined ? normalizeSectionTerms(terms) : null;
  if (normalizedTerms) {
    if (!normalizedTerms.length) {
      throw new Error("Add at least one payment term with a due date.");
    }
    sectionFeeData.termCount = normalizedTerms.length;
  }

  const sectionFee = await prisma.$transaction(async (tx) => {
    if (heads) {
      await tx.sectionFeeHead.deleteMany({ where: { sectionFeeId: id, tenantId } });
    }
    if (normalizedTerms) {
      const existing = await tx.feeTerm.findMany({
        where: { sectionFeeId: id, tenantId },
        include: { _count: { select: { payments: true } } },
      });
      const incomingIds = new Set(normalizedTerms.map((term) => term.id).filter(Boolean));
      for (const old of existing) {
        if (!incomingIds.has(old.id)) {
          if (old._count.payments > 0) {
            throw new Error(`Cannot remove term "${old.name}" because it has payments.`);
          }
          await tx.feeTerm.delete({ where: { id: old.id, tenantId } });
        }
      }
      for (const [index, term] of normalizedTerms.entries()) {
        const payload = {
          name: term.name,
          dueDate: new Date(term.dueDate),
          sortOrder: index,
        };
        if (term.id && existing.some((row) => row.id === term.id)) {
          await tx.feeTerm.update({
            where: { id: term.id, tenantId },
            data: payload,
          });
        } else {
          await tx.feeTerm.create({
            data: { tenantId, sectionFeeId: id, ...payload },
          });
        }
      }
    }
    return tx.sectionFee.update({
      where: { id, tenantId },
      data: {
        ...sectionFeeData,
        feeHeads: heads
          ? {
              create: heads.map((h) => ({
                feeHeadId: h.feeHeadId,
                amount: h.amount,
              })),
            }
          : undefined,
      },
      include: sectionFeeInclude,
    });
  });
  return mapSectionFeeOut(sectionFee);
}

async function deleteSectionFee(id, tenantId) {
  const existing = await prisma.sectionFee.findFirst({
    where: { id, tenantId },
    include: { terms: { select: { id: true } } },
  });
  if (!existing) throw new Error("Section fee not found.");

  const termIds = existing.terms.map((t) => t.id);
  if (termIds.length) {
    const paymentCount = await prisma.feePayment.count({
      where: { tenantId, termId: { in: termIds } },
    });
    if (paymentCount > 0) {
      throw new Error("Cannot delete a section fee whose terms have payments.");
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.feeTerm.deleteMany({ where: { sectionFeeId: id, tenantId } });
    await tx.sectionFeeHead.deleteMany({ where: { sectionFeeId: id, tenantId } });
    await tx.sectionFee.delete({ where: { id, tenantId } });
  });
  return { id };
}

// ─── Student Fees ────────────────────────────────────────────────────────────

function mapStudentFeeIn(data = {}, tenantId) {
  const out = { tenantId };
  if (data.enrollmentId !== undefined) out.enrollmentId = data.enrollmentId;
  if (data.totalActualFee !== undefined) out.totalActualFee = data.totalActualFee;
  if (data.totalNegotiatedFee !== undefined) out.totalNegotiatedFee = data.totalNegotiatedFee;
  if (data.allocationMethod !== undefined) out.allocationMethod = data.allocationMethod || "equal";
  if (data.discountType !== undefined) out.discountType = data.discountType || null;
  if (data.discountValue !== undefined) out.discountValue = data.discountValue ?? 0;
  if (data.discountReason !== undefined) out.discountReason = data.discountReason || null;
  if (data.headWiseDiscounts !== undefined) out.headWiseDiscounts = data.headWiseDiscounts || null;
  if (data.heads !== undefined) {
    out.heads = data.heads; // array of { feeHeadId, actualAmount, negotiatedAmount }
  }
  return out;
}

const studentFeeInclude = {
  enrollment: {
    include: {
      student: true,
      academicYear: true,
      section: {
        include: {
          grade: { select: { id: true, gradeName: true, courseId: true } },
          sectionFees: {
            include: { terms: true },
          },
        },
      },
    },
  },
  feeHeads: { include: { feeHead: true } },
  payments: { include: { refunds: true } },
  _count: { select: { payments: true } },
};

function mapStudentFeeOut(row) {
  if (!row) return null;

  const { totalPaid, totalRefunded } = computeFeeTotals(row.payments || []);
  const academicYearId = row.enrollment?.academicYearId || row.enrollment?.academicYear?.id || null;
  const nextDueDate = findNextDueDate(row.enrollment?.section?.sectionFees, academicYearId);
  const overdueTerm = findOverdueTerm(row.enrollment?.section?.sectionFees, academicYearId);
  const yearTerms = (row.enrollment?.section?.sectionFees || [])
    .filter((sf) => !academicYearId || sf.academicYearId === academicYearId)
    .flatMap((sf) => sf.terms || []);
  const termCount = yearTerms.length || 1;
  const termShare = money(money(row.totalNegotiatedFee) / termCount);
  const balance = computeBalance(row.totalNegotiatedFee, row.payments || []);
  const status = collectionStatus(balance, overdueTerm);
  const discount = feeDiscountSummary(row.totalActualFee, row.totalNegotiatedFee);

  return {
    id: row.id,
    tenantId: row.tenantId,
    enrollmentId: row.enrollmentId,
    isSectionDefault: Boolean(row.isSectionDefault),
    totalActualFee: money(row.totalActualFee),
    totalNegotiatedFee: money(row.totalNegotiatedFee),
    totalPaid,
    totalRefunded,
    balance,
    nextDueDate,
    overdue: status === "overdue",
    collectionStatus: status,
    overdueTerm: overdueTerm
      ? { id: overdueTerm.id, name: overdueTerm.name, dueDate: overdueTerm.dueDate }
      : null,
    dueDate: overdueTerm?.dueDate || nextDueDate,
    termShare,
    terms: yearTerms.map((term) => ({
      id: term.id,
      name: term.name,
      dueDate: term.dueDate,
      sortOrder: term.sortOrder,
      amount: termShare,
    })),

    allocationMethod: row.allocationMethod,
    discountType: row.discountType,
    discountValue: row.discountValue ? money(row.discountValue) : 0,
    discountAmount: discount.amount,
    discountPercent: discount.percent,
    discountReason: row.discountReason,
    headWiseDiscounts: row.headWiseDiscounts,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    enrollment: row.enrollment
      ? {
          id: row.enrollment.id,
          rollNumber: row.enrollment.rollNumber,
          academicYearId,
          academicYear: row.enrollment.academicYear
            ? { id: row.enrollment.academicYear.id, name: row.enrollment.academicYear.name }
            : null,
          student: row.enrollment.student
            ? {
                id: row.enrollment.student.id,
                firstName: row.enrollment.student.firstName,
                lastName: row.enrollment.student.lastName,
                admissionNumber: row.enrollment.student.admissionNumber || null,
              }
            : null,
          section: row.enrollment.section
            ? {
                id: row.enrollment.section.id,
                sectionName: row.enrollment.section.sectionName,
                grade: row.enrollment.section.grade
                  ? {
                      id: row.enrollment.section.grade.id,
                      gradeName: row.enrollment.section.grade.gradeName,
                      courseId: row.enrollment.section.grade.courseId || null,
                    }
                  : null,
              }
            : null,
          schoolTransportOptedIn: !!row.enrollment.schoolTransportOptedIn,
          hostelOptedIn: !!row.enrollment.hostelOptedIn,
        }
      : null,
    heads: row.feeHeads
      ? row.feeHeads.map((h) => ({
          id: h.id,
          feeHeadId: h.feeHeadId,
          actualAmount: Number(h.actualAmount),
          negotiatedAmount: Number(h.negotiatedAmount),
          feeHead: h.feeHead ? { id: h.feeHead.id, name: h.feeHead.name } : null,
        }))
      : null,
    payments: (row.payments || []).map((payment) => ({
      id: payment.id,
      amountPaid: money(payment.amountPaid),
      paymentDate: payment.paymentDate,
      paymentMethod: payment.paymentMethod,
      status: payment.status,
      remarks: payment.remarks || null,
      refundedAmount: money((payment.refunds || []).reduce((sum, refund) => sum + money(refund.amount), 0)),
    })),
    _count: row._count ? { payments: row._count.payments } : null,
  };
}

function scaleHeadAmounts(heads, actual, negotiated) {
  if (!heads?.length) return heads;
  const actualAmt = money(actual);
  const negotiatedAmt = money(negotiated);
  const ratio = actualAmt > 0 ? negotiatedAmt / actualAmt : 1;
  return heads.map((head) => ({
    ...head,
    negotiatedAmount: money(money(head.actualAmount) * ratio),
  }));
}

function withAppliedDiscount(mapped) {
  if (mapped.totalActualFee === undefined && mapped.discountType === undefined && mapped.discountValue === undefined) {
    return mapped;
  }
  const applied = applyStudentFeeDiscount({
    totalActualFee: mapped.totalActualFee,
    discountType: mapped.discountType,
    discountValue: mapped.discountValue,
  });
  return {
    ...mapped,
    discountType: applied.discountType,
    discountValue: applied.discountValue,
    totalNegotiatedFee: applied.totalNegotiatedFee,
  };
}

async function applyTransportFeeSnapshot(tenantId, enrollmentId, annualAmount) {
  const amount = money(annualAmount);
  if (amount < 0) throw new Error("Transportation fee cannot be negative.");
  const transportHead = await ensureTransportFeeHead(tenantId);

  let studentFee = await prisma.studentFee.findFirst({
    where: { tenantId, enrollmentId },
    include: { feeHeads: true, payments: { include: { refunds: true } } },
  });

  if (!studentFee) {
    const enrollment = await prisma.studentEnrollment.findFirst({
      where: { id: enrollmentId, tenantId },
      select: { id: true, sectionId: true, academicYearId: true },
    });
    if (!enrollment) throw new Error("Student enrollment not found.");

    const sectionFee = await prisma.sectionFee.findFirst({
      where: {
        tenantId,
        sectionId: enrollment.sectionId,
        academicYearId: enrollment.academicYearId,
      },
      include: { feeHeads: true },
    });

    let heads = (sectionFee?.feeHeads || []).map((head) => ({
      feeHeadId: head.feeHeadId,
      actualAmount: money(head.amount),
      negotiatedAmount: money(head.amount),
    }));
    heads = appendTransportHead(heads, transportHead, amount);
    const totalActual = money(heads.reduce((sum, head) => sum + money(head.actualAmount ?? head.amount), 0));

    studentFee = await prisma.studentFee.create({
      data: {
        tenantId,
        enrollmentId,
        allocationMethod: "equal",
        totalActualFee: totalActual,
        totalNegotiatedFee: totalActual,
        feeHeads: {
          create: heads.map((head) => ({
            feeHeadId: head.feeHeadId,
            actualAmount: head.actualAmount ?? head.amount,
            negotiatedAmount: head.negotiatedAmount ?? head.actualAmount ?? head.amount,
          })),
        },
      },
      include: { feeHeads: true, payments: { include: { refunds: true } } },
    });
  } else {
    const heads = (studentFee.feeHeads || []).map((head) => ({
      feeHeadId: head.feeHeadId,
      actualAmount: money(head.actualAmount),
      negotiatedAmount: money(head.negotiatedAmount),
    }));
    const existing = heads.find((head) => head.feeHeadId === transportHead.id);
    const previous = existing ? money(existing.actualAmount) : 0;
    if (existing) {
      existing.actualAmount = amount;
      existing.negotiatedAmount = amount;
    } else {
      heads.push({ feeHeadId: transportHead.id, actualAmount: amount, negotiatedAmount: amount });
    }

    const totalActual = money(heads.reduce((sum, head) => sum + money(head.actualAmount), 0));
    const applied = applyStudentFeeDiscount({
      totalActualFee: totalActual,
      discountType: studentFee.discountType,
      discountValue: studentFee.discountValue,
    });
    const nextHeads = scaleHeadAmounts(heads, totalActual, applied.totalNegotiatedFee);

    studentFee = await prisma.$transaction(async (tx) => {
      await tx.studentFeeHead.deleteMany({ where: { studentFeeId: studentFee.id, tenantId } });
      return tx.studentFee.update({
        where: { id: studentFee.id },
        data: {
          totalActualFee: totalActual,
          totalNegotiatedFee: applied.totalNegotiatedFee,
          discountType: applied.discountType,
          discountValue: applied.discountValue,
          feeHeads: {
            create: nextHeads.map((head) => ({
              feeHeadId: head.feeHeadId,
              actualAmount: head.actualAmount,
              negotiatedAmount: head.negotiatedAmount,
            })),
          },
        },
        include: { feeHeads: true, payments: { include: { refunds: true } } },
      });
    });

    const { netPaid } = computeFeeTotals(studentFee.payments || []);
    return {
      studentFeeId: studentFee.id,
      previousAmount: previous,
      newAmount: amount,
      paid: netPaid,
      balance: computeBalance(studentFee.totalNegotiatedFee, studentFee.payments || []),
    };
  }

  const createdHead = (studentFee.feeHeads || []).find((head) => head.feeHeadId === transportHead.id);
  return {
    studentFeeId: studentFee.id,
    previousAmount: 0,
    newAmount: money(createdHead?.actualAmount ?? amount),
    paid: 0,
    balance: money(studentFee.totalNegotiatedFee),
  };
}

async function getEnrollmentTransportFee(tenantId, enrollmentId) {
  if (!enrollmentId) return { amount: 0, paid: 0, studentFeeId: null };
  const transportHead = await ensureTransportFeeHead(tenantId);
  const studentFee = await prisma.studentFee.findFirst({
    where: { tenantId, enrollmentId },
    include: { feeHeads: true, payments: { include: { refunds: true } } },
  });
  if (!studentFee) return { amount: 0, paid: 0, studentFeeId: null };
  const head = (studentFee.feeHeads || []).find((row) => row.feeHeadId === transportHead.id);
  const { netPaid } = computeFeeTotals(studentFee.payments || []);
  return {
    amount: money(head?.actualAmount || 0),
    paid: netPaid,
    studentFeeId: studentFee.id,
  };
}

async function applyHostelFeeSnapshot(tenantId, enrollmentId, annualAmount) {
  const amount = money(annualAmount);
  if (amount < 0) throw new Error("Hostel fee cannot be negative.");
  const hostelHead = await ensureHostelFeeHead(tenantId);

  let studentFee = await prisma.studentFee.findFirst({
    where: { tenantId, enrollmentId },
    include: { feeHeads: true, payments: { include: { refunds: true } } },
  });

  if (!studentFee) {
    const enrollment = await prisma.studentEnrollment.findFirst({
      where: { id: enrollmentId, tenantId },
      select: { id: true, sectionId: true, academicYearId: true },
    });
    if (!enrollment) throw new Error("Student enrollment not found.");

    const sectionFee = await prisma.sectionFee.findFirst({
      where: {
        tenantId,
        sectionId: enrollment.sectionId,
        academicYearId: enrollment.academicYearId,
      },
      include: { feeHeads: true },
    });

    let heads = (sectionFee?.feeHeads || []).map((head) => ({
      feeHeadId: head.feeHeadId,
      actualAmount: money(head.amount),
      negotiatedAmount: money(head.amount),
    }));
    heads = appendHostelHead(heads, hostelHead, amount);
    const totalActual = money(heads.reduce((sum, head) => sum + money(head.actualAmount ?? head.amount), 0));

    studentFee = await prisma.studentFee.create({
      data: {
        tenantId,
        enrollmentId,
        allocationMethod: "equal",
        totalActualFee: totalActual,
        totalNegotiatedFee: totalActual,
        feeHeads: {
          create: heads.map((head) => ({
            feeHeadId: head.feeHeadId,
            actualAmount: head.actualAmount ?? head.amount,
            negotiatedAmount: head.negotiatedAmount ?? head.actualAmount ?? head.amount,
          })),
        },
      },
      include: { feeHeads: true, payments: { include: { refunds: true } } },
    });
  } else {
    const heads = (studentFee.feeHeads || []).map((head) => ({
      feeHeadId: head.feeHeadId,
      actualAmount: money(head.actualAmount),
      negotiatedAmount: money(head.negotiatedAmount),
    }));
    const existing = heads.find((head) => head.feeHeadId === hostelHead.id);
    const previous = existing ? money(existing.actualAmount) : 0;
    if (existing) {
      existing.actualAmount = amount;
      existing.negotiatedAmount = amount;
    } else {
      heads.push({ feeHeadId: hostelHead.id, actualAmount: amount, negotiatedAmount: amount });
    }

    const totalActual = money(heads.reduce((sum, head) => sum + money(head.actualAmount), 0));
    const applied = applyStudentFeeDiscount({
      totalActualFee: totalActual,
      discountType: studentFee.discountType,
      discountValue: studentFee.discountValue,
    });
    const nextHeads = scaleHeadAmounts(heads, totalActual, applied.totalNegotiatedFee);

    studentFee = await prisma.$transaction(async (tx) => {
      await tx.studentFeeHead.deleteMany({ where: { studentFeeId: studentFee.id, tenantId } });
      return tx.studentFee.update({
        where: { id: studentFee.id },
        data: {
          totalActualFee: totalActual,
          totalNegotiatedFee: applied.totalNegotiatedFee,
          discountType: applied.discountType,
          discountValue: applied.discountValue,
          feeHeads: {
            create: nextHeads.map((head) => ({
              feeHeadId: head.feeHeadId,
              actualAmount: head.actualAmount,
              negotiatedAmount: head.negotiatedAmount,
            })),
          },
        },
        include: { feeHeads: true, payments: { include: { refunds: true } } },
      });
    });

    const { netPaid } = computeFeeTotals(studentFee.payments || []);
    return {
      studentFeeId: studentFee.id,
      previousAmount: previous,
      newAmount: amount,
      paid: netPaid,
      balance: computeBalance(studentFee.totalNegotiatedFee, studentFee.payments || []),
    };
  }

  const createdHead = (studentFee.feeHeads || []).find((head) => head.feeHeadId === hostelHead.id);
  return {
    studentFeeId: studentFee.id,
    previousAmount: 0,
    newAmount: money(createdHead?.actualAmount ?? amount),
    paid: 0,
    balance: money(studentFee.totalNegotiatedFee),
  };
}

async function getEnrollmentHostelFee(tenantId, enrollmentId) {
  if (!enrollmentId) return { amount: 0, paid: 0, studentFeeId: null };
  const hostelHead = await ensureHostelFeeHead(tenantId);
  const studentFee = await prisma.studentFee.findFirst({
    where: { tenantId, enrollmentId },
    include: { feeHeads: true, payments: { include: { refunds: true } } },
  });
  if (!studentFee) return { amount: 0, paid: 0, studentFeeId: null };
  const head = (studentFee.feeHeads || []).find((row) => row.feeHeadId === hostelHead.id);
  const { netPaid } = computeFeeTotals(studentFee.payments || []);
  return {
    amount: money(head?.actualAmount || 0),
    paid: netPaid,
    studentFeeId: studentFee.id,
  };
}

async function createStudentFee(data, tenantId) {
  const mapped = withAppliedDiscount(mapStudentFeeIn(data, tenantId));
  const heads = await withOptionalHeadsForEnrollment(tenantId, mapped.enrollmentId, mapped.heads);
  const { heads: _ignored, ...studentFeeData } = mapped;
  const scaledHeads = scaleHeadAmounts(heads, studentFeeData.totalActualFee, studentFeeData.totalNegotiatedFee);

  const studentFee = await prisma.studentFee.create({
    data: {
      ...studentFeeData,
      feeHeads: scaledHeads
        ? {
            create: scaledHeads.map((h) => ({
              feeHeadId: h.feeHeadId,
              actualAmount: h.actualAmount,
              negotiatedAmount: h.negotiatedAmount,
            })),
          }
        : undefined,
    },
    include: studentFeeInclude,
  });
  return mapStudentFeeOut(studentFee);
}

async function getStudentFeeById(id, tenantId) {
  const studentFee = await prisma.studentFee.findFirst({
    where: { id, tenantId },
    include: studentFeeInclude,
  });
  return mapStudentFeeOut(studentFee);
}

function mapRosterDefaultFee(
  enrollment,
  sectionFee,
  tenantId,
  transportHead,
  transportAmount = 0,
  hostelHead = null,
  hostelAmount = 0,
) {
  let heads = enrollment.schoolTransportOptedIn
    ? appendTransportHead(sectionFee?.feeHeads || [], transportHead, transportAmount)
    : stripTransportHead(sectionFee?.feeHeads || [], transportHead);
  heads = enrollment.hostelOptedIn
    ? appendHostelHead(heads, hostelHead, hostelAmount)
    : stripHostelHead(heads, hostelHead);
  const totalActual = money(heads.reduce((sum, head) => sum + money(head.amount ?? head.actualAmount), 0));
  return mapStudentFeeOut({
    id: `default:${enrollment.id}`,
    tenantId,
    enrollmentId: enrollment.id,
    isSectionDefault: true,
    totalActualFee: totalActual,
    totalNegotiatedFee: totalActual,
    allocationMethod: "equal",
    discountType: null,
    discountValue: 0,
    discountReason: null,
    headWiseDiscounts: null,
    createdAt: sectionFee?.createdAt || enrollment.createdAt,
    updatedAt: sectionFee?.updatedAt || enrollment.updatedAt,
    enrollment,
    feeHeads: heads.map((head) => ({
      id: head.id || `transport:${enrollment.id}`,
      feeHeadId: head.feeHeadId,
      actualAmount: head.amount ?? head.actualAmount,
      negotiatedAmount: head.amount ?? head.negotiatedAmount ?? head.actualAmount,
      feeHead: head.feeHead,
    })),
    payments: [],
    _count: { payments: 0 },
  });
}

async function getAllStudentFees(tenantId, filters = {}) {
  const where = { tenantId };
  if (filters.enrollmentId) where.enrollmentId = filters.enrollmentId;

  const enrollment = {};
  if (filters.sectionId) enrollment.sectionId = filters.sectionId;
  if (filters.gradeId) enrollment.gradeId = filters.gradeId;
  if (filters.academicYearId) enrollment.academicYearId = filters.academicYearId;
  if (filters.courseId) enrollment.grade = { courseId: filters.courseId };
  if (Object.keys(enrollment).length) where.enrollment = enrollment;

  const includeRoster = String(filters.includeRoster || "") === "1";

  const studentFees = await prisma.studentFee.findMany({
    where,
    include: studentFeeInclude,
    orderBy: { createdAt: "desc" },
  });
  const mapped = studentFees.map(mapStudentFeeOut);

  if (includeRoster) {
    const enrollments = await prisma.studentEnrollment.findMany({
      where: {
        tenantId,
        status: "active",
        ...(filters.sectionId ? { sectionId: filters.sectionId } : {}),
        ...(filters.gradeId ? { gradeId: filters.gradeId } : {}),
        ...(filters.academicYearId ? { academicYearId: filters.academicYearId } : {}),
        ...(filters.courseId ? { grade: { courseId: filters.courseId } } : {}),
      },
      include: studentFeeInclude.enrollment.include,
      orderBy: [{ rollNumber: "asc" }, { createdAt: "asc" }],
    });

    const sectionWhere = { tenantId };
    if (filters.sectionId) sectionWhere.sectionId = filters.sectionId;
    if (filters.academicYearId) sectionWhere.academicYearId = filters.academicYearId;
    const sectionFees = await prisma.sectionFee.findMany({
      where: sectionWhere,
      include: {
        feeHeads: { include: { feeHead: true } },
        terms: { orderBy: { sortOrder: "asc" } },
      },
    });

    const assigned = new Map(mapped.map((row) => [row.enrollmentId, row]));
    const needsTransport = enrollments.some((enrollment) => enrollment.schoolTransportOptedIn);
    const transportHead = needsTransport ? await ensureTransportFeeHead(tenantId) : null;
    const optedIds = enrollments.filter((row) => row.schoolTransportOptedIn).map((row) => row.id);
    const pricingByEnrollment = needsTransport
      ? (await import("../transportation/transport-fee.service.js")).resolveTransportPricingForEnrollments(
          tenantId,
          optedIds,
        )
      : new Map();
    const pricingMap = needsTransport ? await pricingByEnrollment : new Map();
    const needsHostel = enrollments.some((enrollment) => enrollment.hostelOptedIn);
    const hostelHead = needsHostel ? await ensureHostelFeeHead(tenantId) : null;
    const hostelOptedIds = enrollments.filter((row) => row.hostelOptedIn).map((row) => row.id);
    const hostelPricingMap = needsHostel
      ? await (await import("../hostel/hostel-fee.service.js")).resolveHostelPricingForEnrollments(
          tenantId,
          hostelOptedIds,
        )
      : new Map();
    const roster = enrollments.map((enrollment) => {
      if (assigned.has(enrollment.id)) return assigned.get(enrollment.id);
      const sectionFee =
        sectionFees.find(
          (row) =>
            row.sectionId === enrollment.sectionId &&
            row.academicYearId === enrollment.academicYearId,
        ) || sectionFees.find((row) => row.sectionId === enrollment.sectionId);
      return mapRosterDefaultFee(
        enrollment,
        sectionFee,
        tenantId,
        transportHead,
        money(pricingMap.get(enrollment.id)?.amount || 0),
        hostelHead,
        money(hostelPricingMap.get(enrollment.id)?.amount || 0),
      );
    });

    roster.sort((a, b) => {
      const left = Number.parseInt(a.enrollment?.rollNumber, 10);
      const right = Number.parseInt(b.enrollment?.rollNumber, 10);
      if (Number.isFinite(left) && Number.isFinite(right) && left !== right) return left - right;
      return String(a.enrollment?.rollNumber || "zzz").localeCompare(String(b.enrollment?.rollNumber || "zzz"));
    });

    if (filters.status && filters.status !== "all") {
      return roster.filter((row) => row.collectionStatus === filters.status);
    }
    return roster;
  }

  if (filters.status && filters.status !== "all") {
    return mapped.filter((row) => row.collectionStatus === filters.status);
  }
  return mapped;
}

async function sendDueIntimation(id, tenantId) {
  const { sendDueIntimationForStudentFee } = await import("./fee-notifications.js");
  return sendDueIntimationForStudentFee(id, tenantId);
}

async function sendDueIntimations(ids, tenantId) {
  const list = [...new Set((ids || []).filter(Boolean))];
  if (!list.length) throw new Error("Select at least one student.");
  const results = [];
  for (const id of list) {
    try {
      const result = await sendDueIntimation(id, tenantId);
      results.push({ id, ...result });
    } catch (error) {
      results.push({ id, fired: false, reason: "error", message: error.message });
    }
  }
  return {
    sent: results.filter((row) => row.fired).length,
    skipped: results.filter((row) => !row.fired).length,
    results,
  };
}

async function updateStudentFee(id, data, tenantId) {
  const existing = await prisma.studentFee.findFirst({
    where: { id, tenantId },
    include: { feeHeads: true },
  });
  if (!existing) throw new Error("Student fee not found.");

  const mapped = withAppliedDiscount(
    mapStudentFeeIn(
      {
        totalActualFee: existing.totalActualFee,
        discountType: existing.discountType,
        discountValue: existing.discountValue,
        ...data,
      },
      tenantId,
    ),
  );
  const { heads, tenantId: _tenantId, enrollmentId: _enrollmentId, ...studentFeeData } = mapped;
  const resolvedHeads = await withOptionalHeadsForEnrollment(
    tenantId,
    existing.enrollmentId,
    heads ||
      existing.feeHeads.map((head) => ({
        feeHeadId: head.feeHeadId,
        actualAmount: head.actualAmount,
        negotiatedAmount: head.negotiatedAmount,
      })),
  );
  const nextHeads = scaleHeadAmounts(
    resolvedHeads,
    studentFeeData.totalActualFee ?? existing.totalActualFee,
    studentFeeData.totalNegotiatedFee,
  );

  const studentFee = await prisma.$transaction(async (tx) => {
    if (nextHeads) {
      await tx.studentFeeHead.deleteMany({ where: { studentFeeId: id, tenantId } });
    }
    return tx.studentFee.update({
      where: { id, tenantId },
      data: {
        ...studentFeeData,
        feeHeads: nextHeads
          ? {
              create: nextHeads.map((h) => ({
                feeHeadId: h.feeHeadId,
                actualAmount: h.actualAmount,
                negotiatedAmount: h.negotiatedAmount,
              })),
            }
          : undefined,
      },
      include: studentFeeInclude,
    });
  });
  return mapStudentFeeOut(studentFee);
}

async function deleteStudentFee(id, tenantId) {
  if (String(id).startsWith("default:")) {
    throw new Error("This student is still on the section default. There is no custom fee record to delete.");
  }
  const existing = await prisma.studentFee.findFirst({ where: { id, tenantId }, select: { id: true } });
  if (!existing) throw new Error("Student fee not found.");
  const paymentCount = await prisma.feePayment.count({ where: { tenantId, studentFeeId: id } });
  if (paymentCount > 0) {
    throw new Error("Cannot delete a student fee that has payments. Refund or keep the record.");
  }
  await prisma.$transaction(async (tx) => {
    await tx.studentFeeHead.deleteMany({ where: { studentFeeId: id, tenantId } });
    await tx.studentFee.delete({ where: { id } });
  });
  return { id };
}

async function assignSectionFeeToStudents(sectionFeeId, tenantId) {
  const sectionFee = await prisma.sectionFee.findFirst({
    where: { id: sectionFeeId, tenantId },
    include: { feeHeads: true },
  });
  if (!sectionFee) throw new Error("Section fee not found.");
  if (!sectionFee.feeHeads?.length) {
    throw new Error("Section fee has no heads to assign.");
  }

  const enrollments = await prisma.studentEnrollment.findMany({
    where: {
      tenantId,
      sectionId: sectionFee.sectionId,
      academicYearId: sectionFee.academicYearId,
      status: "active",
    },
    select: { id: true, schoolTransportOptedIn: true, hostelOptedIn: true },
  });
  const transportHead = enrollments.some((row) => row.schoolTransportOptedIn)
    ? await ensureTransportFeeHead(tenantId)
    : null;
  const hostelHead = enrollments.some((row) => row.hostelOptedIn)
    ? await ensureHostelFeeHead(tenantId)
    : null;

  const existing = await prisma.studentFee.findMany({
    where: { tenantId, enrollmentId: { in: enrollments.map((e) => e.id) } },
    select: { enrollmentId: true },
  });
  const existingIds = new Set(existing.map((row) => row.enrollmentId));
  const toCreate = enrollments.filter((enrollment) => !existingIds.has(enrollment.id));
  const pricingMap = transportHead
    ? await (await import("../transportation/transport-fee.service.js")).resolveTransportPricingForEnrollments(
        tenantId,
        toCreate.filter((row) => row.schoolTransportOptedIn).map((row) => row.id),
      )
    : new Map();
  const hostelPricingMap = hostelHead
    ? await (await import("../hostel/hostel-fee.service.js")).resolveHostelPricingForEnrollments(
        tenantId,
        toCreate.filter((row) => row.hostelOptedIn).map((row) => row.id),
      )
    : new Map();

  if (toCreate.length) {
    await prisma.$transaction(
      toCreate.map((enrollment) => {
        let heads = enrollment.schoolTransportOptedIn
          ? appendTransportHead(
              sectionFee.feeHeads,
              transportHead,
              money(pricingMap.get(enrollment.id)?.amount || 0),
            )
          : stripTransportHead(sectionFee.feeHeads, transportHead);
        heads = enrollment.hostelOptedIn
          ? appendHostelHead(heads, hostelHead, money(hostelPricingMap.get(enrollment.id)?.amount || 0))
          : stripHostelHead(heads, hostelHead);
        const totalActual = money(heads.reduce((sum, head) => sum + money(head.amount ?? head.actualAmount), 0));
        return prisma.studentFee.create({
          data: {
            tenantId,
            enrollmentId: enrollment.id,
            allocationMethod: "equal",
            totalActualFee: totalActual,
            totalNegotiatedFee: totalActual,
            feeHeads: {
              create: heads.map((head) => ({
                feeHeadId: head.feeHeadId,
                actualAmount: head.amount ?? head.actualAmount,
                negotiatedAmount: head.amount ?? head.negotiatedAmount ?? head.actualAmount,
              })),
            },
          },
        });
      }),
    );
  }

  return {
    created: toCreate.length,
    skipped: existingIds.size,
    totalEnrollments: enrollments.length,
  };
}

async function assignSectionDefaultFee(data, tenantId) {
  const sectionId = data.sectionId;
  const academicYearId = data.academicYearId;
  if (!sectionId || !academicYearId) {
    throw new Error("Section and academic year are required.");
  }
  if (!data.heads?.length) {
    throw new Error("This section has no fee heads. Create a section fee first.");
  }

  const enrollments = await prisma.studentEnrollment.findMany({
    where: {
      tenantId,
      sectionId,
      academicYearId,
      status: "active",
    },
    select: { id: true, schoolTransportOptedIn: true, hostelOptedIn: true },
  });
  const transportHead = enrollments.some((row) => row.schoolTransportOptedIn)
    ? await ensureTransportFeeHead(tenantId)
    : null;
  const hostelHead = enrollments.some((row) => row.hostelOptedIn)
    ? await ensureHostelFeeHead(tenantId)
    : null;
  if (!enrollments.length) {
    throw new Error("No active students in this section for the selected year.");
  }

  const existing = await prisma.studentFee.findMany({
    where: { tenantId, enrollmentId: { in: enrollments.map((row) => row.id) } },
    select: { enrollmentId: true },
  });
  const existingIds = new Set(existing.map((row) => row.enrollmentId));
  const toCreate = enrollments.filter((enrollment) => !existingIds.has(enrollment.id));
  const pricingMap = transportHead
    ? await (await import("../transportation/transport-fee.service.js")).resolveTransportPricingForEnrollments(
        tenantId,
        toCreate.filter((row) => row.schoolTransportOptedIn).map((row) => row.id),
      )
    : new Map();
  const hostelPricingMap = hostelHead
    ? await (await import("../hostel/hostel-fee.service.js")).resolveHostelPricingForEnrollments(
        tenantId,
        toCreate.filter((row) => row.hostelOptedIn).map((row) => row.id),
      )
    : new Map();

  const heads = data.heads;
  const discountType = data.discountType && data.discountType !== "none" ? data.discountType : null;
  const discountValue = money(data.discountValue || 0);

  if (toCreate.length) {
    await prisma.$transaction(
      toCreate.map((enrollment) => {
        let nextHeads = enrollment.schoolTransportOptedIn
          ? appendTransportHead(heads, transportHead, money(pricingMap.get(enrollment.id)?.amount || 0))
          : stripTransportHead(heads, transportHead);
        nextHeads = enrollment.hostelOptedIn
          ? appendHostelHead(nextHeads, hostelHead, money(hostelPricingMap.get(enrollment.id)?.amount || 0))
          : stripHostelHead(nextHeads, hostelHead);
        const totalActual = money(
          nextHeads.reduce((sum, head) => sum + money(head.actualAmount ?? head.amount), 0),
        );
        const applied = applyStudentFeeDiscount({
          totalActualFee: totalActual,
          discountType,
          discountValue,
        });
        return prisma.studentFee.create({
          data: {
            tenantId,
            enrollmentId: enrollment.id,
            allocationMethod: data.allocationMethod || "equal",
            totalActualFee: totalActual,
            totalNegotiatedFee: applied.totalNegotiatedFee,
            discountType: applied.discountType,
            discountValue: applied.discountValue,
            feeHeads: {
              create: nextHeads.map((head) => ({
                feeHeadId: head.feeHeadId,
                actualAmount: head.actualAmount ?? head.amount,
                negotiatedAmount: head.negotiatedAmount ?? head.actualAmount ?? head.amount,
              })),
            },
          },
        });
      }),
    );
  }

  return {
    created: toCreate.length,
    skipped: existingIds.size,
    totalEnrollments: enrollments.length,
  };
}

// ─── Fee Payments ────────────────────────────────────────────────────────────

function mapPaymentIn(data = {}, tenantId) {
  const out = { tenantId };
  if (data.studentFeeId !== undefined) out.studentFeeId = data.studentFeeId;
  if (data.termId !== undefined) out.termId = data.termId || null;
  if (data.feeHeadId !== undefined) out.feeHeadId = data.feeHeadId || null;
  if (data.amountPaid !== undefined) out.amountPaid = data.amountPaid;
  if (data.paymentMethod !== undefined) out.paymentMethod = data.paymentMethod;
  if (data.transactionId !== undefined) out.transactionId = data.transactionId || null;
  if (data.status !== undefined) out.status = data.status || "paid";
  if (data.paymentDate !== undefined) out.paymentDate = new Date(data.paymentDate);
  if (data.remarks !== undefined) out.remarks = data.remarks || null;
  if (data.collectedById !== undefined) out.collectedById = data.collectedById || null;
  return out;
}

function mapPaymentOut(row) {
  if (!row) return null;
  return {
    id: row.id,
    tenantId: row.tenantId,
    studentFeeId: row.studentFeeId,
    termId: row.termId,
    feeHeadId: row.feeHeadId,
    amountPaid: money(row.amountPaid),
    receiptNumber: receiptNumber(row.id, row.paymentDate),
    refundedAmount: money((row.refunds || []).reduce((sum, refund) => sum + money(refund.amount), 0)),
    paymentMethod: row.paymentMethod,
    transactionId: row.transactionId,
    status: row.status,
    paymentDate: row.paymentDate,
    remarks: row.remarks,
    collectedById: row.collectedById,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    studentFee: row.studentFee
      ? {
          id: row.studentFee.id,
          totalActualFee: money(row.studentFee.totalActualFee),
          totalNegotiatedFee: money(row.studentFee.totalNegotiatedFee),
          enrollment: row.studentFee.enrollment
            ? {
                id: row.studentFee.enrollment.id,
                rollNumber: row.studentFee.enrollment.rollNumber,
                student: row.studentFee.enrollment.student
                  ? { id: row.studentFee.enrollment.student.id, firstName: row.studentFee.enrollment.student.firstName, lastName: row.studentFee.enrollment.student.lastName }
                  : null,
              }
            : null,
        }
      : null,
    term: row.term
      ? { id: row.term.id, name: row.term.name, dueDate: row.term.dueDate, sortOrder: row.term.sortOrder }
      : null,
    feeHead: row.feeHead
      ? { id: row.feeHead.id, name: row.feeHead.name }
      : null,
    collectedBy: row.collectedBy
      ? { id: row.collectedBy.id, fullName: row.collectedBy.fullName }
      : null,
  };
}

const paymentInclude = {
  studentFee: { include: { enrollment: { include: { student: true } } } },
  term: true,
  feeHead: true,
  collectedBy: true,
  refunds: true,
};

async function voidLedgerByReference(tx, tenantId, referenceType, referenceId, reason) {
  await tx.accountTransaction.updateMany({
    where: { tenantId, referenceType, referenceId, isVoided: false },
    data: {
      isVoided: true,
      voidReason: reason,
      voidedAt: new Date(),
    },
  });
}

async function syncLedgerAmount(tx, tenantId, referenceType, referenceId, amount, transactionDate) {
  await tx.accountTransaction.updateMany({
    where: { tenantId, referenceType, referenceId, isVoided: false },
    data: {
      amount,
      ...(transactionDate ? { transactionDate } : {}),
    },
  });
}

async function createPayment(data, tenantId) {
  const payload = mapPaymentIn(data, tenantId);
  const amount = money(payload.amountPaid);
  if (amount <= 0) throw new Error("Payment amount must be greater than 0.");
  if (!payload.studentFeeId) throw new Error("Student fee is required.");
  if (!payload.paymentMethod) throw new Error("Payment method is required.");
  if (!payload.paymentDate) payload.paymentDate = new Date();
  payload.amountPaid = amount;
  payload.status = payload.status || "paid";

  const result = await prisma.$transaction(async (tx) => {
    const studentFee = await tx.studentFee.findFirst({
      where: { id: payload.studentFeeId, tenantId },
      include: {
        payments: { include: { refunds: true } },
        enrollment: { select: { academicYearId: true, sectionId: true } },
      },
    });
    if (!studentFee) throw new Error("Student fee not found.");

    if (payload.transactionId) {
      const duplicate = await tx.feePayment.findFirst({
        where: { tenantId, transactionId: payload.transactionId },
        select: { id: true },
      });
      if (duplicate) throw new Error("A payment with this transaction ID already exists.");
    }

    const outstanding = computeBalance(studentFee.totalNegotiatedFee, studentFee.payments);
    if (amount > outstanding) {
      throw new Error(`Amount exceeds outstanding balance of ₹${outstanding.toLocaleString("en-IN")}.`);
    }

    if (payload.termId) {
      const term = await tx.feeTerm.findFirst({
        where: { id: payload.termId, tenantId },
        include: { sectionFee: { select: { sectionId: true, academicYearId: true } } },
      });
      if (!term) throw new Error("Fee term not found.");
      if (
        term.sectionFee &&
        (term.sectionFee.sectionId !== studentFee.enrollment?.sectionId ||
          term.sectionFee.academicYearId !== studentFee.enrollment?.academicYearId)
      ) {
        throw new Error("Fee term does not belong to this student's section and academic year.");
      }
    }

    const payment = await tx.feePayment.create({
      data: payload,
      include: paymentInclude,
    });

    const category = await resolveStudentFeesCategory(tenantId, tx);
    const settlement = await ensureCategory(tx, tenantId, settlementBook(payload.paymentMethod));
    await postPair(tx, {
      tenantId,
      amount,
      description: "Fee payment received",
      transactionDate: payload.paymentDate,
      debitCategoryId: settlement.id,
      creditCategoryId: category.id,
      referenceType: "fee_payment",
      referenceId: payment.id,
      partyType: "student",
      partyId: studentFee.enrollmentId,
    });

    return payment;
  });

  const mapped = mapPaymentOut(result);

  try {
    const { notifyFeePaymentReceived } = await import("./fee-notifications.js");
    await notifyFeePaymentReceived(mapped, tenantId);
  } catch {
    // non-fatal
  }

  return mapped;
}

async function getPaymentById(id, tenantId) {
  const payment = await prisma.feePayment.findFirst({
    where: { id, tenantId },
    include: paymentInclude,
  });
  return mapPaymentOut(payment);
}

function paymentDateBound(value, endOfDay) {
  if (!value) return null;
  const match = String(value).slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    return endOfDay
      ? new Date(year, month - 1, day, 23, 59, 59, 999)
      : new Date(year, month - 1, day, 0, 0, 0, 0);
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  if (endOfDay) parsed.setHours(23, 59, 59, 999);
  else parsed.setHours(0, 0, 0, 0);
  return parsed;
}

/**
 * Parse receipt / free-text payment search.
 * Receipt format: RCP-YYYYMMDD-<first 8 hex of payment uuid without dashes>
 */
function parsePaymentSearchQuery(raw) {
  const q = String(raw || "").trim();
  if (!q) return null;
  const upper = q.toUpperCase();

  const fullReceipt = upper.match(/^RCP-(\d{8})-([A-F0-9]{1,8})$/);
  if (fullReceipt) {
    return { kind: "receipt", dateStamp: fullReceipt[1], idPrefix: fullReceipt[2].toLowerCase() };
  }
  const shortReceipt = upper.match(/^RCP-([A-F0-9]{1,8})$/);
  if (shortReceipt) {
    return { kind: "receipt", idPrefix: shortReceipt[1].toLowerCase() };
  }
  // Bare receipt suffix (8 hex) — treat as payment id prefix when no spaces
  if (/^[A-F0-9]{6,8}$/i.test(q)) {
    return { kind: "receipt", idPrefix: q.toLowerCase() };
  }
  // Full or partial UUID (enrollment / payment id)
  if (/^[0-9a-f-]{8,36}$/i.test(q) && q.includes("-")) {
    return { kind: "uuid", value: q.toLowerCase() };
  }
  return { kind: "text", value: q };
}

function paymentDateFromStamp(stamp) {
  if (!stamp || !/^\d{8}$/.test(stamp)) return null;
  const year = Number(stamp.slice(0, 4));
  const month = Number(stamp.slice(4, 6));
  const day = Number(stamp.slice(6, 8));
  if (!year || !month || !day) return null;
  return {
    gte: new Date(year, month - 1, day, 0, 0, 0, 0),
    lte: new Date(year, month - 1, day, 23, 59, 59, 999),
  };
}

async function getAllPayments(tenantId, filters = {}) {
  const where = { tenantId };
  if (filters.studentFeeId) where.studentFeeId = filters.studentFeeId;
  if (filters.termId) where.termId = filters.termId;
  if (filters.status) where.status = filters.status;
  if (filters.paymentMethod) where.paymentMethod = filters.paymentMethod;

  const refundableOnly =
    filters.refundableOnly === true ||
    filters.refundableOnly === "true" ||
    filters.refundableOnly === "1";

  if (refundableOnly) {
    // Fully cancelled payments are never refundable
    where.status = filters.status || { not: "cancelled" };
  }

  const from = paymentDateBound(filters.from, false);
  const to = paymentDateBound(filters.to, true);
  if (from || to) {
    where.paymentDate = {};
    if (from) where.paymentDate.gte = from;
    if (to) where.paymentDate.lte = to;
  }

  const enrollment = {};
  if (filters.sectionId) enrollment.sectionId = filters.sectionId;
  if (filters.gradeId) enrollment.gradeId = filters.gradeId;
  if (filters.academicYearId) enrollment.academicYearId = filters.academicYearId;
  if (filters.courseId) enrollment.grade = { courseId: filters.courseId };

  const parsed = parsePaymentSearchQuery(filters.q || filters.search || "");
  const andClauses = [];

  if (parsed?.kind === "receipt") {
    if (parsed.idPrefix) {
      andClauses.push({ id: { startsWith: parsed.idPrefix } });
    }
    if (parsed.dateStamp) {
      const range = paymentDateFromStamp(parsed.dateStamp);
      if (range) {
        where.paymentDate = {
          ...(where.paymentDate || {}),
          gte: where.paymentDate?.gte && where.paymentDate.gte > range.gte ? where.paymentDate.gte : range.gte,
          lte: where.paymentDate?.lte && where.paymentDate.lte < range.lte ? where.paymentDate.lte : range.lte,
        };
      }
    }
  } else if (parsed?.kind === "uuid") {
    andClauses.push({
      OR: [
        { id: parsed.value },
        { id: { startsWith: parsed.value } },
        { studentFee: { enrollmentId: parsed.value } },
        { studentFee: { enrollment: { id: parsed.value } } },
      ],
    });
  } else if (parsed?.kind === "text") {
    const text = parsed.value;
    andClauses.push({
      OR: [
        { transactionId: { contains: text, mode: "insensitive" } },
        {
          studentFee: {
            enrollment: {
              OR: [
                { id: text },
                { rollNumber: { contains: text, mode: "insensitive" } },
                {
                  student: {
                    OR: [
                      { firstName: { contains: text, mode: "insensitive" } },
                      { lastName: { contains: text, mode: "insensitive" } },
                      { admissionNumber: { contains: text, mode: "insensitive" } },
                    ],
                  },
                },
              ],
            },
          },
        },
      ],
    });
  }

  if (Object.keys(enrollment).length) {
    // Merge hierarchy with any studentFee conditions from search
    const existingStudentFee = where.studentFee || {};
    where.studentFee = {
      ...existingStudentFee,
      enrollment: {
        ...(existingStudentFee.enrollment || {}),
        ...enrollment,
      },
    };
  }

  if (andClauses.length) {
    where.AND = [...(where.AND || []), ...andClauses];
  }

  const rawLimit = filters.limit != null ? Number(filters.limit) : null;
  const limit =
    rawLimit != null && Number.isFinite(rawLimit) && rawLimit > 0
      ? Math.min(Math.floor(rawLimit), 50)
      : null;

  // When refundableOnly, over-fetch then filter remaining balance (refunds are included).
  const take = limit != null ? (refundableOnly ? Math.min(limit * 5, 100) : limit) : undefined;

  const payments = await prisma.feePayment.findMany({
    where,
    include: paymentInclude,
    orderBy: [{ paymentDate: "desc" }, { createdAt: "desc" }],
    ...(take != null ? { take } : {}),
  });

  let mapped = payments.map(mapPaymentOut);

  if (refundableOnly) {
    mapped = mapped.filter((p) => {
      const remaining = (p.amountPaid || 0) - (p.refundedAmount || 0);
      return remaining > 0.0001 && p.status !== "cancelled";
    });
  }

  if (limit != null && mapped.length > limit) {
    mapped = mapped.slice(0, limit);
  }

  return mapped;
}

async function updatePayment(id, data, tenantId) {
  const payload = mapPaymentIn(data, tenantId);

  const payment = await prisma.$transaction(async (tx) => {
    const existing = await tx.feePayment.findFirst({
      where: { id, tenantId },
      include: { refunds: true, studentFee: { include: { payments: { include: { refunds: true } } } } },
    });
    if (!existing) throw new Error("Payment not found.");
    if (existing.refunds?.length) {
      throw new Error("Cannot edit a payment that has refunds.");
    }

    if (payload.amountPaid !== undefined) {
      const amount = money(payload.amountPaid);
      if (amount <= 0) throw new Error("Payment amount must be greater than 0.");
      const otherPayments = (existing.studentFee?.payments || []).filter((row) => row.id !== id);
      const outstandingWithoutThis = computeBalance(existing.studentFee.totalNegotiatedFee, otherPayments);
      if (amount > outstandingWithoutThis) {
        throw new Error(`Amount exceeds outstanding balance of ₹${outstandingWithoutThis.toLocaleString("en-IN")}.`);
      }
      payload.amountPaid = amount;
    }

    if (payload.transactionId) {
      const duplicate = await tx.feePayment.findFirst({
        where: { tenantId, transactionId: payload.transactionId, NOT: { id } },
        select: { id: true },
      });
      if (duplicate) throw new Error("A payment with this transaction ID already exists.");
    }

    const updated = await tx.feePayment.update({
      where: { id, tenantId },
      data: payload,
      include: paymentInclude,
    });

    if (payload.amountPaid !== undefined || payload.paymentDate !== undefined) {
      await syncLedgerAmount(
        tx,
        tenantId,
        "fee_payment",
        id,
        updated.amountPaid,
        updated.paymentDate,
      );
    }

    if (payload.paymentMethod !== undefined) {
      const lines = await tx.accountTransaction.findMany({
        where: { tenantId, referenceType: "fee_payment", referenceId: id, isVoided: false },
        select: { id: true, type: true },
      });
      const debit = lines.find((line) => line.type === "debit");
      const credit = lines.find((line) => line.type === "credit");
      if (debit && credit) {
        const settlement = await ensureCategory(tx, tenantId, settlementBook(updated.paymentMethod));
        await tx.accountTransaction.update({
          where: { id: debit.id },
          data: { categoryId: settlement.id },
        });
      }
    }

    return updated;
  });

  return mapPaymentOut(payment);
}

async function deletePayment(id, tenantId) {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.feePayment.findFirst({
      where: { id, tenantId },
      include: { refunds: true },
    });
    if (!existing) throw new Error("Payment not found.");
    if (existing.refunds?.length) {
      throw new Error("Cannot delete a payment that has refunds.");
    }
    await voidLedgerByReference(tx, tenantId, "fee_payment", id, "Payment deleted");
    await tx.feePayment.delete({ where: { id, tenantId } });
  });
  return { id };
}

// ─── Fee Refunds ─────────────────────────────────────────────────────────────

function mapRefundIn(data = {}, tenantId) {
  const out = { tenantId };
  if (data.paymentId !== undefined) out.paymentId = data.paymentId;
  if (data.amount !== undefined) out.amount = data.amount;
  if (data.reason !== undefined) out.reason = data.reason;
  if (data.refundDate !== undefined) out.refundDate = new Date(data.refundDate);
  if (data.processedById !== undefined) out.processedById = data.processedById || null;
  return out;
}

function mapRefundOut(row) {
  if (!row) return null;
  return {
    id: row.id,
    tenantId: row.tenantId,
    paymentId: row.paymentId,
    amount: money(row.amount),
    reason: row.reason,
    refundDate: row.refundDate,
    processedById: row.processedById,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    payment: row.payment
      ? {
          id: row.payment.id,
          amountPaid: money(row.payment.amountPaid),
          paymentMethod: row.payment.paymentMethod,
          transactionId: row.payment.transactionId,
          studentFee: row.payment.studentFee
            ? {
                id: row.payment.studentFee.id,
                enrollment: row.payment.studentFee.enrollment
                  ? {
                      id: row.payment.studentFee.enrollment.id,
                      student: row.payment.studentFee.enrollment.student
                        ? { id: row.payment.studentFee.enrollment.student.id, firstName: row.payment.studentFee.enrollment.student.firstName, lastName: row.payment.studentFee.enrollment.student.lastName }
                        : null,
                    }
                  : null,
              }
            : null,
        }
      : null,
    processedBy: row.processedBy
      ? { id: row.processedBy.id, fullName: row.processedBy.fullName }
      : null,
  };
}

const refundInclude = {
  payment: { include: { studentFee: { include: { enrollment: { include: { student: true } } } } } },
  processedBy: true,
};

async function createRefund(data, tenantId) {
  const payload = mapRefundIn(data, tenantId);
  const amount = money(payload.amount);
  if (amount <= 0) throw new Error("Refund amount must be greater than 0.");
  if (!payload.paymentId) throw new Error("Payment is required.");
  if (!payload.reason || !String(payload.reason).trim()) throw new Error("Refund reason is required.");
  if (!payload.refundDate) payload.refundDate = new Date();
  payload.amount = amount;

  const result = await prisma.$transaction(async (tx) => {
    const payment = await tx.feePayment.findFirst({
      where: { id: payload.paymentId, tenantId },
      include: { refunds: true },
    });
    if (!payment) throw new Error("Payment not found.");
    if (payment.status === "cancelled") throw new Error("Cannot refund a cancelled payment.");

    const remaining = refundableOnPayment(payment);
    if (amount > remaining) {
      throw new Error(`Refund exceeds remaining refundable amount of ₹${remaining.toLocaleString("en-IN")}.`);
    }

    const refund = await tx.feeRefund.create({
      data: payload,
      include: refundInclude,
    });

    const leftover = money(remaining - amount);
    await tx.feePayment.update({
      where: { id: payment.id, tenantId },
      data: { status: leftover <= 0 ? "refunded" : "partial" },
    });

    const category = await resolveStudentFeesCategory(tenantId, tx);
    const settlement = await ensureCategory(tx, tenantId, settlementBook(payment.paymentMethod));
    await postPair(tx, {
      tenantId,
      amount,
      description: "Fee refund issued",
      transactionDate: payload.refundDate,
      debitCategoryId: category.id,
      creditCategoryId: settlement.id,
      referenceType: "fee_refund",
      referenceId: refund.id,
    });

    return refund;
  });

  return mapRefundOut(result);
}

async function getRefundById(id, tenantId) {
  const refund = await prisma.feeRefund.findFirst({
    where: { id, tenantId },
    include: refundInclude,
  });
  return mapRefundOut(refund);
}

async function getAllRefunds(tenantId, filters = {}) {
  const where = { tenantId };
  if (filters.paymentId) where.paymentId = filters.paymentId;

  const refunds = await prisma.feeRefund.findMany({
    where,
    include: {
      payment: { include: { studentFee: { include: { enrollment: { include: { student: true } } } } } },
      processedBy: true,
    },
    orderBy: { refundDate: "desc" },
  });
  return refunds.map(mapRefundOut);
}

// ─── Dashboard / Summary ─────────────────────────────────────────────────────

async function getFeeSummary(tenantId, filters = {}) {
  const where = { tenantId };

  const totalCollected = await prisma.feePayment.aggregate({
    where: { ...where, status: { in: ["paid", "partial"] } },
    _sum: { amountPaid: true },
  });

  const totalRefunded = await prisma.feeRefund.aggregate({
    where,
    _sum: { amount: true },
  });

  const totalNegotiated = await prisma.studentFee.aggregate({
    where,
    _sum: { totalNegotiatedFee: true },
  });

  const totalActual = await prisma.studentFee.aggregate({
    where,
    _sum: { totalActualFee: true },
  });

  const pendingPayments = await prisma.feePayment.count({
    where: { ...where, status: "pending" },
  });

  const totalPayments = await prisma.feePayment.count({
    where,
  });

  // Phase 2: opportunistic overdue scan (cooldown prevents spam)
  try {
    const { notifyOverdueFeeBalances } = await import("./fee-notifications.js");
    // fire-and-forget so dashboard stays fast
    notifyOverdueFeeBalances(tenantId).catch(() => {});
  } catch {
    // non-fatal
  }

  return {
    totalCollected: money(totalCollected._sum.amountPaid || 0),
    totalRefunded: money(totalRefunded._sum.amount || 0),
    totalNegotiatedFee: money(totalNegotiated._sum.totalNegotiatedFee || 0),
    totalActualFee: money(totalActual._sum.totalActualFee || 0),
    pendingPayments,
    totalPayments,
  };
}

export default {
  // Fee Heads
  createFeeHead,
  getFeeHeadById,
  getAllFeeHeads,
  updateFeeHead,
  deleteFeeHead,

  // Section Fees
  createSectionFee,
  getSectionFeeById,
  getAllSectionFees,
  updateSectionFee,
  deleteSectionFee,

  // Student Fees
  createStudentFee,
  getStudentFeeById,
  getAllStudentFees,
  updateStudentFee,
  deleteStudentFee,
  applyTransportFeeSnapshot,
  getEnrollmentTransportFee,
  applyHostelFeeSnapshot,
  getEnrollmentHostelFee,
  assignSectionFeeToStudents,
  assignSectionDefaultFee,
  sendDueIntimation,
  sendDueIntimations,

  // Payments
  createPayment,
  getPaymentById,
  getAllPayments,
  updatePayment,
  deletePayment,

  // Refunds
  createRefund,
  getRefundById,
  getAllRefunds,

  // Summary
  getFeeSummary,
};
