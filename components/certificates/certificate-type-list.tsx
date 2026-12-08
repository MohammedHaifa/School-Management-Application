"use client"

import { Award, Loader2, Plus, Search } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { CertificateType } from "@/lib/print/certificate"

interface CertificateTypeListProps {
  types: CertificateType[]
  isLoading: boolean
  isError: boolean
  errorMessage?: string
  query: string
  onQueryChange: (value: string) => void
  canEdit: boolean
  canPrint: boolean
  onRetry: () => void
  onNew: () => void
  onEdit: (type: CertificateType) => void
  onPrint: (type: CertificateType) => void
}

export function CertificateTypeList({
  types,
  isLoading,
  isError,
  errorMessage,
  query,
  onQueryChange,
  canEdit,
  canPrint,
  onRetry,
  onNew,
  onEdit,
  onPrint,
}: CertificateTypeListProps) {
  const filtered = types.filter((type) => {
    const q = query.trim().toLowerCase()
    if (!q) return true
    return type.name.toLowerCase().includes(q) || type.title.toLowerCase().includes(q)
  })

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-semibold">Types for this school</h3>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder="Search types…"
              className="h-9 w-56 pl-8"
            />
          </div>
          {canEdit ? (
            <Button size="sm" onClick={onNew}>
              <Plus className="h-4 w-4" />
              New certificate type
            </Button>
          ) : null}
        </div>
      </div>

      <Card className="overflow-hidden py-0">
        {isLoading ? (
          <CardContent className="flex min-h-48 items-center justify-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Loading certificate types…
          </CardContent>
        ) : isError ? (
          <CardContent className="py-8 text-center">
            <p className="font-medium text-destructive">Certificate types could not be loaded</p>
            <p className="mt-1 text-sm text-muted-foreground">{errorMessage || "Please try again."}</p>
            <Button className="mt-4" variant="outline" onClick={onRetry}>
              Try again
            </Button>
          </CardContent>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Type</TableHead>
                <TableHead>Signatures</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-[220px]" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="py-12 text-center text-sm text-muted-foreground">
                    {types.length === 0
                      ? "No certificate types yet. Create one to get started."
                      : "No types match that search."}
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((type) => (
                  <TableRow key={type.id}>
                    <TableCell>
                      <div className="flex items-start gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
                          <Award className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="font-medium">{type.name}</div>
                          <div className="text-xs text-muted-foreground">{type.title}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {type.signatures.length ? type.signatures.join(" · ") : "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={type.isActive ? "default" : "secondary"}>
                        {type.isActive ? "Active" : "Archived"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        {canEdit ? (
                          <Button type="button" size="sm" variant="outline" onClick={() => onEdit(type)}>
                            Edit template
                          </Button>
                        ) : null}
                        {canPrint && type.isActive ? (
                          <Button type="button" size="sm" onClick={() => onPrint(type)}>
                            Print
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  )
}
