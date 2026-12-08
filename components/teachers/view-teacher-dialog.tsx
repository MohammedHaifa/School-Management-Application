"use client"

import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import type { Teacher } from "@/lib/api/teachers"
import { format } from "date-fns"
import { FileText, Pencil, Trash2 } from "lucide-react"

interface ViewTeacherDialogProps {
  teacher: Teacher | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onEdit?: (teacher: Teacher) => void
  onDelete?: (teacher: Teacher) => void
}

function formatDate(value?: string | null) {
  if (!value) return "—"
  try {
    return format(new Date(value), "MMM dd, yyyy")
  } catch {
    return "—"
  }
}

export function ViewTeacherDialog({
  teacher,
  open,
  onOpenChange,
  onEdit,
  onDelete,
}: ViewTeacherDialogProps) {
  if (!teacher) return null

  const handleClose = () => onOpenChange(false)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[80vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Staff Details</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {teacher.profilePhotoUrl && (
            <div className="flex justify-center">
              <img
                src={teacher.profilePhotoUrl || "/placeholder.svg"}
                alt={teacher.fullName}
                className="h-32 w-32 rounded-full border-4 border-border object-cover"
              />
            </div>
          )}

          <div>
            <h3 className="mb-3 font-semibold">Basic Information</h3>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">Name:</span>
                <p className="font-medium">{teacher.fullName}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Employee Code:</span>
                <p className="font-medium">{teacher.employeeCode || "—"}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Type:</span>
                <p className="font-medium capitalize">
                  {teacher.employeeType?.replaceAll("_", " ") || "—"}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">Email:</span>
                <p className="font-medium">{teacher.email || "—"}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Phone:</span>
                <p className="font-medium">{teacher.phone || "—"}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Gender:</span>
                <p className="font-medium">{teacher.gender || "—"}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Date of Birth:</span>
                <p className="font-medium">{formatDate(teacher.dateOfBirth)}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Date of Joining:</span>
                <p className="font-medium">{formatDate(teacher.dateOfJoining)}</p>
              </div>
            </div>
          </div>

          <Separator />

          <div>
            <h3 className="mb-3 font-semibold">Qualifications</h3>
            {teacher.qualifications && teacher.qualifications.length > 0 ? (
              <div className="space-y-3">
                {teacher.qualifications.map((qual) => (
                  <div key={qual.id} className="rounded-lg border p-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-medium">{qual.qualificationName}</p>
                        <p className="text-sm text-muted-foreground">{qual.institution}</p>
                        {qual.yearOfPassing && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            Year: {qual.yearOfPassing}
                          </p>
                        )}
                      </div>
                      {qual.documentUrl && (
                        <a href={qual.documentUrl} target="_blank" rel="noopener noreferrer">
                          <Badge variant="outline" className="cursor-pointer">
                            <FileText className="mr-1 h-3 w-3" />
                            Certificate
                          </Badge>
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No qualifications added</p>
            )}
          </div>

          <Separator />

          <div>
            <h3 className="mb-3 font-semibold">Employment History</h3>
            {teacher.employmentHistory && teacher.employmentHistory.length > 0 ? (
              <div className="space-y-3">
                {teacher.employmentHistory.map((history) => (
                  <div key={history.id} className="rounded-lg border p-3">
                    <p className="font-medium">{history.role}</p>
                    <p className="text-sm text-muted-foreground">{history.organizationName}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {history.startDate
                        ? format(new Date(history.startDate), "MMM yyyy")
                        : "—"}{" "}
                      -{" "}
                      {history.endDate
                        ? format(new Date(history.endDate), "MMM yyyy")
                        : "Present"}
                    </p>
                    {history.reasonForLeaving && (
                      <p className="mt-2 text-sm text-muted-foreground">
                        {history.reasonForLeaving}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No employment history added</p>
            )}
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button type="button" variant="outline" onClick={handleClose}>
            Close
          </Button>
          {onDelete && (
            <Button
              type="button"
              variant="destructive"
              onClick={() => onDelete(teacher)}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Delete
            </Button>
          )}
          {onEdit && (
            <Button type="button" onClick={() => onEdit(teacher)}>
              <Pencil className="mr-2 h-4 w-4" />
              Edit
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
