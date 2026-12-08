"use client"

import { PRODUCT_MODULES } from "@/lib/modules/product-modules.js"
import type { ProductModuleKey } from "@/lib/modules/product-modules"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"

const CATEGORY_LABELS: Record<string, string> = {
  finance: "Finance",
  operations: "Operations",
  campus: "Campus",
}

function usageTotal(usage?: Record<string, number>) {
  if (!usage) return 0
  return Object.values(usage).reduce((sum, n) => sum + (Number(n) || 0), 0)
}

function usageSummary(usage?: Record<string, number>) {
  if (!usage) return ""
  return Object.entries(usage)
    .filter(([, n]) => Number(n) > 0)
    .map(([k, n]) => `${n} ${k}`)
    .join(", ")
}

interface TenantServicesPickerProps {
  enabled: string[]
  onChange: (next: string[]) => void
  usage?: Record<string, Record<string, number>>
}

export function TenantServicesPicker({ enabled, onChange, usage }: TenantServicesPickerProps) {
  const enabledSet = new Set(enabled)

  const toggle = (key: ProductModuleKey, checked: boolean) => {
    if (checked) {
      onChange([...enabledSet, key].filter((value, i, arr) => arr.indexOf(value) === i))
      return
    }
    onChange(enabled.filter((value) => value !== key))
  }

  const grouped = PRODUCT_MODULES.reduce<Record<string, typeof PRODUCT_MODULES>>((acc, mod) => {
    acc[mod.category] = acc[mod.category] || []
    acc[mod.category].push(mod)
    return acc
  }, {})

  return (
    <section id="services" className="space-y-4">
      <div>
        <h3 className="text-sm font-medium text-foreground border-b pb-2">Product services</h3>
        <p className="mt-2 text-xs text-muted-foreground">
          Optional modules this school is entitled to. Academic, students, attendance, exams, and identity stay on.
        </p>
      </div>

      {Object.entries(grouped).map(([category, modules]) => (
        <div key={category} className="space-y-3">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {CATEGORY_LABELS[category] || category}
          </p>
          <div className="space-y-3">
            {modules.map((mod) => {
              const checked = enabledSet.has(mod.key)
              const counts = usage?.[mod.key]
              const total = usageTotal(counts)
              return (
                <label key={mod.key} className="flex items-start gap-3 rounded-lg border p-3 cursor-pointer">
                  <Checkbox
                    checked={checked}
                    onCheckedChange={(value) => toggle(mod.key, value === true)}
                    className="mt-0.5"
                  />
                  <div className="min-w-0 space-y-1">
                    <Label className="cursor-pointer font-medium">{mod.label}</Label>
                    <p className="text-xs text-muted-foreground">{mod.description}</p>
                    {!checked && total > 0 && (
                      <p className="text-xs text-amber-700 dark:text-amber-400">
                        Existing data will be kept ({usageSummary(counts)}). Staff and parents lose access until you turn this back on.
                      </p>
                    )}
                  </div>
                </label>
              )
            })}
          </div>
        </div>
      ))}
    </section>
  )
}
