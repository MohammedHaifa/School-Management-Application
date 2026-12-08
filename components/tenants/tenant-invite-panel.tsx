"use client"

import { useState } from "react"
import { CheckCircle, Copy } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import type { TenantAdminInvite, TenantInviteChannel } from "@/lib/api/types"

const channelLabels: Record<TenantInviteChannel, string> = {
  sms: "SMS",
  whatsapp: "WhatsApp",
  none: "Not sent",
}

function inviteDelivery(invite: TenantAdminInvite) {
  return invite.delivery || invite.whatsapp
}

function inviteChannel(invite: TenantAdminInvite): TenantInviteChannel {
  if (invite.inviteChannel) return invite.inviteChannel
  if (invite.whatsapp) return "whatsapp"
  return "none"
}

const inviteStorageKey = (tenantId: string) => `tenant-invite:${tenantId}`

export function storeTenantInvite(tenantId: string, invite: TenantAdminInvite) {
  if (typeof window === "undefined") return
  sessionStorage.setItem(inviteStorageKey(tenantId), JSON.stringify(invite))
}

export function readTenantInvite(tenantId: string): TenantAdminInvite | null {
  if (typeof window === "undefined") return null
  const raw = sessionStorage.getItem(inviteStorageKey(tenantId))
  if (!raw) return null
  try {
    return JSON.parse(raw) as TenantAdminInvite
  } catch {
    return null
  }
}

export function clearTenantInvite(tenantId: string) {
  if (typeof window === "undefined") return
  sessionStorage.removeItem(inviteStorageKey(tenantId))
}

interface TenantInvitePanelProps {
  invite: TenantAdminInvite
  onDone?: () => void
}

export function TenantInvitePanel({ invite, onDone }: TenantInvitePanelProps) {
  const [copied, setCopied] = useState(false)
  const delivery = inviteDelivery(invite)
  const channel = inviteChannel(invite)

  const handleCopy = () => {
    navigator.clipboard.writeText(invite.inviteLink)
    setCopied(true)
    toast.success("Setup link copied to clipboard")
    setTimeout(() => setCopied(false), 3000)
  }

  return (
    <Card className="max-w-3xl border-emerald-200 dark:border-emerald-900">
      <CardHeader>
        <CardTitle>Share the admin setup link</CardTitle>
        <CardDescription>
          One-time setup link for the school admin. They set their own password — it expires and cannot be reused.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-2">
          <Input readOnly value={invite.inviteLink} className="font-mono text-xs" />
          <Button type="button" size="icon" variant="outline" onClick={handleCopy} className="shrink-0">
            {copied ? <CheckCircle className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
          </Button>
        </div>
        <div className="rounded-md bg-muted p-3 space-y-2 text-sm">
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">Admin</span>
            <span className="font-medium text-right">{invite.adminName}</span>
          </div>
          {invite.adminPhone && (
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Phone</span>
              <span className="font-medium">{invite.adminPhone}</span>
            </div>
          )}
          {invite.adminEmail && (
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Email</span>
              <span className="font-medium text-right">{invite.adminEmail}</span>
            </div>
          )}
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">Expires</span>
            <span className="font-medium">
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
          {delivery?.reason && delivery?.status !== "sent" && (
            <p className="text-xs text-muted-foreground">{delivery.reason}</p>
          )}
        </div>
      </CardContent>
      {onDone && (
        <CardFooter className="justify-end border-t px-6 py-4">
          <Button type="button" onClick={onDone}>
            Done
          </Button>
        </CardFooter>
      )}
    </Card>
  )
}
