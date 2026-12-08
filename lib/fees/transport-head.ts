export const TRANSPORT_FEE_HEAD_CODE = "transport"

export type TransportFeeHeadLike = {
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

export function findTransportFeeHead<T extends TransportFeeHeadLike>(heads: T[] | undefined | null): T | null {
  if (!heads?.length) return null
  return (
    heads.find((head) => head.code === TRANSPORT_FEE_HEAD_CODE) ||
    heads.find((head) => /^(transportation|transport)$/i.test(head.name || "")) ||
    null
  )
}

export function withTransportFeeHead<T extends FeeHeadLine>(
  heads: T[] | undefined | null,
  transportHead: TransportFeeHeadLike | null | undefined,
  optedIn: boolean,
): T[] {
  const list = Array.isArray(heads) ? [...heads] : []
  if (!optedIn || !transportHead) return list
  if (list.some((head) => head.feeHeadId === transportHead.id)) return list
  list.push({
    feeHeadId: transportHead.id,
    amount: 0,
    actualAmount: 0,
    negotiatedAmount: 0,
    feeHead: { id: transportHead.id, name: transportHead.name },
  } as T)
  return list
}
