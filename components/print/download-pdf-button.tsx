"use client"

import { useState } from "react"
import { Download } from "lucide-react"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"

export function DownloadPdfButton({
  onDownload,
  disabled,
  label = "Download PDF",
  size = "sm",
  className,
}: {
  onDownload: () => Promise<void>
  disabled?: boolean
  label?: string
  size?: "sm" | "default" | "icon"
  className?: string
}) {
  const [busy, setBusy] = useState(false)
  return (
    <Button
      type="button"
      variant="outline"
      size={size}
      className={className}
      disabled={disabled || busy}
      onClick={async () => {
        try {
          setBusy(true)
          await onDownload()
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Could not download PDF")
        } finally {
          setBusy(false)
        }
      }}
    >
      <Download className="h-4 w-4" />
      {busy ? "Preparing…" : label}
    </Button>
  )
}
