"use client"

import { AlertTriangle } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"

export type FarStopPrompt = {
  chosenName: string
  nearerName: string
  chosenKm: number
  nearerKm: number
}

interface FarStopDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  prompt: FarStopPrompt | null
  onUseNearer: () => void
  onAddAnyway: () => void
  busy?: boolean
}

export function FarStopDialog({
  open,
  onOpenChange,
  prompt,
  onUseNearer,
  onAddAnyway,
  busy,
}: FarStopDialogProps) {
  if (!prompt) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
            </div>
            <div>
              <DialogTitle>This stop is farther than nearby options</DialogTitle>
              <DialogDescription>
                {prompt.chosenName} is {prompt.chosenKm.toFixed(1)} km away.
                {prompt.nearerName} is only {prompt.nearerKm.toFixed(1)} km from the last point.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onAddAnyway} disabled={busy}>
            Add anyway
          </Button>
          <Button type="button" onClick={onUseNearer} disabled={busy}>
            Use {prompt.nearerName} instead
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
