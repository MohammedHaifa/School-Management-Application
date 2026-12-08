"use client"

import { Controller, type Control, type FieldValues, type Path } from "react-hook-form"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { usePublishedCurricula } from "@/hooks/use-courses"

export const NONE_CURRICULUM = "none"

export function PublishedCurriculumField<T extends FieldValues>({
  control,
  name,
  disabled,
}: {
  control: Control<T>
  name: Path<T>
  disabled?: boolean
}) {
  const { data: rows = [], isLoading } = usePublishedCurricula()

  return (
    <div className="space-y-2">
      <Label>Published curriculum</Label>
      <Controller
        name={name}
        control={control}
        render={({ field }) => (
          <Select
            value={field.value || NONE_CURRICULUM}
            onValueChange={field.onChange}
            disabled={disabled || isLoading}
          >
            <SelectTrigger>
              <SelectValue placeholder={isLoading ? "Loading…" : "None — local course only"} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE_CURRICULUM}>None — local course only</SelectItem>
              {rows.map((row) => (
                <SelectItem key={row.id} value={row.id}>
                  {row.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      />
      <p className="text-xs text-muted-foreground">
        Optional. Links this programme to a company board so Learn can use the right textbooks.
      </p>
    </div>
  )
}

export function curriculumIdForApi(value?: string | null) {
  if (!value || value === NONE_CURRICULUM) return null
  return value
}
