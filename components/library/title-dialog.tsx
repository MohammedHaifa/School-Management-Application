"use client"

import { useEffect } from "react"
import { useForm } from "react-hook-form"
import { BookOpen } from "lucide-react"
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
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useCreateLibraryTitle, useUpdateLibraryTitle, useLibraryCategories } from "@/hooks/use-library"
import { unwrapList, type LibraryCategory, type LibraryTitle } from "@/lib/api/library"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: LibraryTitle | null
}

interface FormData {
  title: string
  author: string
  publisher: string
  year: string
  isbn: string
  callNumber: string
  language: string
  categoryId: string
  notes: string
}

export function LibraryTitleDialog({ open, onOpenChange, title }: Props) {
  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm<FormData>()
  const createTitle = useCreateLibraryTitle()
  const updateTitle = useUpdateLibraryTitle()
  const { data: categoryData } = useLibraryCategories()
  const categories = unwrapList<LibraryCategory>(categoryData)
  const saving = createTitle.isPending || updateTitle.isPending

  useEffect(() => {
    if (!open) return
    reset({
      title: title?.title || "",
      author: title?.author || "",
      publisher: title?.publisher || "",
      year: title?.year != null ? String(title.year) : "",
      isbn: title?.isbn || "",
      callNumber: title?.callNumber || "",
      language: title?.language || "",
      categoryId: title?.categoryId || "",
      notes: title?.notes || "",
    })
  }, [open, title, reset])

  const onSubmit = async (data: FormData) => {
    const payload = {
      title: data.title.trim(),
      author: data.author.trim() || null,
      publisher: data.publisher.trim() || null,
      year: data.year ? Number(data.year) : null,
      isbn: data.isbn.trim() || null,
      callNumber: data.callNumber.trim() || null,
      language: data.language.trim() || null,
      categoryId: data.categoryId || null,
      notes: data.notes.trim() || null,
    }
    if (title) await updateTitle.mutateAsync({ id: title.id, data: payload })
    else await createTitle.mutateAsync(payload)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <BookOpen className="h-5 w-5 text-primary" />
            </div>
            <div>
              <DialogTitle>{title ? "Edit title" : "Add title"}</DialogTitle>
              <DialogDescription>Bibliographic record. Copies (accessions) are added next.</DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="title">Title <span className="text-destructive">*</span></Label>
            <Input id="title" maxLength={80} {...register("title", { required: "Title is required", maxLength: { value: 80, message: "Title must be 80 characters or fewer" } })} />
            {errors.title ? <p className="text-xs text-destructive">{errors.title.message}</p> : null}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="author">Author</Label>
              <Input id="author" {...register("author")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="isbn">ISBN</Label>
              <Input id="isbn" {...register("isbn")} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="publisher">Publisher</Label>
              <Input id="publisher" {...register("publisher")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="year">Year</Label>
              <Input id="year" {...register("year")} placeholder="2019" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="callNumber">Call number</Label>
              <Input id="callNumber" {...register("callNumber")} />
            </div>
            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={watch("categoryId") || "none"} onValueChange={(v) => setValue("categoryId", v === "none" ? "" : v)}>
                <SelectTrigger>
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea id="notes" rows={2} {...register("notes")} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving…" : title ? "Save" : "Create"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
