"use client"

import { useEffect } from "react"
import { useForm } from "react-hook-form"
import { Loader2, Layers } from "lucide-react"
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
import { useUpdateHostelFloor } from "@/hooks/use-hostel"
import type { HostelFloor } from "@/lib/api/hostel"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  floor: HostelFloor | null
}

interface FormData {
  floorNumber: number
  name: string
  gender: string
}

export function EditHostelFloorDialog({ open, onOpenChange, floor }: Props) {
  const { register, handleSubmit, formState: { errors }, reset, setValue, watch } = useForm<FormData>()
  const updateFloor = useUpdateHostelFloor()
  const gender = watch("gender")

  useEffect(() => {
    if (floor) {
      reset({
        floorNumber: floor.floorNumber,
        name: floor.name || "",
        gender: floor.gender || "",
      })
    }
  }, [floor, reset])

  const onSubmit = async (data: FormData) => {
    if (!floor) return
    await updateFloor.mutateAsync({
      id: floor.id,
      data: {
        floorNumber: Number(data.floorNumber),
        name: data.name || undefined,
        gender: (data.gender || null) as "Male" | "Female" | "Other" | null,
      },
    })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Layers className="h-5 w-5 text-primary" />
            </div>
            <div>
              <DialogTitle>Edit Floor</DialogTitle>
              <DialogDescription>Update this floor</DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="floorNumber">Floor number <span className="text-destructive">*</span></Label>
            <Input id="floorNumber" type="number" min={0} {...register("floorNumber", { required: "Required", valueAsNumber: true })} />
            {errors.floorNumber ? <p className="text-sm text-destructive">{errors.floorNumber.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="name">Floor name</Label>
            <Input id="name" maxLength={80} {...register("name", { maxLength: { value: 80, message: "Name must be 80 characters or fewer" } })} />
          </div>
          <div className="space-y-2">
            <Label>Gender</Label>
            <Select value={gender || "__inherit"} onValueChange={(value) => setValue("gender", value === "__inherit" ? "" : value)}>
              <SelectTrigger><SelectValue placeholder="Inherit from block" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__inherit">Inherit from block</SelectItem>
                <SelectItem value="Male">Boys</SelectItem>
                <SelectItem value="Female">Girls</SelectItem>
                <SelectItem value="Other">Common</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={updateFloor.isPending}>
              {updateFloor.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
