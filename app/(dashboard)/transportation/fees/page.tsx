"use client"

import { useEffect, useMemo, useState } from "react"
import { motion } from "framer-motion"
import { IndianRupee, Loader2, Save } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { EmptyState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { usePermission } from "@/hooks/use-permission"
import { useSaveTransportFeeChart, useTransportFeeChart } from "@/hooks/use-transportation"

function parseAmount(raw: string) {
  const cleaned = String(raw || "").replace(/[₹,\s]/g, "")
  if (cleaned === "") return ""
  const n = Number(cleaned)
  return Number.isFinite(n) ? String(n) : raw
}

function cellKey(areaId: string, categoryId: string) {
  return `${areaId}:${categoryId}`
}

export default function TransportFeesPage() {
  const canWrite = usePermission("transport:write")
  const { data, isLoading } = useTransportFeeChart()
  const saveChart = useSaveTransportFeeChart()
  const [distanceLabels, setDistanceLabels] = useState<Record<string, string>>({})
  const [amounts, setAmounts] = useState<Record<string, string>>({})
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    if (!data) return
    const nextLabels: Record<string, string> = {}
    for (const area of data.areas) nextLabels[area.id] = area.distanceLabel || ""
    const nextAmounts: Record<string, string> = {}
    for (const rate of data.rates) {
      nextAmounts[cellKey(rate.areaId, rate.categoryId)] = String(rate.annualAmount)
    }
    setDistanceLabels(nextLabels)
    setAmounts(nextAmounts)
    setHydrated(true)
  }, [data])

  const hasGrid = Boolean(data?.areas.length && data?.categories.length)

  const dirty = useMemo(() => {
    if (!data || !hydrated) return false
    for (const area of data.areas) {
      if ((distanceLabels[area.id] || "") !== (area.distanceLabel || "")) return true
    }
    const original = new Map(data.rates.map((rate) => [cellKey(rate.areaId, rate.categoryId), String(rate.annualAmount)]))
    const keys = new Set([...original.keys(), ...Object.keys(amounts)])
    for (const key of keys) {
      if ((amounts[key] || "") !== (original.get(key) || "")) return true
    }
    return false
  }, [amounts, data, distanceLabels, hydrated])

  const onSave = async () => {
    if (!data) return
    await saveChart.mutateAsync({
      areas: data.areas.map((area) => ({
        id: area.id,
        distanceLabel: distanceLabels[area.id] || "",
      })),
      rates: data.areas.flatMap((area) =>
        data.categories
          .map((category) => {
            const raw = amounts[cellKey(area.id, category.id)]
            if (raw === "" || raw === undefined) return null
            const annualAmount = Number(String(raw).replace(/[₹,\s]/g, ""))
            if (!Number.isFinite(annualAmount)) return null
            return { areaId: area.id, categoryId: category.id, annualAmount }
          })
          .filter((row): row is { areaId: string; categoryId: string; annualAmount: number } => Boolean(row)),
      ),
    })
  }

  return (
    <div className="space-y-6">
      <Breadcrumbs items={[{ label: "Transportation", href: "/transportation" }, { label: "Transport fees" }]} />
      <PageHeader
        title="Transport fee chart"
        description="Annual charges by pickup area and vehicle category. Assignment save copies this amount onto the student’s Transportation head. You can still override it on that student’s fee."
      >
        {canWrite ? (
          <Button onClick={onSave} disabled={!hasGrid || saveChart.isPending || !dirty}>
            {saveChart.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Save chart
          </Button>
        ) : null}
      </PageHeader>

      {isLoading || !hydrated ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : !data?.areas.length ? (
        <EmptyState
          icon={IndianRupee}
          title="Add pickup areas first"
          description="Create areas and attach pickup points, then set annual charges here."
        />
      ) : !data.categories.length ? (
        <EmptyState
          icon={IndianRupee}
          title="Add vehicle categories first"
          description="Create at least one active vehicle category to price against each area."
        />
      ) : (
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <div className="mb-3">
            <Badge variant="secondary">Annual · current chart</Badge>
          </div>
          <Card>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 text-left text-muted-foreground">
                    <th className="px-4 py-3 font-medium">Pickup area</th>
                    {data.categories.map((category) => (
                      <th key={category.id} className="px-4 py-3 font-medium">
                        {category.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.areas.map((area) => (
                    <tr key={area.id} className="border-b last:border-0">
                      <td className="px-4 py-3 align-top">
                        <p className="font-medium">{area.name}</p>
                        <Input
                          value={distanceLabels[area.id] || ""}
                          onChange={(event) =>
                            setDistanceLabels((prev) => ({ ...prev, [area.id]: event.target.value }))
                          }
                          placeholder="e.g. 5–15 km"
                          disabled={!canWrite}
                          className="mt-1 h-8 max-w-[140px] text-xs"
                        />
                      </td>
                      {data.categories.map((category) => {
                        const key = cellKey(area.id, category.id)
                        return (
                          <td key={category.id} className="px-4 py-3">
                            <div className="relative max-w-[140px]">
                              <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                                ₹
                              </span>
                              <Input
                                value={amounts[key] ?? ""}
                                onChange={(event) =>
                                  setAmounts((prev) => ({ ...prev, [key]: parseAmount(event.target.value) }))
                                }
                                placeholder="—"
                                disabled={!canWrite}
                                className="h-9 pl-6 tabular-nums"
                                inputMode="decimal"
                              />
                            </div>
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
          <p className="mt-3 text-xs text-muted-foreground">
            Leave a cell empty if that vehicle type is not offered from that area. Saving the chart does not rewrite
            students who already have a fee — only new assignments and later assignment changes use the new number.
          </p>
        </motion.div>
      )}
    </div>
  )
}
