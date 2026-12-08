"use client"

import { useEffect } from "react"
import { useForm } from "react-hook-form"
import { Tag } from "lucide-react"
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
import { useCreateLibraryCategory, useUpdateLibraryCategory } from "@/hooks/use-library"
import type { LibraryCategory } from "@/lib/api/library"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  category: LibraryCategory | null
}

export function LibraryCategoryDialog({ open, onOpenChange, category }: Props) {
  const { register, handleSubmit, reset, formState: { errors } } = useForm<{ name: string; description: string }>()
  const createCategory = useCreateLibraryCategory()
  const updateCategory = useUpdateLibraryCategory()
  const saving = createCategory.isPending || updateCategory.isPending

  useEffect(() => {
    if (!open) return
    reset({ name: category?.name || "", description: category?.description || "" })
  }, [open, category, reset])

  const onSubmit = async (data: { name: string; description: string }) => {
    const payload = { name: data.name.trim(), description: data.description.trim() }
    if (category) await updateCategory.mutateAsync({ id: category.id, data: payload })
    else await createCategory.mutateAsync(payload)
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
              <DialogTitle>{category ? "Edit category" : "Add category"}</DialogTitle>
              <DialogDescription>Fiction, Reference, Textbook, or your own labels.</DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Name <span className="text-destructive">*</span></Label>
            <Input id="name" maxLength={80} {...register("name", { required: "Name is required", maxLength: { value: 80, message: "Name must be 80 characters or fewer" } })} />
            {errors.name ? <p className="text-xs text-destructive">{errors.name.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Input id="description" {...register("description")} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving…" : category ? "Save" : "Create"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
