"use client"

import { useState } from "react"
import { CheckCircle, Copy } from "lucide-react"
import { toast } from "@/components/ui/sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import type { CorporateInvite, TenantInviteChannel } from "@/lib/api/types"

const channelLabels: Record<TenantInviteChannel, string> = {
  sms: "SMS",
  whatsapp: "WhatsApp",
  none: "Not sent",
}

interface CorporateInvitePanelProps {
  invite: CorporateInvite
  onDone?: () => void
}

export function CorporateInvitePanel({ invite, onDone }: CorporateInvitePanelProps) {
  const [copied, setCopied] = useState(false)
  const channel = invite.inviteChannel || "none"
  const delivery = invite.delivery

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(invite.inviteLink)
      setCopied(true)
      toast.success("Setup link copied.")
      setTimeout(() => setCopied(false), 3000)
    } catch {
      toast.error("Could not copy the link. Select it and copy it manually.")
    }
  }

  return (
    <Card className="border-emerald-200 dark:border-emerald-900">
      <CardHeader>
        <CardTitle>Share the admin setup link</CardTitle>
        <CardDescription>
          One-time link for {invite.adminName}. They choose their own password. It expires and cannot be reused.
          The message does not contain a password.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-2">
          <Input readOnly value={invite.inviteLink} className="font-mono text-xs" aria-label="Setup link" />
          <Button type="button" size="icon" variant="outline" onClick={handleCopy} className="shrink-0">
            {copied ? <CheckCircle className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
          </Button>
        </div>
        <div className="space-y-2 rounded-md bg-muted p-3 text-sm">
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">Corporate</span>
            <span className="text-right font-medium">{invite.corporateName}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">Admin</span>
            <span className="text-right font-medium">{invite.adminName}</span>
          </div>
          {invite.adminPhone ? (
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Phone</span>
              <span className="font-medium">{invite.adminPhone}</span>
            </div>
          ) : null}
          {invite.adminEmail ? (
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Email</span>
              <span className="text-right font-medium">{invite.adminEmail}</span>
            </div>
          ) : null}
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">Expires</span>
            <span className="text-right font-medium">
              {new Date(invite.tokenExpiresAt).toLocaleString()} ({invite.expiresInDays} days)
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">Send via</span>
            <span className="font-medium">{channelLabels[channel]}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">Send status</span>
            <span className="font-medium capitalize">
              {delivery?.dryRun ? "Logged (dry-run)" : delivery?.status || "skipped"}
            </span>
          </div>
          {delivery?.reason && delivery.status !== "sent" ? (
            <p className="text-xs text-muted-foreground">{delivery.reason}</p>
          ) : null}
        </div>
      </CardContent>
      {onDone ? (
        <CardFooter className="justify-end border-t px-6 py-4">
          <Button type="button" onClick={onDone}>
            Done
          </Button>
        </CardFooter>
      ) : null}
    </Card>
  )
}
