"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { format } from "date-fns"
import { Plus } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { DynamicDataTable, type ApiColumn } from "@/components/shared/dynamic-data-table"
import { Can } from "@/components/shared/can"
import { useAcademicYears } from "@/hooks/use-academic-years"
import { usePocketMoneySummary, usePocketMoneyWallets } from "@/hooks/use-pocket-money"
import { unwrapList } from "@/lib/api/hostel"
import type { PocketMoneyFilters, PocketMoneyWallet } from "@/lib/api/pocket-money"
import {
  PocketMoneyDisburseDialog,
  PocketMoneyWalletDialog,
  formatRupees,
} from "@/components/pocket-money/pocket-money-dialogs"

const columns: ApiColumn[] = [
  { field: "student", headerName: "Student" },
  { field: "class", headerName: "Class" },
  { field: "room", headerName: "Room" },
  { field: "balance", headerName: "Balance" },
  { field: "lastDisbursed", headerName: "Last disbursed" },
]

function depositHref(row?: PocketMoneyWallet, audience?: PocketMoneyFilters["audience"]) {
  const params = new URLSearchParams()
  if (row?.enrollmentId) params.set("enrollmentId", row.enrollmentId)
  if (row?.academicYearId) params.set("academicYearId", row.academicYearId)
  if (audience) params.set("audience", audience)
  const qs = params.toString()
  return qs ? `/pocket-money/deposit?${qs}` : "/pocket-money/deposit"
}

export default function PocketMoneyPage() {
  const router = useRouter()
  const academicYears = useAcademicYears()
  const yearList = unwrapList<{ id: string; name: string; status: string }>(academicYears.data)
  const activeYear = yearList.find((year) => year.status === "active") || null
  const [yearFilter, setYearFilter] = useState("active-year")
  const [audience, setAudience] = useState<PocketMoneyFilters["audience"]>("hostelers")
  const [blockId, setBlockId] = useState("all")
  const [balance, setBalance] = useState<"all" | "zero" | "nonzero">("all")
  const [search, setSearch] = useState("")

  const selectedYearId = yearFilter === "active-year" ? activeYear?.id : yearFilter === "all" ? undefined : yearFilter
  const filters: PocketMoneyFilters = useMemo(() => ({
    academicYearId: selectedYearId,
    audience,
    blockId: blockId === "all" ? undefined : blockId,
    balance: balance === "all" ? undefined : balance,
    search: search.trim() || undefined,
  }), [selectedYearId, audience, blockId, balance, search])

  const { data: wallets = [], isLoading } = usePocketMoneyWallets(filters)
  const { data: summary } = usePocketMoneySummary({
    academicYearId: selectedYearId,
    audience,
    blockId: blockId === "all" ? undefined : blockId,
  })
  const blockList: { id: string; name: string }[] = summary?.blocks || []

  const [disburseOpen, setDisburseOpen] = useState(false)
  const [walletOpen, setWalletOpen] = useState(false)
  const [selected, setSelected] = useState<PocketMoneyWallet | null>(null)

  const renderCell = ({ row, field }: { row: PocketMoneyWallet; field: string }) => {
    if (field === "student") {
      return (
        <div>
          <p className="font-medium">{row.student?.name}</p>
          <p className="text-xs text-muted-foreground">{row.hostelOptedIn ? "Hosteler" : "Day scholar"}</p>
        </div>
      )
    }
    if (field === "class") {
      return <span className="text-sm text-muted-foreground">{[row.grade?.name, row.section?.name].filter(Boolean).join(" · ") || "—"}</span>
    }
    if (field === "room") {
      if (!row.room?.roomNumber) return <Badge variant="secondary">Unassigned</Badge>
      return (
        <span>
          {row.room.blockName ? `${row.room.blockName} · ` : ""}
          {row.room.roomNumber}
          {row.room.typeName ? ` (${row.room.typeName})` : ""}
        </span>
      )
    }
    if (field === "balance") {
      if (row.balance <= 0) return <Badge className="border-transparent bg-amber-100 text-amber-800 hover:bg-amber-100">₹0</Badge>
      return <span className="font-semibold tabular-nums">{formatRupees(row.balance)}</span>
    }
    if (field === "lastDisbursed") {
      if (!row.lastDisbursedAt) return <span className="text-muted-foreground">Never</span>
      return (
        <span className="text-sm text-muted-foreground">
          {format(new Date(row.lastDisbursedAt), "d MMM")} · {formatRupees(row.lastDisbursedAmount)}
        </span>
      )
    }
    return undefined
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pocket Money"
        description="Parent deposits held by the school. Disburse cash to hostelers from the counter."
      >
        <Can permission="pocket-money:deposit">
          <Button asChild>
            <Link href={depositHref(undefined, audience)}>
              <Plus className="mr-2 h-4 w-4" />
              Record deposit
            </Link>
          </Button>
        </Can>
      </PageHeader>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Held for students</CardTitle></CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatRupees(summary?.held)}</div>
            <p className="text-xs text-muted-foreground">{summary?.walletCount || 0} wallets this year</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Deposited this month</CardTitle></CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600">{formatRupees(summary?.depositedThisMonth)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Disbursed this month</CardTitle></CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{formatRupees(summary?.disbursedThisMonth)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Zero balance</CardTitle></CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary?.zeroBalanceCount ?? 0}</div>
            <p className="text-xs text-muted-foreground">Cannot disburse until deposit</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="grid gap-4 pt-6 md:grid-cols-4">
          <div className="space-y-2">
            <Label>Search</Label>
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search hostelers…" />
          </div>
          <div className="space-y-2">
            <Label>Audience</Label>
            <Select value={audience} onValueChange={(value) => setAudience(value as PocketMoneyFilters["audience"])}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="hostelers">Active hostelers</SelectItem>
                <SelectItem value="day_scholars">Day scholars</SelectItem>
                <SelectItem value="all">All students</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Block</Label>
            <Select value={blockId} onValueChange={setBlockId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All blocks</SelectItem>
                {blockList.map((block) => (
                  <SelectItem key={block.id} value={block.id}>{block.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Balance</Label>
            <Select value={balance} onValueChange={(value) => setBalance(value as typeof balance)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="nonzero">Has balance</SelectItem>
                <SelectItem value="zero">Zero</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2 md:col-span-4">
            <Label>Academic year</Label>
            <Select value={yearFilter} onValueChange={setYearFilter}>
              <SelectTrigger className="md:max-w-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="active-year">{activeYear ? `Current · ${activeYear.name}` : "Current year"}</SelectItem>
                {yearList.map((year) => (
                  <SelectItem key={year.id} value={year.id}>{year.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <DynamicDataTable
        data={wallets}
        apiColumns={columns}
        renderCell={renderCell}
        isLoading={isLoading}
        searchPlaceholder="Search hostelers..."
        idField="enrollmentId"
        renderActions={(row) => (
          <div className="flex justify-end gap-2">
            <Button type="button" size="sm" variant="ghost" onClick={() => { setSelected(row); setWalletOpen(true) }}>
              View
            </Button>
            <Can permission="pocket-money:deposit">
              <Button type="button" size="sm" variant="outline" onClick={() => router.push(depositHref(row, audience))}>
                Deposit
              </Button>
            </Can>
            <Can permission="pocket-money:disburse">
              <Button
                type="button"
                size="sm"
                disabled={row.balance <= 0}
                onClick={() => { setSelected(row); setDisburseOpen(true) }}
              >
                Disburse
              </Button>
            </Can>
          </div>
        )}
      />

      <PocketMoneyDisburseDialog
        open={disburseOpen}
        onOpenChange={setDisburseOpen}
        wallet={selected}
      />
      <PocketMoneyWalletDialog
        open={walletOpen}
        onOpenChange={setWalletOpen}
        enrollmentId={selected?.enrollmentId || null}
        academicYearId={selected?.academicYearId}
        onDeposit={() => selected && router.push(depositHref(selected, audience))}
        onDisburse={() => { setWalletOpen(false); setDisburseOpen(true) }}
      />
    </div>
  )
}
