"use client"

import { Loader2, AlertTriangle } from "lucide-react"
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { useDeleteLearnBook } from "@/hooks/use-learn-catalog"
import type { LearnBook } from "@/lib/api/learn"

export function DeleteTextbookDialog({
  open,
  onOpenChange,
  book,
  onDeleted,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  book: LearnBook | null
  onDeleted?: () => void
}) {
  const remove = useDeleteLearnBook()

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
              <AlertTriangle className="h-6 w-6 text-destructive" />
            </div>
            <div>
              <AlertDialogTitle>Delete textbook</AlertDialogTitle>
              <AlertDialogDescription>
                Delete {book?.subject || book?.title} for grade {book?.grade}? Learn will stop
                using this book. You can add the same board, grade, and subject again and upload a
                new PDF.
              </AlertDialogDescription>
            </div>
          </div>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={remove.isPending || !book}
            onClick={() => {
              if (!book) return
              remove.mutate(book.id, {
                onSuccess: () => {
                  onOpenChange(false)
                  onDeleted?.()
                },
              })
            }}
          >
            {remove.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Delete
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
