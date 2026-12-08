"use client"

import { useForm } from "react-hook-form"
import { Loader2, DoorOpen } from "lucide-react"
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
import { useCreateHostelRoom, useHostelRoomTypes } from "@/hooks/use-hostel"
import { unwrapList } from "@/lib/api/hostel"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  floorId: string
}

interface FormData {
  roomNumber: string
  roomTypeId: string
  capacity: number
}

export function CreateHostelRoomDialog({ open, onOpenChange, floorId }: Props) {
  const { register, handleSubmit, formState: { errors }, reset, setValue, watch } = useForm<FormData>({
    defaultValues: { roomNumber: "", roomTypeId: "", capacity: 1 },
  })
  const createRoom = useCreateHostelRoom()
  const roomTypes = useHostelRoomTypes()
  const types = unwrapList<{ id: string; name: string; defaultCapacity: number }>(roomTypes.data)
  const roomTypeId = watch("roomTypeId")

  const onSubmit = async (data: FormData) => {
    await createRoom.mutateAsync({
      floorId,
      roomNumber: data.roomNumber.trim(),
      roomTypeId: data.roomTypeId,
      capacity: Number(data.capacity),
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
              <DoorOpen className="h-5 w-5 text-primary" />
            </div>
            <div>
              <DialogTitle>Add Room</DialogTitle>
              <DialogDescription>Add a room to this floor</DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="roomNumber">Room # <span className="text-destructive">*</span></Label>
              <Input id="roomNumber" placeholder="101" {...register("roomNumber", { required: "Required" })} />
              {errors.roomNumber ? <p className="text-sm text-destructive">{errors.roomNumber.message}</p> : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="capacity">Capacity</Label>
              <Input id="capacity" type="number" min={1} {...register("capacity", { valueAsNumber: true, min: 1 })} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Room type <span className="text-destructive">*</span></Label>
            <Select
              value={roomTypeId}
              onValueChange={(value) => {
                const type = types.find((item) => item.id === value)
                setValue("roomTypeId", value)
                if (type?.defaultCapacity) setValue("capacity", type.defaultCapacity)
              }}
            >
              <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
              <SelectContent>
                {types.map((type) => (
                  <SelectItem key={type.id} value={type.id}>{type.name} ({type.defaultCapacity})</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={createRoom.isPending || !roomTypeId}>
              {createRoom.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Add Room
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
