import assert from "node:assert/strict"
import test from "node:test"
import { PDFDocument } from "pdf-lib"
import * as XLSX from "xlsx"
import { BOOKS, settlementBook } from "../backend/modules/accounts/ledger-posting.js"
import { normalizeLetterhead } from "../backend/modules/print/letterhead.js"
import { buildStatementPdf } from "../backend/modules/print/pdf-finance.js"
import { statementWorkbook } from "./statement-export.js"
import { UNPOSTED, buildStatements, statementDocument, statementRange } from "./statements.js"

const cash = { id: "cash", name: "Cash", group: "asset" }
const bank = { id: "bank", name: "Bank", group: "asset" }
const fees = { id: "fees", name: "Student Fees", group: "income" }
const salary = { id: "salary", name: "Salary", group: "expense" }
const pocket = { id: "pocket", name: "Pocket Money", group: "liability" }
const sports = { id: "sports", name: "Sports Day", group: null }
const books = [cash, bank, fees, salary, pocket, sports]

function line(partial) {
  return { isVoided: false, referenceType: null, referenceId: null, ...partial }
}

function pair(referenceType, referenceId, debitCategoryId, creditCategoryId, amount) {
  return [
    line({ categoryId: debitCategoryId, type: "debit", amount, referenceType, referenceId }),
    line({ categoryId: creditCategoryId, type: "credit", amount, referenceType, referenceId }),
  ]
}

test("cash fee collection increases cash and student fee income and the sheet balances", () => {
  const statements = buildStatements(pair("fee_payment", "p1", "cash", "fees", 1000), books)
  assert.equal(statements.receipts.receipts, 1000)
  assert.equal(statements.receipts.payments, 0)
  assert.equal(statements.receipts.rows.find((row) => row.name === "Cash").amount, 1000)
  assert.equal(statements.income.incomeTotal, 1000)
  assert.equal(statements.income.surplus, 1000)
  assert.equal(statements.balance.assetTotal, 1000)
  assert.equal(statements.balance.balances, true)
  assert.equal(statements.trial.debit, statements.trial.credit)
  assert.equal(statements.trial.rows.some((row) => row.name === UNPOSTED), false)
})

test("a bank fee collection is a bank receipt, not cash", () => {
  const statements = buildStatements(pair("fee_payment", "p2", "bank", "fees", 750), books)
  assert.equal(statements.receipts.rows.find((row) => row.name === "Bank").debit, 750)
  assert.equal(statements.receipts.rows.some((row) => row.name === "Cash"), false)
  assert.equal(statements.balance.balances, true)
})

test("an older one-sided fee credit stays income and does not increase cash", () => {
  const statements = buildStatements([
    line({ categoryId: "fees", type: "credit", amount: 500, referenceType: "fee_payment", referenceId: "old" }),
  ], books)
  assert.equal(statements.income.incomeTotal, 500)
  assert.equal(statements.receipts.receipts, 0)
  assert.equal(statements.receipts.rows.length, 0)
  assert.equal(statements.trial.rows.find((row) => row.name === UNPOSTED).debit, 500)
  assert.equal(statements.balance.assets.find((row) => row.name === UNPOSTED).amount, 500)
  assert.equal(statements.balance.assetTotal, 500)
  assert.equal(statements.balance.balances, true)
})

test("a new cash fee and an older one-sided fee keep cash at the new amount only", () => {
  const statements = buildStatements([
    ...pair("fee_payment", "new", "cash", "fees", 1000),
    line({ categoryId: "fees", type: "credit", amount: 500, referenceType: "fee_payment", referenceId: "old" }),
  ], books)
  assert.equal(statements.receipts.receipts, 1000)
  assert.equal(statements.income.incomeTotal, 1500)
  assert.equal(statements.trial.rows.find((row) => row.name === UNPOSTED).debit, 500)
  assert.equal(statements.balance.balances, true)
})

test("salary paid from the bank is an expense and a bank payment", () => {
  const statements = buildStatements(pair("salary", "s1", "salary", "bank", 2000), books)
  assert.equal(statements.income.expenseTotal, 2000)
  assert.equal(statements.income.surplus, -2000)
  assert.equal(statements.receipts.payments, 2000)
  assert.equal(statements.trial.rows.some((row) => row.name === UNPOSTED), false)
  assert.equal(statements.balance.balances, true)
})

test("pocket-money deposit is cash in and a liability", () => {
  const statements = buildStatements(pair("pocket_money", "e1", "cash", "pocket", 300), books)
  assert.equal(statements.receipts.receipts, 300)
  assert.equal(statements.balance.liabilityTotal, 300)
  assert.equal(statements.income.surplus, 0)
  assert.equal(statements.balance.balances, true)
})

test("pocket-money disbursement reduces the liability and cash", () => {
  const statements = buildStatements(pair("pocket_money", "e2", "pocket", "cash", 80), books)
  assert.equal(statements.receipts.payments, 80)
  assert.equal(statements.balance.liabilityTotal, -80)
  assert.equal(statements.balance.assetTotal, -80)
  assert.equal(statements.balance.balances, true)
})

test("a fee refund reduces fee income and cash", () => {
  const statements = buildStatements(pair("fee_refund", "r1", "fees", "cash", 120), books)
  assert.equal(statements.income.incomeTotal, -120)
  assert.equal(statements.receipts.payments, 120)
  assert.equal(statements.balance.balances, true)
})

test("a category with no place is left out", () => {
  const statements = buildStatements([
    line({ categoryId: "sports", type: "credit", amount: 40, referenceType: "manual", referenceId: "m1" }),
  ], books)
  assert.equal(statements.income.incomeTotal, 0)
  assert.equal(statements.trial.rows.length, 0)
  assert.equal(statements.balance.balances, true)
})

test("voided lines are left out", () => {
  const statements = buildStatements([
    line({ categoryId: "cash", type: "debit", amount: 100, referenceType: "fee_payment", referenceId: "v", isVoided: true }),
    line({ categoryId: "fees", type: "credit", amount: 100, referenceType: "fee_payment", referenceId: "v", isVoided: true }),
  ], books)
  assert.equal(statements.income.incomeTotal, 0)
  assert.equal(statements.receipts.receipts, 0)
  assert.equal(statements.balance.balances, true)
})

test("an empty set of lines balances and does not invent cash", () => {
  const statements = buildStatements([], [])
  assert.equal(statements.receipts.rows.length, 0)
  assert.equal(statements.receipts.balance, 0)
  assert.equal(statements.income.surplus, 0)
  assert.equal(statements.trial.debit, 0)
  assert.equal(statements.trial.credit, 0)
  assert.equal(statements.balance.balances, true)
})

test("two old one-sided lines are not joined into a pair", () => {
  const statements = buildStatements([
    line({ categoryId: "cash", type: "debit", amount: 10 }),
    line({ categoryId: "fees", type: "credit", amount: 10 }),
  ], books)
  assert.equal(statements.trial.rows.some((row) => row.name === UNPOSTED), true)
  assert.equal(statements.trial.debit, statements.trial.credit)
  assert.equal(statements.balance.balances, true)
})

test("statement dates cover the whole local day and swap a reversed range", () => {
  assert.equal(statementRange("", "2026-10-12"), null)
  assert.equal(statementRange("2026-10-01", ""), null)
  assert.equal(statementRange("not-a-date", "2026-10-12"), null)
  const same = statementRange("2026-10-12", "2026-10-12")
  assert.equal(same.from.getHours(), 0)
  assert.equal(same.from.getDate(), 12)
  assert.equal(same.to.getHours(), 23)
  assert.equal(same.to.getMinutes(), 59)
  assert.equal(same.to.getMilliseconds(), 999)
  assert.equal(same.to.getDate(), 12)
  const swapped = statementRange("2026-10-12", "2026-10-01")
  assert.equal(swapped.from.getDate(), 1)
  assert.equal(swapped.to.getDate(), 12)
  assert.ok(swapped.from < swapped.to)
})

test("pdf and excel use the same statement figures", async () => {
  const statements = buildStatements(pair("fee_payment", "p1", "cash", "fees", 1000), books)
  const doc = statementDocument(statements, "income")
  assert.equal(doc.sections[0].rows.at(-1).amount, 1000)
  assert.equal(doc.sections[2].rows[0].amount, 1000)

  const workbook = XLSX.read(statementWorkbook(statements, "income", { from: "2026-10-01", to: "2026-10-12" }))
  const rows = XLSX.utils.sheet_to_json(workbook.Sheets["Income and Expenditure"], { header: 1 })
  const flat = rows.flat()
  assert.ok(flat.includes("Total income"))
  assert.ok(flat.includes(1000))

  const bytes = await buildStatementPdf({
    school: {
      schoolName: "Test School",
      logo: null,
      caption: null,
      contactPhone: null,
      contactEmail: null,
      contactAddress: null,
    },
    letterhead: normalizeLetterhead({ showLogo: false, showSignatures: true }),
    statements,
    report: "balance",
    from: "2026-10-01",
    to: "2026-10-12",
  })
  const pdf = await PDFDocument.load(bytes)
  assert.ok(pdf.getPageCount() >= 1)

  const empty = buildStatements([], [])
  const emptyBytes = await buildStatementPdf({
    school: { schoolName: "Test School", logo: null, caption: null, contactPhone: null, contactEmail: null, contactAddress: null },
    letterhead: normalizeLetterhead(null),
    statements: empty,
    report: "receipts",
    from: "—",
    to: "—",
  })
  const emptyPdf = await PDFDocument.load(emptyBytes)
  assert.ok(emptyPdf.getPageCount() >= 1)
})

test("settlement books map cash to Cash and every other method to Bank", () => {
  assert.equal(settlementBook("cash"), BOOKS.cash)
  assert.equal(settlementBook(" Cash "), BOOKS.cash)
  for (const method of ["upi", "bank_transfer", "cheque", "card", "online", "other", "", undefined]) {
    assert.equal(settlementBook(method), BOOKS.bank)
  }
})
