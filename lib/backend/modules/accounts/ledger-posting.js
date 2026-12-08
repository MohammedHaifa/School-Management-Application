/** Standard school books and the two lines every new money event writes. */

export const ACCOUNT_GROUPS = ["asset", "liability", "income", "expense"]

export const BOOKS = {
  cash: { name: "Cash", group: "asset", description: "Cash in hand", sortOrder: 1 },
  bank: { name: "Bank", group: "asset", description: "Bank, UPI, card, cheque, and transfer balances", sortOrder: 2 },
  studentFees: { name: "Student Fees", group: "income", description: "Fee collections and refunds", sortOrder: 10 },
  salary: { name: "Salary", group: "expense", description: "Employee salary payments", sortOrder: 11 },
  pocketMoney: { name: "Pocket Money", group: "liability", description: "Parent deposits held for students", sortOrder: 20 },
}

export function isAccountGroup(value) {
  return ACCOUNT_GROUPS.includes(value)
}

/** Cash stays in Cash. Every other collected method goes to Bank. */
export function settlementBook(method) {
  return String(method || "").trim().toLowerCase() === "cash" ? BOOKS.cash : BOOKS.bank
}

export async function ensureCategory(tx, tenantId, spec, createdById = null) {
  const existing = await tx.accountCategory.findFirst({
    where: { tenantId, name: spec.name },
  })
  if (!existing) {
    return tx.accountCategory.create({
      data: {
        tenantId,
        name: spec.name,
        group: spec.group,
        description: spec.description,
        sortOrder: spec.sortOrder,
        isActive: true,
        createdById: createdById || null,
      },
    })
  }
  if (!existing.group && spec.group) {
    return tx.accountCategory.update({
      where: { id: existing.id },
      data: { group: spec.group },
    })
  }
  return existing
}

export async function ensureStandardCategories(tx, tenantId, createdById = null) {
  const rows = []
  for (const spec of Object.values(BOOKS)) {
    rows.push(await ensureCategory(tx, tenantId, spec, createdById))
  }
  return rows
}

export async function postPair(tx, {
  tenantId,
  amount,
  description,
  transactionDate,
  debitCategoryId,
  creditCategoryId,
  referenceType,
  referenceId,
  partyType = null,
  partyId = null,
  partyName = null,
  createdById = null,
}) {
  const shared = {
    tenantId,
    amount,
    description: description || null,
    transactionDate,
    referenceType,
    referenceId,
    partyType,
    partyId,
    partyName,
    createdById,
  }
  const debit = await tx.accountTransaction.create({
    data: { ...shared, categoryId: debitCategoryId, type: "debit" },
  })
  const credit = await tx.accountTransaction.create({
    data: { ...shared, categoryId: creditCategoryId, type: "credit" },
  })
  return { debit, credit }
}
