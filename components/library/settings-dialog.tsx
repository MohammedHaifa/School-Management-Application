"use client"

import { useEffect } from "react"
import { useForm } from "react-hook-form"
import { Settings2 } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useLibrarySettings, useUpdateLibrarySettings } from "@/hooks/use-library"
import type { LibrarySettings } from "@/lib/api/library"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function LibrarySettingsDialog({ open, onOpenChange }: Props) {
  const { data } = useLibrarySettings()
  const update = useUpdateLibrarySettings()
  const settings = ((data as { data?: LibrarySettings })?.data || data) as LibrarySettings | undefined
  const { register, handleSubmit, reset } = useForm<LibrarySettings>()

  useEffect(() => {
    if (!open || !settings) return
    reset(settings)
  }, [open, settings, reset])

  const onSubmit = async (form: LibrarySettings) => {
    await update.mutateAsync({
      defaultLoanDays: Number(form.defaultLoanDays),
      maxOpenIssuesPerStudent: Number(form.maxOpenIssuesPerStudent),
      maxOpenIssuesPerStaff: Number(form.maxOpenIssuesPerStaff),
      maxRenewals: Number(form.maxRenewals),
      renewalDays: Number(form.renewalDays),
    })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Settings2 className="h-5 w-5 text-primary" />
            </div>
            <div>
              <DialogTitle>Loan policy</DialogTitle>
              <DialogDescription>Defaults for this school. Today on the server is {settings?.today || "—" }.</DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Loan days</Label>
              <Input type="number" min={0} {...register("defaultLoanDays")} />
            </div>
            <div className="space-y-1">
              <Label>Renewal days</Label>
              <Input type="number" min={0} {...register("renewalDays")} />
            </div>
            <div className="space-y-1">
              <Label>Max student books</Label>
              <Input type="number" min={0} {...register("maxOpenIssuesPerStudent")} />
            </div>
            <div className="space-y-1">
              <Label>Max staff books</Label>
              <Input type="number" min={0} {...register("maxOpenIssuesPerStaff")} />
            </div>
            <div className="space-y-1">
              <Label>Max renewals</Label>
              <Input type="number" min={0} {...register("maxRenewals")} />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={update.isPending}>{update.isPending ? "Saving…" : "Save"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
