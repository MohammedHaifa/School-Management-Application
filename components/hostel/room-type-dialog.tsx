"use client"

import { useEffect } from "react"
import { useForm } from "react-hook-form"
import { Loader2, Tag } from "lucide-react"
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
import { useCreateHostelRoomType, useUpdateHostelRoomType } from "@/hooks/use-hostel"
import type { HostelRoomType } from "@/lib/api/hostel"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  roomType: HostelRoomType | null
}

interface FormData {
  name: string
  defaultCapacity: number
  annualAmount: string
  amenities: string
}

export function HostelRoomTypeDialog({ open, onOpenChange, roomType }: Props) {
  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormData>({
    defaultValues: { name: "", defaultCapacity: 1, annualAmount: "", amenities: "" },
  })
  const createType = useCreateHostelRoomType()
  const updateType = useUpdateHostelRoomType()

  useEffect(() => {
    if (!open) return
    reset({
      name: roomType?.name || "",
      defaultCapacity: roomType?.defaultCapacity || 1,
      annualAmount: roomType?.annualAmount == null || roomType?.annualAmount === "" ? "" : String(roomType?.annualAmount),
      amenities: Array.isArray(roomType?.amenities) ? (roomType?.amenities ?? []).join(", ") : "",
    })
  }, [open, roomType, reset])

  const onSubmit = async (data: FormData) => {
    const amenities = data.amenities.split(",").map((item) => item.trim()).filter(Boolean)
    const trimmedAmount = String(data.annualAmount ?? "").trim()
    const payload = {
      name: data.name.trim(),
      defaultCapacity: Number(data.defaultCapacity) || 1,
      annualAmount: trimmedAmount === "" ? null : Number(trimmedAmount),
      amenities,
    }
    if (payload.annualAmount !== null && (!Number.isFinite(payload.annualAmount) || payload.annualAmount < 0)) {
      return
    }
    if (roomType) {
      await updateType.mutateAsync({ id: roomType.id, data: payload })
    } else {
      await createType.mutateAsync(payload)
    }
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Tag className="h-5 w-5 text-primary" />
            </div>
            <div>
              <DialogTitle>{roomType ? "Edit room type" : "Add room type"}</DialogTitle>
              <DialogDescription>Name, default beds, annual hostel rent, and amenities.</DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Name <span className="text-destructive">*</span></Label>
            <Input id="name" placeholder="e.g. 4-sharing" maxLength={80} {...register("name", { required: "Name is required", maxLength: { value: 80, message: "Name must be 80 characters or fewer" } })} />
            {errors.name ? <p className="text-sm text-destructive">{errors.name.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="defaultCapacity">Default capacity</Label>
            <Input id="defaultCapacity" type="number" min={1} {...register("defaultCapacity", { valueAsNumber: true, min: 1 })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="annualAmount">Annual amount</Label>
            <Input
              id="annualAmount"
              type="number"
              min={0}
              step="0.01"
              placeholder="Leave empty if not priced"
              {...register("annualAmount", {
                validate: (value) => {
                  if (!String(value ?? "").trim()) return true
                  const n = Number(value)
                  return (Number.isFinite(n) && n >= 0) || "Enter zero or a positive amount"
                },
              })}
            />
            {errors.annualAmount ? <p className="text-sm text-destructive">{errors.annualAmount.message}</p> : null}
            <p className="text-xs text-muted-foreground">
              Copied onto the student’s Hostel fee when they are allocated a room of this type. Leave empty if this type should not be billed yet.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="amenities">Amenities</Label>
            <Input id="amenities" placeholder="AC, WiFi, attached bath" {...register("amenities")} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={createType.isPending || updateType.isPending}>
              {(createType.isPending || updateType.isPending) ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {roomType ? "Save" : "Add type"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
