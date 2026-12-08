export function studentFeeDiscount(fee: {
  totalActualFee?: number | null
  totalNegotiatedFee?: number | null
  discountAmount?: number | null
  discountPercent?: number | null
}) {
  const actual = Number(fee.totalActualFee || 0)
  const negotiated = Number(fee.totalNegotiatedFee || 0)
  const amount = fee.discountAmount != null
    ? Number(fee.discountAmount)
    : Math.max(0, actual - negotiated)
  const percent = fee.discountPercent != null
    ? Number(fee.discountPercent)
    : actual > 0
      ? Math.round((amount / actual) * 10000) / 100
      : 0
  return { amount, percent }
}

export function applyStudentFeeDiscount(input: {
  totalActualFee?: number | null
  discountType?: string | null
  discountValue?: number | null
}) {
  const actual = Number(input.totalActualFee || 0)
  const type = input.discountType && input.discountType !== "none" ? input.discountType : null
  const value = Number(input.discountValue || 0)
  if (!type) {
    return { discountType: null as string | null, discountValue: 0, discountAmount: 0, totalNegotiatedFee: actual }
  }
  const raw = type === "percentage" ? (value / 100) * actual : value
  const discountAmount = Math.min(Math.max(raw, 0), actual)
  return {
    discountType: type,
    discountValue: value,
    discountAmount,
    totalNegotiatedFee: Math.round((actual - discountAmount) * 100) / 100,
  }
}

export function formatStudentFeeDiscount(fee: {
  totalActualFee?: number | null
  totalNegotiatedFee?: number | null
  discountAmount?: number | null
  discountPercent?: number | null
}) {
  const { amount, percent } = studentFeeDiscount(fee)
  if (amount <= 0 && percent <= 0) return "—"
  const pct = Number(percent.toFixed(2)).toString()
  return `${pct}% (₹${amount.toLocaleString("en-IN")})`
}
