"use client"

import { Suspense, useMemo, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { format } from "date-fns"
import { motion } from "framer-motion"
import { ArrowLeft, Wallet } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { StudentSearch } from "@/components/shared/student-search"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useAcademicYears } from "@/hooks/use-academic-years"
import { useCreatePocketMoneyDeposit, usePocketMoneyWallet } from "@/hooks/use-pocket-money"
import { unwrapList } from "@/lib/api/hostel"
import type { PocketMoneyFilters, PocketMoneyMethod } from "@/lib/api/pocket-money"
import { formatRupees } from "@/components/pocket-money/pocket-money-dialogs"

const METHODS: { value: PocketMoneyMethod; label: string }[] = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "bank_transfer", label: "Bank" },
  { value: "cheque", label: "Cheque" },
  { value: "card", label: "Card" },
  { value: "online", label: "Online" },
]

function today() {
  return format(new Date(), "yyyy-MM-dd")
}

function RecordDepositForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const deposit = useCreatePocketMoneyDeposit()
  const academicYears = useAcademicYears()
  const yearList = unwrapList<{ id: string; name: string; status: string }>(academicYears.data)
  const activeYear = yearList.find((year) => year.status === "active") || null

  const [audience, setAudience] = useState<NonNullable<PocketMoneyFilters["audience"]>>(
    (searchParams.get("audience") as PocketMoneyFilters["audience"]) || "hostelers",
  )
  const [enrollmentId, setEnrollmentId] = useState(searchParams.get("enrollmentId") || "")
  const [amount, setAmount] = useState("")
  const [method, setMethod] = useState<PocketMoneyMethod>("upi")
  const [entryDate, setEntryDate] = useState(today())
  const [partyName, setPartyName] = useState("")
  const [notes, setNotes] = useState("")

  const yearId = searchParams.get("academicYearId") || activeYear?.id
  const extraFilters = useMemo(() => {
    const next: Record<string, string> = {}
    if (yearId) next.academicYearId = yearId
    if (audience === "hostelers") next.hostelOptedIn = "true"
    if (audience === "day_scholars") next.hostelOptedIn = "false"
    return next
  }, [yearId, audience])
  const { data: wallet } = usePocketMoneyWallet(enrollmentId || null, yearId)
  const nextBalance = Number(wallet?.balance || 0) + Number(amount || 0)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!enrollmentId || !amount) return
    await deposit.mutateAsync({
      enrollmentId,
      amount: Number(amount),
      method,
      entryDate,
      partyName: partyName || undefined,
      notes: notes || undefined,
      academicYearId: wallet?.academicYearId || yearId,
    })
    router.push("/pocket-money")
  }

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "Finance", href: "/pocket-money" },
          { label: "Pocket Money", href: "/pocket-money" },
          { label: "Record deposit" },
        ]}
      />
      <PageHeader
        title="Record parent deposit"
        description="Money the parent left with the school for this student’s personal expenses. Not a school fee."
      >
        <Button variant="outline" onClick={() => router.push("/pocket-money")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>
      </PageHeader>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
        <form onSubmit={handleSubmit} className="max-w-2xl space-y-6">
          <Card>
            <CardHeader className="px-6 py-4">
              <div className="flex items-center gap-2">
                <Wallet className="h-5 w-5 text-primary" />
                <span className="font-semibold">Deposit details</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-4 px-6 pb-6 pt-0">
              <div className="space-y-2">
                <Label>Audience</Label>
                <Select
                  value={audience}
                  onValueChange={(value) => {
                    setAudience(value as NonNullable<PocketMoneyFilters["audience"]>)
                    setEnrollmentId("")
                  }}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="hostelers">Active hostelers</SelectItem>
                    <SelectItem value="day_scholars">Day scholars</SelectItem>
                    <SelectItem value="all">All students</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <StudentSearch
                value={enrollmentId}
                required
                extraFilters={extraFilters}
                hint="Search students assigned to you. Hostelers are the default list."
                onSelect={(enrollment) => setEnrollmentId(enrollment?.id || "")}
              />

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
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
                  <Label>Deposited by</Label>
                  <Input value={partyName} maxLength={80} onChange={(e) => setPartyName(e.target.value)} placeholder="Parent name" />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Note</Label>
                <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional note" rows={2} />
              </div>

              {wallet ? (
                <div className="rounded-lg border bg-muted/40 px-3 py-2 text-sm">
                  <div className="flex justify-between"><span>Current balance</span><span>{formatRupees(wallet.balance)}</span></div>
                  <div className="flex justify-between text-emerald-600"><span>This deposit</span><span>+ {formatRupees(Number(amount || 0))}</span></div>
                  <div className="flex justify-between font-semibold"><span>Balance after</span><span>{formatRupees(nextBalance)}</span></div>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => router.push("/pocket-money")}>
              Cancel
            </Button>
            <Button type="submit" disabled={deposit.isPending || !enrollmentId || !amount}>
              Save deposit
            </Button>
          </div>
        </form>
      </motion.div>
    </div>
  )
}

export default function RecordDepositPage() {
  return (
    <Suspense fallback={<div className="text-sm text-muted-foreground">Loading…</div>}>
      <RecordDepositForm />
    </Suspense>
  )
}
