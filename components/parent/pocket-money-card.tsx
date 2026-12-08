"use client"

import { IndianRupee } from "lucide-react"
import type { PocketMoneyWallet } from "@/lib/api/pocket-money"
import { format } from "date-fns"

function rupees(value: number) {
  return Number(value || 0).toLocaleString("en-IN")
}

export function PocketMoneyCard({ wallet }: { wallet: PocketMoneyWallet }) {
  const last = wallet.lastDisbursedAt
    ? `Last given ${format(new Date(wallet.lastDisbursedAt), "d MMM")} · ₹${rupees(wallet.lastDisbursedAmount || 0)} cash`
    : "No cash handed out yet"

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-teal-700 to-teal-900 p-6 text-white">
      <div className="mb-4 text-xs font-medium text-white/80">Pocket money</div>
      <p className="text-sm text-white/70">Held by school</p>
      <div className="mt-1 flex items-baseline gap-1">
        <IndianRupee className="h-5 w-5 text-white/70" />
        <span className="text-4xl font-bold tracking-tight">{rupees(wallet.balance)}</span>
      </div>
      <p className="mt-3 text-xs text-white/75">{last}</p>
    </div>
  )
}

export function PocketMoneyActivity({ wallet }: { wallet: PocketMoneyWallet }) {
  const entries = (wallet.entries || []).filter((entry) => !entry.isVoided).slice(0, 6)
  if (!entries.length) return null
  return (
    <div className="rounded-2xl border border-border/50 bg-card/50 p-4 sm:p-5">
      <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground/70">
        Pocket money activity
      </h3>
      <div className="divide-y divide-border/30">
        {entries.map((entry) => (
          <div key={entry.id} className="flex items-center justify-between py-2">
            <div>
              <p className="text-sm font-medium">
                {entry.type === "deposit" ? "You deposited" : "Given to student"}
              </p>
              <p className="text-xs text-muted-foreground">
                {format(new Date(entry.entryDate), "d MMM")}
                {entry.method ? ` · ${entry.method === "upi" ? "UPI" : entry.method}` : ""}
              </p>
            </div>
            <p className={`text-sm font-semibold ${entry.type === "deposit" ? "text-emerald-600" : "text-red-600"}`}>
              {entry.type === "deposit" ? "+" : "−"} ₹{rupees(entry.amount)}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}
