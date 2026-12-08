/** Cash-basis school statements. Amounts are rupees rounded to paise. */

export const UNPOSTED = "Earlier entries not posted to cash or bank"

export function rupees(value) {
  const amount = Number(value)
  if (!Number.isFinite(amount)) return 0
  return Math.round((amount + Number.EPSILON) * 100) / 100
}

function add(map, key, field, amount) {
  const row = map.get(key)
  row[field] = rupees(row[field] + amount)
}

function blankCategory(category) {
  return {
    categoryId: category.id,
    name: category.name,
    group: category.group,
    debit: 0,
    credit: 0,
  }
}

/**
 * @param {Array<{ categoryId: string, type: "debit"|"credit", amount: number, referenceType?: string|null, referenceId?: string|null, isVoided?: boolean }>} lines
 * @param {Array<{ id: string, name: string, group: string|null }>} categories
 */
export function buildStatements(lines, categories) {
  const byId = new Map(categories.filter((category) => category.group).map((category) => [category.id, category]))
  const kept = (lines || []).filter((line) => !line.isVoided && byId.has(line.categoryId))
  const groups = new Map()
  let solo = 0
  for (const line of kept) {
    // A shared reference is one event. Lines with no reference stay separate,
    // so two old one-sided rows are not treated as a pair.
    const ref = line.referenceType && line.referenceId ? `${line.referenceType}:${line.referenceId}` : null
    const bucket = ref || `solo:${solo++}`
    if (!groups.has(bucket)) groups.set(bucket, [])
    groups.get(bucket).push(line)
  }

  const totals = new Map()
  for (const category of byId.values()) totals.set(category.id, blankCategory(category))
  let unpostedDebit = 0
  let unpostedCredit = 0

  for (const bucket of groups.values()) {
    const hasDebit = bucket.some((line) => line.type === "debit")
    const hasCredit = bucket.some((line) => line.type === "credit")
    const paired = hasDebit && hasCredit
    for (const line of bucket) {
      const amount = rupees(line.amount)
      add(totals, line.categoryId, line.type, amount)
      if (!paired) {
        if (line.type === "debit") unpostedCredit = rupees(unpostedCredit + amount)
        else unpostedDebit = rupees(unpostedDebit + amount)
      }
    }
  }

  const rows = [...totals.values()].filter((row) => row.debit !== 0 || row.credit !== 0)
  const ofGroup = (group) => rows.filter((row) => row.group === group)
  const net = (row, normal) => rupees(normal === "debit" ? row.debit - row.credit : row.credit - row.debit)
  const sumNet = (group, normal) => rupees(ofGroup(group).reduce((total, row) => total + net(row, normal), 0))

  const income = sumNet("income", "credit")
  const expense = sumNet("expense", "debit")
  const surplus = rupees(income - expense)
  const assets = sumNet("asset", "debit")
  const liabilities = sumNet("liability", "credit")
  const unposted = rupees(unpostedDebit - unpostedCredit)

  const cashNames = new Set(["Cash", "Bank"])
  const cashRows = ofGroup("asset").filter((row) => cashNames.has(row.name))
  const receipts = rupees(cashRows.reduce((total, row) => total + row.debit, 0))
  const payments = rupees(cashRows.reduce((total, row) => total + row.credit, 0))

  const line = (row, normal) => ({
    name: row.name,
    group: row.group,
    debit: row.debit,
    credit: row.credit,
    amount: net(row, normal),
  })

  return {
    receipts: {
      title: "Receipts and Payments",
      rows: cashRows.map((row) => line(row, "debit")),
      receipts,
      payments,
      balance: rupees(receipts - payments),
    },
    income: {
      title: "Income and Expenditure",
      income: ofGroup("income").map((row) => line(row, "credit")),
      expense: ofGroup("expense").map((row) => line(row, "debit")),
      incomeTotal: income,
      expenseTotal: expense,
      surplus,
    },
    trial: {
      title: "Trial Balance",
      rows: [
        ...rows.map((row) => ({ name: row.name, group: row.group, debit: row.debit, credit: row.credit })),
        ...(unpostedDebit || unpostedCredit
          ? [{ name: UNPOSTED, group: null, debit: unpostedDebit, credit: unpostedCredit }]
          : []),
      ],
      debit: rupees(rows.reduce((total, row) => total + row.debit, 0) + unpostedDebit),
      credit: rupees(rows.reduce((total, row) => total + row.credit, 0) + unpostedCredit),
    },
    balance: {
      title: "Balance Sheet",
      assets: [
        ...ofGroup("asset").map((row) => line(row, "debit")),
        ...(unposted !== 0 ? [{ name: UNPOSTED, group: "asset", debit: unpostedDebit, credit: unpostedCredit, amount: unposted }] : []),
      ],
      liabilities: ofGroup("liability").map((row) => line(row, "credit")),
      assetTotal: rupees(assets + unposted),
      liabilityTotal: liabilities,
      surplus,
      balances: rupees(assets + unposted) === rupees(liabilities + surplus),
    },
  }
}

export const STATEMENT_REPORTS = ["receipts", "income", "trial", "balance"]

function parseBound(value, end) {
  const text = String(value ?? "").trim()
  if (!text) return null
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
  if (dateOnly) {
    const year = Number(dateOnly[1])
    const month = Number(dateOnly[2])
    const day = Number(dateOnly[3])
    if (month < 1 || month > 12 || day < 1 || day > 31) return null
    const date = end
      ? new Date(year, month - 1, day, 23, 59, 59, 999)
      : new Date(year, month - 1, day, 0, 0, 0, 0)
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null
    return date
  }
  const parsed = new Date(text)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed
}

/** Full local days. Missing or invalid bounds return null so the caller can send an empty statement. */
export function statementRange(from, to) {
  if (!from || !to) return null
  let start = parseBound(from, false)
  let end = parseBound(to, true)
  if (!start || !end) return null
  if (start > end) {
    start = parseBound(to, false)
    end = parseBound(from, true)
    if (!start || !end || start > end) return null
  }
  return { from: start, to: end }
}

function accountColumns(amountLabel) {
  return [
    { key: "name", label: "Account" },
    { key: "amount", label: amountLabel, align: "right" },
  ]
}

/**
 * One printable layout for PDF and Excel. Amounts are numbers, matching buildStatements.
 */
export function statementDocument(statements, report) {
  if (report === "receipts") {
    const sheet = statements.receipts
    return {
      title: sheet.title,
      sections: [{
        heading: null,
        columns: [
          { key: "name", label: "Account" },
          { key: "receipts", label: "Receipts", align: "right" },
          { key: "payments", label: "Payments", align: "right" },
          { key: "balance", label: "Balance", align: "right" },
        ],
        rows: [
          ...sheet.rows.map((row) => ({
            name: row.name,
            receipts: row.debit,
            payments: row.credit,
            balance: row.amount,
          })),
          { name: "Total", receipts: sheet.receipts, payments: sheet.payments, balance: sheet.balance },
        ],
      }],
    }
  }

  if (report === "income") {
    const sheet = statements.income
    return {
      title: sheet.title,
      sections: [
        {
          heading: "Income",
          columns: accountColumns("Amount"),
          rows: [
            ...sheet.income.map((row) => ({ name: row.name, amount: row.amount })),
            { name: "Total income", amount: sheet.incomeTotal },
          ],
        },
        {
          heading: "Expenditure",
          columns: accountColumns("Amount"),
          rows: [
            ...sheet.expense.map((row) => ({ name: row.name, amount: row.amount })),
            { name: "Total expenditure", amount: sheet.expenseTotal },
          ],
        },
        {
          heading: "Result",
          columns: accountColumns("Amount"),
          rows: [{ name: "Surplus", amount: sheet.surplus }],
        },
      ],
    }
  }

  if (report === "trial") {
    const sheet = statements.trial
    return {
      title: sheet.title,
      sections: [{
        heading: null,
        columns: [
          { key: "name", label: "Account" },
          { key: "debit", label: "Debit", align: "right" },
          { key: "credit", label: "Credit", align: "right" },
        ],
        rows: [
          ...sheet.rows.map((row) => ({ name: row.name, debit: row.debit, credit: row.credit })),
          { name: "Total", debit: sheet.debit, credit: sheet.credit },
        ],
      }],
    }
  }

  if (report !== "balance") throw new Error("Choose a statement.")
  const sheet = statements.balance
  return {
    title: sheet.title,
    sections: [
      {
        heading: "Assets",
        columns: accountColumns("Amount"),
        rows: [
          ...sheet.assets.map((row) => ({ name: row.name, amount: row.amount })),
          { name: "Total assets", amount: sheet.assetTotal },
        ],
      },
      {
        heading: "Liabilities",
        columns: accountColumns("Amount"),
        rows: [
          ...sheet.liabilities.map((row) => ({ name: row.name, amount: row.amount })),
          { name: "Total liabilities", amount: sheet.liabilityTotal },
        ],
      },
      {
        heading: "Surplus",
        columns: accountColumns("Amount"),
        rows: [
          { name: "Income over expenditure", amount: sheet.surplus },
          { name: "Liabilities and surplus", amount: rupees(sheet.liabilityTotal + sheet.surplus) },
        ],
      },
      {
        heading: null,
        columns: [
          { key: "name", label: "Check" },
          { key: "value", label: "Result" },
        ],
        rows: [{ name: "Assets equal liabilities and surplus", value: sheet.balances ? "Yes" : "No" }],
      },
    ],
  }
}
