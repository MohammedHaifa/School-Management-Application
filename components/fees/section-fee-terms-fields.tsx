"use client"

import { useEffect } from "react"
import type { UseFormReturn } from "react-hook-form"
import { useFieldArray } from "react-hook-form"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import type { CreateSectionFeeRequest } from "@/lib/api/fees"

function toDateInput(value?: string) {
  if (!value) return ""
  return String(value).slice(0, 10)
}

export function SectionFeeTermsFields({
  form,
}: {
  form: UseFormReturn<CreateSectionFeeRequest>
}) {
  const { control, register, watch, getValues } = form
  const termCount = watch("termCount")
  const { fields, replace } = useFieldArray({
    control,
    name: "terms",
  })

  useEffect(() => {
    const count = Math.max(1, Math.min(12, Number(termCount) || 1))
    const current = getValues("terms") || []
    if (current.length === count) return
    if (current.length < count) {
      replace([
        ...current,
        ...Array.from({ length: count - current.length }, (_, index) => ({
          name: `Term ${current.length + index + 1}`,
          dueDate: "",
        })),
      ])
      return
    }
    replace(current.slice(0, count))
  }, [termCount, getValues, replace])

  return (
    <div className="space-y-3">
      <div>
        <Label>Payment terms and due dates</Label>
        <p className="text-xs text-muted-foreground">
          These dates apply to every student in the section. Change the number of terms above to add or remove rows.
        </p>
      </div>
      {fields.map((field, index) => (
        <div key={field.id} className="grid grid-cols-[1fr_160px] gap-2 rounded-lg border p-3">
          <div className="space-y-1">
            <Label className="text-xs">Term {index + 1}</Label>
            <Input placeholder={`Term ${index + 1}`} {...register(`terms.${index}.name`, { required: true })} />
            <input type="hidden" {...register(`terms.${index}.id`)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Due date</Label>
            <Input type="date" {...register(`terms.${index}.dueDate`, { required: true })} />
          </div>
        </div>
      ))}
    </div>
  )
}

export function defaultSectionTerms(count = 1, existing?: CreateSectionFeeRequest["terms"]) {
  const size = Math.max(1, count)
  const current = existing || []
  return Array.from({ length: size }, (_, index) => ({
    id: current[index]?.id,
    name: current[index]?.name || `Term ${index + 1}`,
    dueDate: toDateInput(current[index]?.dueDate),
  }))
}
