"use client"

import { useQuery } from "@tanstack/react-query"
import { format } from "date-fns"
import { CalendarCheck2 } from "lucide-react"
import { EmptyState } from "@/components/shared/empty-state"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

export type WalkthroughRow = {
  id: string
  name: string
  school: string
  email: string
  note: string | null
  status: string
  createdAt: string
}

async function fetchWalkthroughs(): Promise<WalkthroughRow[]> {
  const res = await fetch("/api/platform/walkthroughs", { credentials: "include" })
  if (!res.ok) throw new Error("Could not load walkthrough requests.")
  const json = await res.json()
  return Array.isArray(json?.data) ? json.data : []
}

export function WalkthroughRequestsTable() {
  const { data = [], isLoading, isError } = useQuery({
    queryKey: ["platform-walkthroughs"],
    queryFn: fetchWalkthroughs,
  })

  if (!isLoading && isError) {
    return (
      <p className="text-sm text-muted-foreground">Could not load walkthrough requests.</p>
    )
  }

  if (!isLoading && data.length === 0) {
    return (
      <EmptyState
        icon={CalendarCheck2}
        title="No requests yet"
        description="When someone books a school walkthrough on the public page, it will show up here."
      />
    )
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-border/60">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>When</TableHead>
            <TableHead>Name</TableHead>
            <TableHead>School</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Start with</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading ? (
            <TableRow>
              <TableCell colSpan={5} className="text-muted-foreground">
                Loading…
              </TableCell>
            </TableRow>
          ) : (
            data.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="whitespace-nowrap text-muted-foreground">
                  {format(new Date(row.createdAt), "dd MMM yyyy, HH:mm")}
                </TableCell>
                <TableCell className="font-medium">{row.name}</TableCell>
                <TableCell>{row.school}</TableCell>
                <TableCell>
                  <a className="underline-offset-2 hover:underline" href={`mailto:${row.email}`}>
                    {row.email}
                  </a>
                </TableCell>
                <TableCell className="max-w-xs truncate text-muted-foreground" title={row.note || ""}>
                  {row.note || "—"}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  )
}
