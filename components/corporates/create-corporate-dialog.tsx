"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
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
import { useCreateCorporate } from "@/hooks/use-corporates"
import { zEntityName } from "@/lib/form-validation"

const schema = z.object({
  name: zEntityName("Corporate name"),
})

type FormValues = z.infer<typeof schema>

interface CreateCorporateDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function CreateCorporateDialog({ open, onOpenChange }: CreateCorporateDialogProps) {
  const router = useRouter()
  const createCorporate = useCreateCorporate()
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: "" },
  })

  useEffect(() => {
    if (!open) reset({ name: "" })
  }, [open, reset])

  const onSubmit = (data: FormValues) => {
    createCorporate.mutate(data.name, {
      onSuccess: (corporate) => {
        onOpenChange(false)
        if (corporate?.id) router.push(`/corporates/${corporate.id}`)
      },
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>Add corporate</DialogTitle>
          <DialogDescription>
            A corporate groups existing schools. It does not hold their students, fees, or staff.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="corporate-name">Name</Label>
            <Input id="corporate-name" placeholder="North Schools" autoComplete="organization" {...register("name")} />
            {errors.name ? <p className="text-sm text-destructive">{errors.name.message}</p> : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createCorporate.isPending}>
              {createCorporate.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Create
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
