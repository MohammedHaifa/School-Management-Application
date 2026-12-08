"use client"

import { useEffect, useMemo, useState } from "react"
import { format } from "date-fns"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Can } from "@/components/shared/can"
import {
  useCreatePocketMoneyDisbursement,
  usePocketMoneyWallet,
  useVoidPocketMoneyEntry,
} from "@/hooks/use-pocket-money"
import type { PocketMoneyEntry, PocketMoneyMethod, PocketMoneyWallet } from "@/lib/api/pocket-money"
import { cn } from "@/lib/utils"

const METHODS: { value: PocketMoneyMethod; label: string }[] = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "bank_transfer", label: "Bank" },
  { value: "cheque", label: "Cheque" },
  { value: "card", label: "Card" },
  { value: "online", label: "Online" },
]

export function formatRupees(value: number | null | undefined) {
  return `₹${Number(value || 0).toLocaleString("en-IN")}`
}

function today() {
  return format(new Date(), "yyyy-MM-dd")
}

export function PocketMoneyDisburseDialog({
  open,
  onOpenChange,
  wallet,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  wallet?: PocketMoneyWallet | null
}) {
  const disburse = useCreatePocketMoneyDisbursement()
  const [amount, setAmount] = useState("500")
  const [method, setMethod] = useState<PocketMoneyMethod>("cash")
  const [entryDate, setEntryDate] = useState(today())
  const [partyName, setPartyName] = useState("Student")
  const [notes, setNotes] = useState("")

  useEffect(() => {
    if (!open) return
    setAmount(wallet && wallet.balance > 0 ? String(Math.min(500, wallet.balance)) : "")
    setMethod("cash")
    setEntryDate(today())
    setPartyName("Student")
    setNotes("")
  }, [open, wallet?.enrollmentId, wallet?.balance])

  const nextBalance = Number(wallet?.balance || 0) - Number(amount || 0)
  const over = nextBalance < 0

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!wallet || over) return
    await disburse.mutateAsync({
      enrollmentId: wallet.enrollmentId,
      amount: Number(amount),
      method,
      entryDate,
      partyName: partyName || undefined,
      notes: notes || undefined,
      academicYearId: wallet.academicYearId,
    })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Disburse pocket money</DialogTitle>
            <DialogDescription>
              Hand cash to the student and deduct it from their wallet. This posts a debit on the Pocket Money ledger category.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="flex items-center justify-between rounded-lg border px-3 py-2">
              <div>
                <p className="font-medium">{wallet?.student?.name}</p>
                <p className="text-xs text-muted-foreground">
                  {[wallet?.grade?.name, wallet?.section?.name, wallet?.room?.blockName, wallet?.room?.roomNumber]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-muted-foreground">Available</p>
                <p className="font-semibold">{formatRupees(wallet?.balance)}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Amount *</Label>
                <Input type="number" min="1" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label>Method</Label>
                <Select value={method} onValueChange={(value) => setMethod(value as PocketMoneyMethod)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {METHODS.map((item) => (
                      <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Date</Label>
                <Input type="date" value={entryDate} onChange={(e) => setEntryDate(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Received by</Label>
                <Input value={partyName} maxLength={80} onChange={(e) => setPartyName(e.target.value)} />
              </div>
            </div>
            <div className="rounded-lg border bg-muted/40 px-3 py-2 text-sm">
              <div className="flex justify-between"><span>Current balance</span><span>{formatRupees(wallet?.balance)}</span></div>
              <div className="flex justify-between text-red-600"><span>This disbursement</span><span>− {formatRupees(Number(amount || 0))}</span></div>
              <div className="flex justify-between font-semibold"><span>Balance after</span><span>{formatRupees(Math.max(0, nextBalance))}</span></div>
            </div>
            {over ? <p className="text-xs text-destructive">Amount exceeds the available balance.</p> : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={disburse.isPending || !wallet || over || !amount}>
              Hand {formatRupees(Number(amount || 0))}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function PocketMoneyWalletDialog({
  open,
  onOpenChange,
  enrollmentId,
  academicYearId,
  onDeposit,
  onDisburse,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  enrollmentId: string | null
  academicYearId?: string
  onDeposit: () => void
  onDisburse: () => void
}) {
  const { data: wallet, isLoading } = usePocketMoneyWallet(open ? enrollmentId : null, academicYearId)
  const voidEntry = useVoidPocketMoneyEntry()
  const [voidId, setVoidId] = useState<string | null>(null)
  const [reason, setReason] = useState("")

  const entries: PocketMoneyEntry[] = useMemo(() => wallet?.entries || [], [wallet?.entries])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[640px]">
        <DialogHeader>
          <DialogTitle>{wallet?.student?.name || "Pocket money"}</DialogTitle>
          <DialogDescription>
            {[wallet?.grade?.name, wallet?.section?.name, wallet?.hostelOptedIn ? "Hosteler" : "Day scholar", wallet?.room?.blockName, wallet?.room?.roomNumber, wallet?.academicYear?.name]
              .filter(Boolean)
              .join(" · ")}
          </DialogDescription>
        </DialogHeader>
        {isLoading || !wallet ? (
          <p className="py-8 text-sm text-muted-foreground">Loading wallet…</p>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Available now</p>
                <p className="text-xl font-semibold">{formatRupees(wallet.balance)}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Deposited</p>
                <p className="text-xl font-semibold text-emerald-600">{formatRupees(wallet.deposited)}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Disbursed</p>
                <p className="text-xl font-semibold text-red-600">{formatRupees(wallet.disbursed)}</p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Can permission="pocket-money:deposit">
                <Button type="button" variant="outline" onClick={onDeposit}>Deposit</Button>
              </Can>
              <Can permission="pocket-money:disburse">
                <Button type="button" onClick={onDisburse} disabled={wallet.balance <= 0}>Disburse</Button>
              </Can>
            </div>
            <div className="max-h-[320px] space-y-0 overflow-y-auto divide-y">
              {entries.length === 0 ? (
                <p className="py-6 text-sm text-muted-foreground">No activity yet.</p>
              ) : entries.map((entry) => (
                <div key={entry.id} className={cn("flex items-start justify-between gap-3 py-3", entry.isVoided && "opacity-50")}>
                  <div>
                    <p className="font-medium">
                      {entry.type === "deposit" ? "Parent deposit" : "Disbursed cash"}
                      {entry.isVoided ? <Badge variant="secondary" className="ml-2">Voided</Badge> : null}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(entry.entryDate), "d MMM yyyy")}
                      {entry.method ? ` · ${entry.method.replace("_", " ")}` : ""}
                      {entry.slipNumber ? ` · slip #${entry.slipNumber}` : ""}
                      {entry.partyName ? ` · ${entry.partyName}` : ""}
                      {entry.createdBy?.fullName ? ` · ${entry.createdBy.fullName}` : ""}
                    </p>
                    {entry.isVoided && entry.voidReason ? (
                      <p className="text-xs text-muted-foreground">Void: {entry.voidReason}</p>
                    ) : null}
                    {!entry.isVoided && voidId === entry.id ? (
                      <div className="mt-2 flex gap-2">
                        <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason" />
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          disabled={voidEntry.isPending || !reason.trim()}
                          onClick={async () => {
                            await voidEntry.mutateAsync({ id: entry.id, reason })
                            setVoidId(null)
                            setReason("")
                          }}
                        >
                          Void
                        </Button>
                      </div>
                    ) : null}
                  </div>
                  <div className="text-right">
                    <p className={cn("font-semibold tabular-nums", entry.type === "deposit" ? "text-emerald-600" : "text-red-600")}>
                      {entry.type === "deposit" ? "+" : "−"} {formatRupees(entry.amount)}
                    </p>
                    {!entry.isVoided ? (
                      <Can permission="pocket-money:deposit">
                        <button type="button" className="text-xs text-muted-foreground underline" onClick={() => { setVoidId(entry.id); setReason("") }}>
                          Void
                        </button>
                      </Can>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
