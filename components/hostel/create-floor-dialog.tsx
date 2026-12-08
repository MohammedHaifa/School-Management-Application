"use client"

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
import { useCreateHostelFloor } from "@/hooks/use-hostel"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  blockId: string
}

interface FormData {
  floorNumber: number
  name: string
  gender: string
}

export function CreateHostelFloorDialog({ open, onOpenChange, blockId }: Props) {
  const { register, handleSubmit, formState: { errors }, reset, setValue, watch } = useForm<FormData>({
    defaultValues: { floorNumber: 1, name: "", gender: "" },
  })
  const createFloor = useCreateHostelFloor()
  const gender = watch("gender")

  const onSubmit = async (data: FormData) => {
    await createFloor.mutateAsync({
      blockId,
      floorNumber: Number(data.floorNumber),
      name: data.name || undefined,
      gender: (data.gender || undefined) as "Male" | "Female" | "Other" | undefined,
    })
    reset()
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
              <DialogTitle>Add Floor</DialogTitle>
              <DialogDescription>Add a new floor to this hostel block</DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="floorNumber">Floor number <span className="text-destructive">*</span></Label>
            <Input
              id="floorNumber"
              type="number"
              min={0}
              {...register("floorNumber", { required: "Floor number is required", valueAsNumber: true })}
            />
            {errors.floorNumber ? <p className="text-sm text-destructive">{errors.floorNumber.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="name">Floor name</Label>
            <Input id="name" placeholder="e.g. Ground Floor" maxLength={80} {...register("name", { maxLength: { value: 80, message: "Name must be 80 characters or fewer" } })} />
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
            <Button type="submit" disabled={createFloor.isPending}>
              {createFloor.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Add Floor
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
