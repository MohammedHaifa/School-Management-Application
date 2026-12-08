"use client"
import { useEffect, useMemo } from "react"
import { useForm, Controller } from "react-hook-form"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useUpdateTimetablePeriod } from "@/hooks/use-timetable-periods"
import { Loader2, Clock } from "lucide-react"
import type { TimetablePeriod, PeriodType } from "@/lib/api/timetable-periods"
import { PERIOD_TYPE_LABELS, minutesToHourMinute } from "@/lib/api/timetable-periods"

interface EditTimetablePeriodDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  period: TimetablePeriod | null
}

interface FormData {
  name: string
  type: PeriodType
  startHour: string
  startMinute: string
  endHour: string
  endMinute: string
  sortOrder: string
}

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"))
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"))

function formValuesFromPeriod(period: TimetablePeriod): FormData {
  const start = minutesToHourMinute(period.startTime)
  const end = minutesToHourMinute(period.endTime)
  return {
    name: period.name ?? "",
    type: period.type || "class",
    startHour: start.hour,
    startMinute: start.minute,
    endHour: end.hour,
    endMinute: end.minute,
    sortOrder: String(period.sortOrder ?? 0),
  }
}

export function EditTimetablePeriodDialog({ open, onOpenChange, period }: EditTimetablePeriodDialogProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    control,
    watch,
  } = useForm<FormData>({
    defaultValues: {
      name: "",
      type: "class",
      startHour: "08",
      startMinute: "00",
      endHour: "09",
      endMinute: "00",
      sortOrder: "0",
    },
  })
  const updatePeriod = useUpdateTimetablePeriod()

  const watchedStartHour = watch("startHour")
  const watchedStartMinute = watch("startMinute")
  const watchedEndHour = watch("endHour")
  const watchedEndMinute = watch("endMinute")

  const startTime = parseInt(watchedStartHour, 10) * 60 + parseInt(watchedStartMinute, 10)
  const endTime = parseInt(watchedEndHour, 10) * 60 + parseInt(watchedEndMinute, 10)
  const timeError = useMemo(() => {
    if (endTime <= startTime) return "End time must be after start time."
    return ""
  }, [startTime, endTime])

  useEffect(() => {
    if (!open || !period) return
    reset(formValuesFromPeriod(period))
  }, [open, period, reset])

  const onSubmit = async (data: FormData) => {
    if (!period) return
    const startTime = parseInt(data.startHour, 10) * 60 + parseInt(data.startMinute, 10)
    const endTime = parseInt(data.endHour, 10) * 60 + parseInt(data.endMinute, 10)

    if (endTime <= startTime) {
      return
    }

    try {
      await updatePeriod.mutateAsync({
        id: period.id,
        data: {
          name: data.name.trim(),
          type: data.type,
          startTime,
          endTime,
          sortOrder: parseInt(data.sortOrder, 10) || 0,
        },
      })
      onOpenChange(false)
    } catch {
      // Toast comes from the mutation
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-primary/20 to-primary/10">
              <Clock className="h-5 w-5 text-primary" />
            </div>
            <div>
              <DialogTitle>Edit Timetable Period</DialogTitle>
              <DialogDescription>
                {period ? `Update period: ${period.name}` : "Update this timetable period"}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form key={period?.id ?? "period-edit"} onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
          <div className="space-y-2">
            <Label>Structure</Label>
            <p className="rounded-lg border bg-muted/40 px-3 py-2 text-sm font-medium">
              {period?.structure?.name || "—"}
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="period-name">
              Period Name <span className="text-destructive">*</span>
            </Label>
            <Input
              id="period-name"
              placeholder="e.g., Period 1, Morning Assembly"
              maxLength={80} {...register("name", { required: "Period name is required", maxLength: { value: 80, message: "Name must be 80 characters or fewer" } })}
            />
            {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="period-type">
              Period Type <span className="text-destructive">*</span>
            </Label>
            <Controller
              name="type"
              control={control}
              rules={{ required: "Period type is required" }}
              render={({ field }) => (
                <Select onValueChange={field.onChange} value={field.value || undefined}>
                  <SelectTrigger id="period-type">
                    <SelectValue placeholder="Select period type" />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.entries(PERIOD_TYPE_LABELS) as [PeriodType, string][]).map(([value, label]) => (
                      <SelectItem key={value} value={value}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.type && <p className="text-sm text-destructive">{errors.type.message}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Start Time *</Label>
              <div className="grid grid-cols-2 gap-2">
                <Controller
                  name="startHour"
                  control={control}
                  rules={{ required: true }}
                  render={({ field }) => (
                    <Select onValueChange={field.onChange} value={field.value || undefined}>
                      <SelectTrigger>
                        <SelectValue placeholder="HH" />
                      </SelectTrigger>
                      <SelectContent className="max-h-48">
                        {HOURS.map((h) => (
                          <SelectItem key={h} value={h}>{h}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <Controller
                  name="startMinute"
                  control={control}
                  rules={{ required: true }}
                  render={({ field }) => (
                    <Select onValueChange={field.onChange} value={field.value || undefined}>
                      <SelectTrigger>
                        <SelectValue placeholder="MM" />
                      </SelectTrigger>
                      <SelectContent className="max-h-48">
                        {MINUTES.map((m) => (
                          <SelectItem key={m} value={m}>{m}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>End Time *</Label>
              <div className="grid grid-cols-2 gap-2">
                <Controller
                  name="endHour"
                  control={control}
                  rules={{ required: true }}
                  render={({ field }) => (
                    <Select onValueChange={field.onChange} value={field.value || undefined}>
                      <SelectTrigger>
                        <SelectValue placeholder="HH" />
                      </SelectTrigger>
                      <SelectContent className="max-h-48">
                        {HOURS.map((h) => (
                          <SelectItem key={h} value={h}>{h}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <Controller
                  name="endMinute"
                  control={control}
                  rules={{ required: true }}
                  render={({ field }) => (
                    <Select onValueChange={field.onChange} value={field.value || undefined}>
                      <SelectTrigger>
                        <SelectValue placeholder="MM" />
                      </SelectTrigger>
                      <SelectContent className="max-h-48">
                        {MINUTES.map((m) => (
                          <SelectItem key={m} value={m}>{m}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
            </div>
          </div>

          {timeError && <p className="text-sm text-destructive">{timeError}</p>}

          <div className="space-y-2">
            <Label htmlFor="period-sort-order">Sort Order</Label>
            <Input
              id="period-sort-order"
              type="number"
              min={0}
              placeholder="e.g., 1, 2, 3"
              {...register("sortOrder")}
            />
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updatePeriod.isPending || !period || !!timeError}>
              {updatePeriod.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Update Period
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
