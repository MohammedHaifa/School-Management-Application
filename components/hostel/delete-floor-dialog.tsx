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
import { useDeleteHostelFloor } from "@/hooks/use-hostel"
import type { HostelFloor } from "@/lib/api/hostel"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  floor: HostelFloor | null
}

export function DeleteHostelFloorDialog({ open, onOpenChange, floor }: Props) {
  const deleteFloor = useDeleteHostelFloor()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-destructive/10">
              <Trash2 className="h-5 w-5 text-destructive" />
            </div>
            <div>
              <DialogTitle>Delete floor</DialogTitle>
              <DialogDescription>
                Delete floor {floor?.floorNumber}{floor?.name ? ` · ${floor.name}` : ""}? This fails if students are still allocated.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            variant="destructive"
            disabled={!floor || deleteFloor.isPending}
            onClick={() => floor && deleteFloor.mutate(floor.id, { onSuccess: () => onOpenChange(false) })}
          >
            {deleteFloor.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
