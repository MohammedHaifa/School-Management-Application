"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Download, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { accountStatementsApi, type SchoolStatements } from "@/lib/api/accounts"
import { cn } from "@/lib/utils"

const REPORTS = [
  { id: "receipts", label: "Receipts and Payments" },
  { id: "income", label: "Income and Expenditure" },
  { id: "trial", label: "Trial Balance" },
  { id: "balance", label: "Balance Sheet" },
] as const

type ReportId = (typeof REPORTS)[number]["id"]

function rupee(value: number) {
  return `₹${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function MoneyTable({
  columns,
  rows,
}: {
  columns: { key: string; label: string; money?: boolean }[]
  rows: Record<string, string | number>[]
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left text-muted-foreground">
            {columns.map((column) => (
              <th key={column.key} className={cn("py-2 pr-3 font-medium", column.money && "text-right")}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={`${row.name}-${index}`} className="border-b last:border-0">
              {columns.map((column) => (
                <td key={column.key} className={cn("py-2 pr-3", column.money && "text-right tabular-nums")}>
                  {column.money ? rupee(Number(row[column.key] || 0)) : row[column.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ReportPreview({ report, statements }: { report: ReportId; statements: SchoolStatements }) {
  if (report === "receipts") {
    const sheet = statements.receipts
    return (
      <MoneyTable
        columns={[
          { key: "name", label: "Account" },
          { key: "receipts", label: "Receipts", money: true },
          { key: "payments", label: "Payments", money: true },
          { key: "balance", label: "Balance", money: true },
        ]}
        rows={[
          ...sheet.rows.map((row) => ({ name: row.name, receipts: row.debit, payments: row.credit, balance: row.amount })),
          { name: "Total", receipts: sheet.receipts, payments: sheet.payments, balance: sheet.balance },
        ]}
      />
    )
  }

  if (report === "income") {
    const sheet = statements.income
    return (
      <div className="space-y-6">
        <section>
          <h4 className="mb-2 text-sm font-semibold">Income</h4>
          <MoneyTable
            columns={[{ key: "name", label: "Account" }, { key: "amount", label: "Amount", money: true }]}
            rows={[...sheet.income.map((row) => ({ name: row.name, amount: row.amount })), { name: "Total income", amount: sheet.incomeTotal }]}
          />
        </section>
        <section>
          <h4 className="mb-2 text-sm font-semibold">Expenditure</h4>
          <MoneyTable
            columns={[{ key: "name", label: "Account" }, { key: "amount", label: "Amount", money: true }]}
            rows={[...sheet.expense.map((row) => ({ name: row.name, amount: row.amount })), { name: "Total expenditure", amount: sheet.expenseTotal }]}
          />
        </section>
        <p className="text-sm font-medium">Surplus: {rupee(sheet.surplus)}</p>
      </div>
    )
  }

  if (report === "trial") {
    const sheet = statements.trial
    return (
      <MoneyTable
        columns={[
          { key: "name", label: "Account" },
          { key: "debit", label: "Debit", money: true },
          { key: "credit", label: "Credit", money: true },
        ]}
        rows={[
          ...sheet.rows.map((row) => ({ name: row.name, debit: row.debit, credit: row.credit })),
          { name: "Total", debit: sheet.debit, credit: sheet.credit },
        ]}
      />
    )
  }

  const sheet = statements.balance
  return (
    <div className="space-y-6">
      <section>
        <h4 className="mb-2 text-sm font-semibold">Assets</h4>
        <MoneyTable
          columns={[{ key: "name", label: "Account" }, { key: "amount", label: "Amount", money: true }]}
          rows={[...sheet.assets.map((row) => ({ name: row.name, amount: row.amount })), { name: "Total assets", amount: sheet.assetTotal }]}
        />
      </section>
      <section>
        <h4 className="mb-2 text-sm font-semibold">Liabilities</h4>
        <MoneyTable
          columns={[{ key: "name", label: "Account" }, { key: "amount", label: "Amount", money: true }]}
          rows={[...sheet.liabilities.map((row) => ({ name: row.name, amount: row.amount })), { name: "Total liabilities", amount: sheet.liabilityTotal }]}
        />
      </section>
      <div className="space-y-1 text-sm">
        <p>Income over expenditure: {rupee(sheet.surplus)}</p>
        <p>Liabilities and surplus: {rupee(sheet.liabilityTotal + sheet.surplus)}</p>
        <p>{sheet.balances ? "Assets equal liabilities and surplus." : "This sheet does not balance. Check the ledger lines in this range."}</p>
      </div>
    </div>
  )
}

async function downloadStatement(report: ReportId, from: string, to: string, format: "pdf" | "xlsx") {
  const params = new URLSearchParams({ from, to, report, format })
  const response = await fetch(`/api/accounts/statements?${params}`, { credentials: "include" })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.message || "Could not download the statement.")
  }
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = `${report}-${from}-to-${to}.${format === "pdf" ? "pdf" : "xlsx"}`
  link.click()
  URL.revokeObjectURL(url)
}

export function StatementsPanel() {
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [report, setReport] = useState<ReportId>("receipts")
  const [downloading, setDownloading] = useState<"pdf" | "xlsx" | null>(null)
  const ready = Boolean(from && to)
  const query = useQuery({
    queryKey: ["accounts-statements", from, to],
    queryFn: async () => (await accountStatementsApi.get({ from, to })).data,
    enabled: ready,
  })

  const download = async (format: "pdf" | "xlsx") => {
    if (!ready) return
    setDownloading(format)
    try {
      await downloadStatement(report, from, to, format)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not download the statement.")
    } finally {
      setDownloading(null)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="text-sm">
            <span className="mb-1 block font-medium">From</span>
            <input type="date" className="border rounded-md px-3 py-1.5 text-sm bg-background" value={from} onChange={(event) => setFrom(event.target.value)} />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">To</span>
            <input type="date" className="border rounded-md px-3 py-1.5 text-sm bg-background" value={to} onChange={(event) => setTo(event.target.value)} />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Statement</span>
            <select className="border rounded-md px-3 py-1.5 text-sm bg-background" value={report} onChange={(event) => setReport(event.target.value as ReportId)}>
              {REPORTS.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" disabled={!ready || downloading !== null} onClick={() => download("pdf")}>
            <Download className="h-4 w-4 mr-1" />
            {downloading === "pdf" ? "Preparing…" : "PDF"}
          </Button>
          <Button type="button" variant="outline" size="sm" disabled={!ready || downloading !== null} onClick={() => download("xlsx")}>
            <Download className="h-4 w-4 mr-1" />
            {downloading === "xlsx" ? "Preparing…" : "Excel"}
          </Button>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        Ledger lines in this date range. Categories without a place are left out. Unpaid fees stay on Fee Dues.
      </p>
      {!ready && <p className="text-sm text-muted-foreground">Choose a from date and a to date.</p>}
      {ready && query.isLoading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      )}
      {ready && query.isError && (
        <p className="text-sm text-muted-foreground">Could not load this statement.</p>
      )}
      {ready && query.data && <ReportPreview report={report} statements={query.data} />}
    </div>
  )
}
