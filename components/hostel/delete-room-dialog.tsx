"use client"

import { Loader2, Trash2 } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { useDeleteHostelRoom } from "@/hooks/use-hostel"
import type { HostelRoom } from "@/lib/api/hostel"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  room: HostelRoom | null
}

export function DeleteHostelRoomDialog({ open, onOpenChange, room }: Props) {
  const deleteRoom = useDeleteHostelRoom()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-destructive/10">
              <Trash2 className="h-5 w-5 text-destructive" />
            </div>
            <div>
              <DialogTitle>Delete room</DialogTitle>
              <DialogDescription>
                Delete room {room?.roomNumber}? This fails if students are still allocated.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            variant="destructive"
            disabled={!room || deleteRoom.isPending}
            onClick={() => room && deleteRoom.mutate(room.id, { onSuccess: () => onOpenChange(false) })}
          >
            {deleteRoom.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
