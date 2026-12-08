"use client"

import { useEffect } from "react"
import { useForm } from "react-hook-form"
import { Hash } from "lucide-react"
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
import { useCreateLibraryCopy, useUpdateLibraryCopy } from "@/hooks/use-library"
import type { LibraryCopy } from "@/lib/api/library"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  titleId: string
  copy: LibraryCopy | null
}

interface FormData {
  accessionNumber: string
  price: string
  source: string
  acquiredOn: string
  notes: string
  status: string
}

export function LibraryCopyDialog({ open, onOpenChange, titleId, copy }: Props) {
  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm<FormData>()
  const createCopy = useCreateLibraryCopy()
  const updateCopy = useUpdateLibraryCopy()
  const saving = createCopy.isPending || updateCopy.isPending

  useEffect(() => {
    if (!open) return
    reset({
      accessionNumber: copy?.accessionNumber || "",
      price: copy?.price || "",
      source: copy?.source || "",
      acquiredOn: copy?.acquiredOn || "",
      notes: copy?.notes || "",
      status: copy?.status || "available",
    })
  }, [open, copy, reset])

  const onSubmit = async (data: FormData) => {
    if (copy) {
      const payload: Partial<LibraryCopy> = {
        accessionNumber: data.accessionNumber.trim(),
        price: data.price || null,
        source: data.source.trim() || null,
        acquiredOn: data.acquiredOn || null,
        notes: data.notes.trim() || null,
      }
      if (data.status && data.status !== copy.status) payload.status = data.status as LibraryCopy["status"]
      await updateCopy.mutateAsync({ id: copy.id, data: payload })
    } else {
      await createCopy.mutateAsync({
        titleId,
        accessionNumber: data.accessionNumber.trim(),
        price: data.price || undefined,
        source: data.source.trim() || undefined,
        acquiredOn: data.acquiredOn || undefined,
        notes: data.notes.trim() || undefined,
      })
    }
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Hash className="h-5 w-5 text-primary" />
            </div>
            <div>
              <DialogTitle>{copy ? "Edit copy" : "Add accession"}</DialogTitle>
              <DialogDescription>One physical copy. Use the number from the paper register.</DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="accessionNumber">Accession number <span className="text-destructive">*</span></Label>
            <Input id="accessionNumber" {...register("accessionNumber", { required: "Accession number is required" })} />
            {errors.accessionNumber ? <p className="text-xs text-destructive">{errors.accessionNumber.message}</p> : null}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="price">Price</Label>
              <Input id="price" {...register("price")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="source">Source</Label>
              <Input id="source" placeholder="purchase, gift…" {...register("source")} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="acquiredOn">Acquired on</Label>
            <Input id="acquiredOn" type="date" {...register("acquiredOn")} />
          </div>
          {copy && copy.status !== "issued" ? (
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={watch("status")} onValueChange={(v) => setValue("status", v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={copy.status}>{copy.status}</SelectItem>
                  {copy.status === "available" ? (
                    <>
                      <SelectItem value="damaged">damaged</SelectItem>
                      <SelectItem value="lost">lost</SelectItem>
                      <SelectItem value="withdrawn">withdrawn</SelectItem>
                    </>
                  ) : null}
                  {copy.status === "damaged" ? (
                    <>
                      <SelectItem value="available">available</SelectItem>
                      <SelectItem value="withdrawn">withdrawn</SelectItem>
                    </>
                  ) : null}
                  {copy.status === "lost" ? (
                    <>
                      <SelectItem value="available">available</SelectItem>
                      <SelectItem value="withdrawn">withdrawn</SelectItem>
                    </>
                  ) : null}
                </SelectContent>
              </Select>
            </div>
          ) : null}
          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea id="notes" rows={2} {...register("notes")} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving…" : copy ? "Save" : "Add copy"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
