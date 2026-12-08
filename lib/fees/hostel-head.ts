export const HOSTEL_FEE_HEAD_CODE = "hostel"

export type HostelFeeHeadLike = {
  id: string
  name: string
  code?: string | null
}

export type FeeHeadLine = {
  feeHeadId: string
  amount?: number
  actualAmount?: number
  negotiatedAmount?: number
  feeHead?: { id: string; name: string } | null
}

export function findHostelFeeHead<T extends HostelFeeHeadLike>(heads: T[] | undefined | null): T | null {
  if (!heads?.length) return null
  return (
    heads.find((head) => head.code === HOSTEL_FEE_HEAD_CODE) ||
    heads.find((head) => /^(hostel|hostel fee)$/i.test(head.name || "")) ||
    null
  )
}

export function withHostelFeeHead<T extends FeeHeadLine>(
  heads: T[] | undefined | null,
  hostelHead: HostelFeeHeadLike | null | undefined,
  optedIn: boolean,
): T[] {
  const list = Array.isArray(heads) ? [...heads] : []
  if (!optedIn || !hostelHead) return list
  if (list.some((head) => head.feeHeadId === hostelHead.id)) return list
  list.push({
    feeHeadId: hostelHead.id,
    amount: 0,
    actualAmount: 0,
    negotiatedAmount: 0,
    feeHead: { id: hostelHead.id, name: hostelHead.name },
  } as T)
  return list
}
