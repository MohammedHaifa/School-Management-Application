"use client"

import { useEffect } from "react"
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
import { useCreateReferralUser } from "@/hooks/use-referrals"
import { zPersonName, zPhone } from "@/lib/form-validation"

const schema = z.object({
  name: zPersonName("Name"),
  phone: zPhone,
})

type FormValues = z.infer<typeof schema>

interface AddReferralUserDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function AddReferralUserDialog({ open, onOpenChange }: AddReferralUserDialogProps) {
  const createUser = useCreateReferralUser()
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", phone: "" },
  })

  useEffect(() => {
    if (!open) reset({ name: "", phone: "" })
  }, [open, reset])

  const onSubmit = (data: FormValues) => {
    createUser.mutate(data, {
      onSuccess: () => onOpenChange(false),
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>Add referral user</DialogTitle>
          <DialogDescription>
            These people are a company directory only. They are not app users and do not get login access.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="referral-name">Name</Label>
            <Input id="referral-name" placeholder="Priya Sharma" autoComplete="name" {...register("name")} />
            {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="referral-phone">Phone number</Label>
            <Input
              id="referral-phone"
              type="tel"
              placeholder="9876543210"
              autoComplete="tel"
              {...register("phone")}
            />
            {errors.phone && <p className="text-sm text-destructive">{errors.phone.message}</p>}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createUser.isPending}>
              {createUser.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Add user
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
