"use client"

import { useEffect, useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useInviteCorporateAdmin, useResendCorporateInvite } from "@/hooks/use-corporates"
import { zEmail, zPersonName, zPhone } from "@/lib/form-validation"
import type { CorporateInvite, TenantInviteChannel } from "@/lib/api/types"

const schema = z.object({
  fullName: zPersonName("Admin name"),
  email: zEmail,
  phone: zPhone,
})

type FormValues = z.infer<typeof schema>

interface InviteAdminDialogProps {
  corporateId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onInvited: (invite: CorporateInvite) => void
}

export function InviteAdminDialog({ corporateId, open, onOpenChange, onInvited }: InviteAdminDialogProps) {
  const inviteAdmin = useInviteCorporateAdmin(corporateId)
  const [inviteChannel, setInviteChannel] = useState<TenantInviteChannel>("sms")
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { fullName: "", email: "", phone: "" },
  })

  useEffect(() => {
    if (!open) {
      reset({ fullName: "", email: "", phone: "" })
      setInviteChannel("sms")
    }
  }, [open, reset])

  const onSubmit = (data: FormValues) => {
    inviteAdmin.mutate(
      { ...data, inviteChannel },
      {
        onSuccess: (corporate) => {
          if (corporate?.invite) onInvited(corporate.invite)
          onOpenChange(false)
        },
      },
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Invite admin</DialogTitle>
          <DialogDescription>
            They get a one-time setup link and choose their own password. One person belongs to one corporate.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="admin-name">Name</Label>
            <Input id="admin-name" autoComplete="name" {...register("fullName")} />
            {errors.fullName ? <p className="text-sm text-destructive">{errors.fullName.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="admin-email">Email</Label>
            <Input id="admin-email" type="email" autoComplete="email" {...register("email")} />
            {errors.email ? <p className="text-sm text-destructive">{errors.email.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="admin-phone">Phone</Label>
            <Input id="admin-phone" type="tel" autoComplete="tel" placeholder="9876543210" {...register("phone")} />
            {errors.phone ? <p className="text-sm text-destructive">{errors.phone.message}</p> : null}
          </div>
          <InviteChannelField value={inviteChannel} onChange={setInviteChannel} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={inviteAdmin.isPending}>
              {inviteAdmin.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Create setup link
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

interface ResendInviteDialogProps {
  corporateId: string
  admin: { id: string; fullName: string } | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onInvited: (invite: CorporateInvite) => void
}

export function ResendInviteDialog({ corporateId, admin, open, onOpenChange, onInvited }: ResendInviteDialogProps) {
  const resend = useResendCorporateInvite(corporateId)
  const [inviteChannel, setInviteChannel] = useState<TenantInviteChannel>("sms")

  useEffect(() => {
    if (open) setInviteChannel("sms")
  }, [open])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>New setup link</DialogTitle>
          <DialogDescription>
            {admin ? `This replaces the previous link for ${admin.fullName}.` : "Create a new setup link."} Setup that
            is already complete cannot be resent.
          </DialogDescription>
        </DialogHeader>
        <InviteChannelField value={inviteChannel} onChange={setInviteChannel} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            disabled={!admin || resend.isPending}
            onClick={() => {
              if (!admin) return
              resend.mutate(
                { adminId: admin.id, inviteChannel },
                {
                  onSuccess: (invite) => {
                    if (invite) onInvited(invite)
                    onOpenChange(false)
                  },
                },
              )
            }}
          >
            {resend.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Create link
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function InviteChannelField({
  value,
  onChange,
}: {
  value: TenantInviteChannel
  onChange: (value: TenantInviteChannel) => void
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor="invite-channel">Send setup link via</Label>
      <Select value={value} onValueChange={(next) => onChange(next as TenantInviteChannel)}>
        <SelectTrigger id="invite-channel">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="sms">SMS</SelectItem>
          <SelectItem value="whatsapp">WhatsApp</SelectItem>
          <SelectItem value="none">Don&apos;t send — copy the link</SelectItem>
        </SelectContent>
      </Select>
      <p className="text-xs text-muted-foreground">The setup link is always shown here, even when the send fails.</p>
    </div>
  )
}
