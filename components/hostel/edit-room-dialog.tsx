"use client"

import { useEffect } from "react"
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
import { useHostelRoomTypes, useUpdateHostelRoom } from "@/hooks/use-hostel"
import { unwrapList, type HostelRoom } from "@/lib/api/hostel"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  room: HostelRoom | null
}

interface FormData {
  roomNumber: string
  roomTypeId: string
  capacity: number
  status: string
}

export function EditHostelRoomDialog({ open, onOpenChange, room }: Props) {
  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm<FormData>()
  const updateRoom = useUpdateHostelRoom()
  const roomTypes = useHostelRoomTypes()
  const types = unwrapList<{ id: string; name: string; defaultCapacity: number }>(roomTypes.data)
  const roomTypeId = watch("roomTypeId")
  const status = watch("status")

  useEffect(() => {
    if (!room || !open) return
    reset({
      roomNumber: room.roomNumber,
      roomTypeId: room.roomTypeId || room.roomType?.id || "",
      capacity: room.capacity,
      status: room.status || "active",
    })
  }, [open, room, reset])

  const onSubmit = async (data: FormData) => {
    if (!room) return
    await updateRoom.mutateAsync({
      id: room.id,
      data: {
        roomNumber: data.roomNumber.trim(),
        roomTypeId: data.roomTypeId,
        capacity: Number(data.capacity),
        status: data.status,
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
              <DoorOpen className="h-5 w-5 text-primary" />
            </div>
            <div>
              <DialogTitle>Edit room</DialogTitle>
              <DialogDescription>Update number, type, capacity, or status.</DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="roomNumber">Room # <span className="text-destructive">*</span></Label>
              <Input id="roomNumber" {...register("roomNumber", { required: "Required" })} />
              {errors.roomNumber ? <p className="text-sm text-destructive">{errors.roomNumber.message}</p> : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="capacity">Capacity</Label>
              <Input id="capacity" type="number" min={1} {...register("capacity", { valueAsNumber: true, min: 1 })} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Room type</Label>
            <Select
              value={roomTypeId || ""}
              onValueChange={(value) => {
                const type = types.find((item) => item.id === value)
                setValue("roomTypeId", value)
                if (type?.defaultCapacity) setValue("capacity", type.defaultCapacity)
              }}
            >
              <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
              <SelectContent>
                {types.map((type) => (
                  <SelectItem key={type.id} value={type.id}>{type.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Status</Label>
            <Select value={status || "active"} onValueChange={(value) => setValue("status", value)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={updateRoom.isPending || !roomTypeId}>
              {updateRoom.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
