"use client"

import { useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  confirmLabel: string
  required?: boolean
  pending?: boolean
  destructive?: boolean
  onConfirm: (remarks: string) => Promise<void> | void
}

export function LeaveActionDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  required = true,
  pending = false,
  destructive = false,
  onConfirm,
}: Props) {
  const [remarks, setRemarks] = useState("")

  const submit = async () => {
    const value = remarks.trim()
    if (required && !value) return
    await onConfirm(value)
    setRemarks("")
    onOpenChange(false)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setRemarks("")
        onOpenChange(next)
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
        <div className="space-y-2">
          <Label>{required ? "Reason" : "Remarks (optional)"}</Label>
          <Textarea
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            rows={4}
            placeholder={required ? "Enter a reason…" : "Optional remarks…"}
          />
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button
            type="button"
            variant={destructive ? "destructive" : "default"}
            disabled={pending || (required && !remarks.trim())}
            onClick={submit}
          >
            {pending ? "Saving…" : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
