/** Paid / partial collections count toward dues. Pending / cancelled / refunded rows do not. */
export const COUNTS_AS_PAID = new Set(["paid", "partial"]);

export function money(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.round(v * 100) / 100;
}

export function computeFeeTotals(payments = []) {
  let totalPaid = 0;
  let totalRefunded = 0;
  for (const payment of payments) {
    if (COUNTS_AS_PAID.has(payment.status)) {
      totalPaid = money(totalPaid + money(payment.amountPaid));
    }
    for (const refund of payment.refunds || []) {
      totalRefunded = money(totalRefunded + money(refund.amount));
    }
  }
  return {
    totalPaid,
    totalRefunded,
    netPaid: money(totalPaid - totalRefunded),
  };
}

export function computeBalance(negotiatedFee, payments = []) {
  const { totalPaid, totalRefunded } = computeFeeTotals(payments);
  return money(money(negotiatedFee) - totalPaid + totalRefunded);
}

export function refundedOnPayment(payment) {
  return money((payment?.refunds || []).reduce((sum, refund) => sum + money(refund.amount), 0));
}

export function refundableOnPayment(payment) {
  return money(money(payment?.amountPaid) - refundedOnPayment(payment));
}

/** Most recently passed term due date, limited to the enrollment's academic year. */
export function findOverdueTerm(sectionFees, academicYearId, now = new Date()) {
  let overdue = null;
  for (const sectionFee of sectionFees || []) {
    if (academicYearId && sectionFee.academicYearId && sectionFee.academicYearId !== academicYearId) {
      continue;
    }
    for (const term of sectionFee.terms || []) {
      if (!term.dueDate) continue;
      const due = new Date(term.dueDate);
      if (due < now && (!overdue || due > new Date(overdue.dueDate))) {
        overdue = term;
      }
    }
  }
  return overdue;
}

export function collectionStatus(balance, overdueTerm) {
  if (money(balance) <= 0) return "paid";
  if (overdueTerm) return "overdue";
  return "due";
}

export function feeDiscountSummary(actual, negotiated) {
  const actualAmt = money(actual);
  const negotiatedAmt = money(negotiated);
  const amount = money(Math.max(0, actualAmt - negotiatedAmt));
  const percent = actualAmt > 0 ? money((amount / actualAmt) * 100) : 0;
  return { amount, percent };
}

/** Apply discount type/value to actual fee. `none` / empty type means no discount. */
export function applyStudentFeeDiscount({ totalActualFee, discountType, discountValue }) {
  const actual = money(totalActualFee);
  const type = discountType && discountType !== "none" ? discountType : null;
  const value = money(discountValue);
  if (!type) {
    return { discountType: null, discountValue: 0, discountAmount: 0, totalNegotiatedFee: actual };
  }
  const raw = type === "percentage" ? money((value / 100) * actual) : value;
  const discountAmount = money(Math.min(Math.max(raw, 0), actual));
  return {
    discountType: type,
    discountValue: value,
    discountAmount,
    totalNegotiatedFee: money(actual - discountAmount),
  };
}

/** Next future due date, limited to the enrollment's academic year when known. */
export function findNextDueDate(sectionFees, academicYearId, now = new Date()) {
  let next = null;
  for (const sectionFee of sectionFees || []) {
    if (academicYearId && sectionFee.academicYearId && sectionFee.academicYearId !== academicYearId) {
      continue;
    }
    for (const term of sectionFee.terms || []) {
      if (!term.dueDate) continue;
      const due = new Date(term.dueDate);
      if (due >= now && (!next || due < new Date(next))) {
        next = term.dueDate;
      }
    }
  }
  return next;
}

export function sectionFeeForYear(sectionFees, academicYearId) {
  if (!sectionFees?.length) return null;
  if (academicYearId) {
    return sectionFees.find((row) => row.academicYearId === academicYearId) || null;
  }
  return sectionFees[0] || null;
}

function receiptDateStamp(paymentDate) {
  const date = paymentDate ? new Date(paymentDate) : null;
  if (!date || Number.isNaN(date.getTime())) return null;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}${month}${day}`;
}

export function receiptNumber(paymentId, paymentDate) {
  if (!paymentId) return null;
  const suffix = String(paymentId).replace(/-/g, "").slice(0, 8).toUpperCase();
  const stamp = receiptDateStamp(paymentDate);
  return stamp ? `RCP-${stamp}-${suffix}` : `RCP-${suffix}`;
}
