"use client"

import { useState } from "react"
import { Plus, Trash2, FileText, Loader2 } from "lucide-react"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { FileUpload } from "@/components/shared/file-upload"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import {
  useAddQualification,
  useUpdateQualification,
  useDeleteQualification,
  useQualifications,
} from "@/hooks/use-teachers"
import type { TeacherQualification } from "@/lib/api/teachers"
import { toast } from "@/components/ui/sonner"

function newUploadKey() {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `new-${Date.now()}`
}

export function TeacherQualifications({ teacherId }: { teacherId: string }) {
  const { data: qualifications = [], isLoading } = useQualifications(teacherId || null)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingQual, setEditingQual] = useState<TeacherQualification | null>(null)
  const [uploadKey, setUploadKey] = useState(newUploadKey)
  const [formData, setFormData] = useState({
    qualificationName: "",
    institution: "",
    yearOfPassing: "",
    documentUrl: "",
  })

  const createQual = useAddQualification()
  const updateQual = useUpdateQualification()
  const deleteQual = useDeleteQualification()
  const saving = createQual.isPending || updateQual.isPending

  const handleAdd = () => {
    setEditingQual(null)
    setUploadKey(newUploadKey())
    setFormData({ qualificationName: "", institution: "", yearOfPassing: "", documentUrl: "" })
    setIsDialogOpen(true)
  }

  const handleEdit = (qual: TeacherQualification) => {
    setEditingQual(qual)
    setUploadKey(qual.id)
    setFormData({
      qualificationName: qual.qualificationName,
      institution: qual.institution || "",
      yearOfPassing: qual.yearOfPassing?.toString() || "",
      documentUrl: qual.documentUrl || "",
    })
    setIsDialogOpen(true)
  }

  const handleSave = () => {
    if (!teacherId) return
    const year = formData.yearOfPassing ? parseInt(formData.yearOfPassing, 10) : undefined
    const currentYear = new Date().getFullYear()
    if (year !== undefined && (!Number.isFinite(year) || year < 1950 || year > currentYear + 1)) {
      toast.error(`Year of passing must be between 1950 and ${currentYear + 1}`)
      return
    }
    const data = {
      qualificationName: formData.qualificationName.trim(),
      institution: formData.institution.trim() || undefined,
      yearOfPassing: year,
      documentUrl: formData.documentUrl || undefined,
    }
    const onDone = () => {
      setIsDialogOpen(false)
      setEditingQual(null)
    }
    if (editingQual) {
      updateQual.mutate({ teacherId, qualificationId: editingQual.id, data }, { onSuccess: onDone })
    } else {
      createQual.mutate({ teacherId, data }, { onSuccess: onDone })
    }
  }

  const handleDelete = (qualId: string) => {
    if (!teacherId) return
    if (confirm("Are you sure you want to delete this qualification?")) {
      deleteQual.mutate({ teacherId, qualificationId: qualId })
    }
  }

  if (!teacherId) {
    return (
      <div className="flex h-40 items-center justify-center text-muted-foreground">
        Please complete Step 1 to add qualifications
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Add multiple certificates. Each one is saved as its own record.</p>
        <Button type="button" onClick={handleAdd} size="sm">
          <Plus className="mr-2 h-4 w-4" />
          Add Qualification
        </Button>
      </div>

      {isLoading ? (
        <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Loading qualifications…
        </div>
      ) : qualifications.length > 0 ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Qualification</TableHead>
              <TableHead>Institution</TableHead>
              <TableHead>Year</TableHead>
              <TableHead>Certificate</TableHead>
              <TableHead className="w-[120px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {qualifications.map((qual) => (
              <TableRow key={qual.id}>
                <TableCell className="font-medium">{qual.qualificationName}</TableCell>
                <TableCell>{qual.institution || "—"}</TableCell>
                <TableCell>{qual.yearOfPassing || "—"}</TableCell>
                <TableCell>
                  {qual.documentUrl ? (
                    <Button type="button" variant="ghost" size="sm" onClick={() => window.open(qual.documentUrl, "_blank")}>
                      <FileText className="mr-1 h-4 w-4" />
                      View
                    </Button>
                  ) : (
                    <span className="text-sm text-muted-foreground">No file</span>
                  )}
                </TableCell>
                <TableCell>
                  <div className="flex gap-2">
                    <Button type="button" variant="ghost" size="sm" onClick={() => handleEdit(qual)}>
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(qual.id)}
                      className="text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <div className="flex h-40 flex-col items-center justify-center rounded-lg border-2 border-dashed">
          <p className="text-muted-foreground">No qualifications added yet</p>
          <Button type="button" variant="link" onClick={handleAdd} className="mt-2">
            Add your first qualification
          </Button>
        </div>
      )}

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl" onOpenAutoFocus={(event) => event.preventDefault()}>
          <DialogHeader>
            <DialogTitle>{editingQual ? "Edit Qualification" : "Add Qualification"}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Qualification Name *</Label>
                <Input
                  value={formData.qualificationName}
                  onChange={(e) => setFormData({ ...formData, qualificationName: e.target.value })}
                  placeholder="e.g., B.Ed, M.Sc"
                />
              </div>
              <div className="space-y-2">
                <Label>Year of Passing</Label>
                <Input
                  value={formData.yearOfPassing}
                  onChange={(e) => setFormData({ ...formData, yearOfPassing: e.target.value })}
                  placeholder="e.g., 2020"
                  type="number"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Institution *</Label>
              <Input
                value={formData.institution}
                onChange={(e) => setFormData({ ...formData, institution: e.target.value })}
                placeholder="University/College name"
              />
            </div>
            <div className="space-y-2">
              <Label>Upload Certificate</Label>
              <FileUpload
                key={uploadKey}
                category="teachers"
                entityId={teacherId}
                documentType={`qualification_${uploadKey}`}
                value={formData.documentUrl}
                onUploadComplete={(url) => setFormData((prev) => ({ ...prev, documentUrl: url }))}
                accept="application/pdf,image/*"
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleSave}
              disabled={saving || !formData.qualificationName.trim() || !formData.institution.trim()}
            >
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {editingQual ? "Update" : "Add"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
