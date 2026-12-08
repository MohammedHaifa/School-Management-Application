"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Send, Loader2, Copy, CheckCircle, RefreshCw } from "lucide-react"
import { useResendParentInvite, useSendInvite } from "@/hooks/use-parents"
import { parentStatusLabel } from "@/lib/parents/invite-plan.js"
import type { ParentInviteFailure, ParentInviteLink } from "@/lib/api/parents"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { toast } from "sonner"
import { cn } from "@/lib/utils"

interface InviteParentButtonProps {
  parentId: string
  parentName: string
  isRegistered: boolean
  registrationTokenExp?: string | null
  className?: string
}

interface ResendView {
  parentName: string
  phone?: string
  email?: string
  inviteLink: string
  status: string
  reason?: string
}

function resendView(
  parentName: string,
  link?: ParentInviteLink,
  failure?: ParentInviteFailure,
): ResendView | null {
  const inviteLink = link?.inviteLink || failure?.inviteLink
  if (!inviteLink) return null
  return {
    parentName: link?.parentName || failure?.parentName || parentName,
    phone: link?.phone || failure?.phone,
    email: link?.email || failure?.email,
    inviteLink,
    status: link?.status || "Not sent",
    reason: failure?.reason,
  }
}

export function InviteParentButton({
  parentId,
  parentName,
  isRegistered,
  registrationTokenExp,
  className,
}: InviteParentButtonProps) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [dialogMode, setDialogMode] = useState<"send" | "resend">("send")
  const [resent, setResent] = useState<ResendView | null>(null)
  const sendInvite = useSendInvite()
  const resendInvite = useResendParentInvite()
  const pending =
    parentStatusLabel({ isRegistered, registrationTokenExp }) === "Pending Invite"

  if (isRegistered) {
    return null
  }

  const handleResend = () => {
    resendInvite.mutate(parentId, {
      onSuccess: (response) => {
        const view = resendView(parentName, response.data?.links?.[0], response.data?.failed?.[0])
        if (!view) return
        setCopied(false)
        setDialogMode("resend")
        setResent(view)
        setOpen(true)
      },
    })
  }

  const handleSendInvite = () => {
    sendInvite.mutate(parentId, {
      onSuccess: () => {
        setCopied(false)
        setDialogMode("send")
        setOpen(true)
      },
    })
  }

  const handleCopy = (link: string) => {
    navigator.clipboard.writeText(link)
    setCopied(true)
    toast.success("Invite link copied to clipboard")
    setTimeout(() => setCopied(false), 3000)
  }

  return (
    <>
      {pending ? (
        <Button
          variant="outline"
          size="sm"
          onClick={handleResend}
          disabled={resendInvite.isPending}
          className={cn("gap-1.5", className)}
        >
          {resendInvite.isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" />
          )}
          Resend
        </Button>
      ) : (
        <Button
          variant="outline"
          size="sm"
          onClick={handleSendInvite}
          disabled={sendInvite.isPending}
          className={cn("gap-1.5", className)}
        >
          {sendInvite.isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Send className="h-3.5 w-3.5" />
          )}
          Send Invite
        </Button>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{dialogMode === "resend" ? "Invite resent" : "Invite Sent"}</DialogTitle>
            <DialogDescription>
              {dialogMode === "resend"
                ? "This uses the same registration link. A new text is sent only when the phone can receive SMS."
                : "The registration link was sent by SMS if a phone is on file. You can still copy it below."}
            </DialogDescription>
          </DialogHeader>

          {dialogMode === "resend" && resent && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Input readOnly value={resent.inviteLink} className="font-mono text-xs" />
                <Button
                  size="icon"
                  variant="outline"
                  onClick={() => handleCopy(resent.inviteLink)}
                  className="shrink-0"
                >
                  {copied ? (
                    <CheckCircle className="h-4 w-4 text-emerald-500" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>
              <div className="space-y-2 rounded-md bg-muted p-3 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Parent</span>
                  <span className="font-medium">{resent.parentName}</span>
                </div>
                {resent.phone && (
                  <div className="flex justify-between gap-3">
                    <span className="text-muted-foreground">Phone</span>
                    <span className="font-medium">{resent.phone}</span>
                  </div>
                )}
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">SMS</span>
                  <span className="font-medium">{resent.status}</span>
                </div>
                {registrationTokenExp && (
                  <div className="flex justify-between gap-3">
                    <span className="text-muted-foreground">Expires</span>
                    <span className="text-right font-medium">
                      {new Date(registrationTokenExp).toLocaleString()}
                    </span>
                  </div>
                )}
                {resent.reason && resent.status !== "SMS sent" && resent.status !== "Logged (dry-run)" && (
                  <p className="text-xs text-muted-foreground">{resent.reason}</p>
                )}
              </div>
            </div>
          )}

          {dialogMode === "send" && sendInvite.data?.data && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Input
                  readOnly
                  value={sendInvite.data.data.inviteLink}
                  className="font-mono text-xs"
                />
                <Button
                  size="icon"
                  variant="outline"
                  onClick={() => handleCopy(sendInvite.data!.data!.inviteLink)}
                  className="shrink-0"
                >
                  {copied ? (
                    <CheckCircle className="h-4 w-4 text-emerald-500" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>

              <div className="rounded-md bg-muted p-3 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Parent</span>
                  <span className="font-medium">{sendInvite.data.data.parentName}</span>
                </div>
                {sendInvite.data.data.phone && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Phone</span>
                    <span className="font-medium">{sendInvite.data.data.phone}</span>
                  </div>
                )}
                {sendInvite.data.data.email && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Email</span>
                    <span className="font-medium">{sendInvite.data.data.email}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Expires</span>
                  <span className="font-medium">
                    {new Date(sendInvite.data.data.tokenExpiresAt).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">SMS</span>
                  <span className="font-medium capitalize">
                    {sendInvite.data.data.sms?.dryRun
                      ? "Logged (dry-run)"
                      : sendInvite.data.data.sms?.status || "skipped"}
                  </span>
                </div>
                {sendInvite.data.data.sms?.reason && sendInvite.data.data.sms?.status !== "sent" && (
                  <p className="text-xs text-muted-foreground">{sendInvite.data.data.sms.reason}</p>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
