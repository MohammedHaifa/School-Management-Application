"use client"

import { useEffect, useState } from "react"
import { Loader2 } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useLinkCampus } from "@/hooks/use-corporates"
import { useTenants } from "@/hooks/use-tenants"
import type { Tenant } from "@/lib/api/types"

interface LinkCampusDialogProps {
  corporateId: string
  linkedTenantIds: string[]
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function LinkCampusDialog({ corporateId, linkedTenantIds, open, onOpenChange }: LinkCampusDialogProps) {
  const tenantsQuery = useTenants()
  const linkCampus = useLinkCampus(corporateId)
  const [tenantId, setTenantId] = useState("")

  useEffect(() => {
    if (!open) setTenantId("")
  }, [open])

  const linked = new Set(linkedTenantIds)
  const allSchools = (tenantsQuery.data?.data?.rows || []) as Tenant[]
  const schools = allSchools.filter((school) => !linked.has(school.id))

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Link a school</DialogTitle>
          <DialogDescription>
            Pick an existing school. A school belongs to one corporate. Linking does not copy its data.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="link-school">School</Label>
          <Select value={tenantId || undefined} onValueChange={setTenantId} disabled={tenantsQuery.isLoading || schools.length === 0}>
            <SelectTrigger id="link-school" className="w-full">
              <SelectValue placeholder={tenantsQuery.isLoading ? "Loading schools…" : "Select a school"} />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              {schools.map((school) => (
                <SelectItem key={school.id} value={school.id}>
                  {school.schoolName}
                  {school.contactAddress?.city ? ` · ${school.contactAddress.city}` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {tenantsQuery.isError ? (
            <p className="text-sm text-destructive">{(tenantsQuery.error as Error)?.message || "Could not load schools."}</p>
          ) : null}
          {!tenantsQuery.isLoading && !tenantsQuery.isError && allSchools.length === 0 ? (
            <p className="text-sm text-muted-foreground">No schools yet. Add a tenant first.</p>
          ) : null}
          {!tenantsQuery.isLoading && allSchools.length > 0 && schools.length === 0 ? (
            <p className="text-sm text-muted-foreground">Every school is already linked to this corporate.</p>
          ) : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            disabled={!tenantId || linkCampus.isPending}
            onClick={() => {
              linkCampus.mutate(tenantId, {
                onSuccess: () => onOpenChange(false),
              })
            }}
          >
            {linkCampus.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Link school
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
