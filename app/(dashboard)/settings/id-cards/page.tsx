"use client"

import { FormEvent, useEffect, useState } from "react"
import Link from "next/link"
import { CreditCard, Download, Loader2, Save } from "lucide-react"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { PageHeader } from "@/components/shared/page-header"
import { IdCardFormatMark, IdCardPreview } from "@/components/print/id-card-preview"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { usePermissionStore } from "@/stores/permission-store"
import { useIdCardTemplate, useSaveIdCardTemplate } from "@/hooks/use-id-cards"
import { printDocumentsApi } from "@/lib/api/print-documents"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import {
  applyIdCardFormat,
  DEFAULT_ID_CARD,
  DEFAULT_LABELS,
  ID_CARD_FORMAT_OPTIONS,
  canStaffPrintIdCards,
  normalizeIdCardTemplate,
  SAMPLE_ID_CARD_PERSON,
  type IdCardFormat,
  type IdCardLabels,
  type IdCardTemplate,
} from "@/lib/print/id-card"
import type { PrintSchoolIdentity } from "@/lib/print/letterhead"

const emptySchool: PrintSchoolIdentity = {
  schoolName: "",
  logo: null,
  caption: null,
  contactPhone: null,
  contactEmail: null,
  contactAddress: null,
}

const FIELD_TOGGLES: Array<{
  key: keyof IdCardTemplate
  label: string
  labelKey?: keyof IdCardLabels
}> = [
  { key: "showPhoto", label: "Photo" },
  { key: "showAdmissionNumber", label: "Admission no.", labelKey: "admissionNumber" },
  { key: "showClassSection", label: "Class and section", labelKey: "classSection" },
  { key: "showRollNumber", label: "Roll number", labelKey: "rollNumber" },
  { key: "showBloodGroup", label: "Blood group", labelKey: "bloodGroup" },
  { key: "showDateOfBirth", label: "Date of birth", labelKey: "dateOfBirth" },
  { key: "showGuardian", label: "Guardian name", labelKey: "guardian" },
  { key: "showEmergencyPhone", label: "Emergency phone", labelKey: "emergencyPhone" },
  { key: "showQr", label: "ID code on the back" },
]

export default function IdCardsPage() {
  const canEdit = usePermissionStore((s) => s.hasPermission("settings:write"))
  const permissions = usePermissionStore((s) => s.permissions)
  const canPrint = canStaffPrintIdCards(permissions)
  const { data, isLoading, isError, error, refetch } = useIdCardTemplate()
  const save = useSaveIdCardTemplate()
  const [form, setForm] = useState<IdCardTemplate>(DEFAULT_ID_CARD)
  const [downloading, setDownloading] = useState(false)

  useEffect(() => {
    if (data?.template) setForm(normalizeIdCardTemplate(data.template))
  }, [data])

  const school = data?.school ?? emptySchool
  const formatName = ID_CARD_FORMAT_OPTIONS.find((option) => option.id === form.format)?.name || "Side photo"

  const patch = <K extends keyof IdCardTemplate>(key: K, value: IdCardTemplate[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const patchLabel = (key: keyof IdCardLabels, value: string) => {
    setForm((current) => ({
      ...current,
      labels: { ...current.labels, [key]: value },
    }))
  }

  const chooseFormat = (format: IdCardFormat) => {
    setForm((current) => applyIdCardFormat(current, format))
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!canEdit) return
    save.mutate(form)
  }

  const handleSample = async () => {
    try {
      setDownloading(true)
      await printDocumentsApi.idCardSample()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not download sample")
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="space-y-5">
      <Breadcrumbs
        items={[
          { label: "System Grouping", href: "/settings" },
          { label: "ID cards" },
        ]}
      />
      <PageHeader
        title="ID cards"
        description="Pick a card format, then set its color, labels, and the lines that print. Save it, then open Print cards and check the students to include."
      />

      {isLoading ? (
        <Card>
          <CardContent className="flex min-h-48 items-center justify-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Loading ID card…
          </CardContent>
        </Card>
      ) : isError ? (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="py-8 text-center">
            <p className="font-medium text-destructive">ID card could not be loaded</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {error instanceof Error ? error.message : "Please try again."}
            </p>
            <Button className="mt-4" variant="outline" onClick={() => refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]">
          <form onSubmit={handleSubmit}>
            <Card className="overflow-hidden py-0">
              <CardHeader className="border-b px-5 py-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-100 to-orange-100 text-amber-700 ring-1 ring-amber-200/70">
                    <CreditCard className="h-[18px] w-[18px]" />
                  </div>
                  <div>
                    <CardTitle className="text-base">Card options</CardTitle>
                    <CardDescription className="mt-1 text-xs">
                      {formatName} keeps its own color, labels, and text. Printing uses the saved card.
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-6 px-5 py-5">
                <section className="space-y-2">
                  <Label>Format</Label>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {ID_CARD_FORMAT_OPTIONS.map((option) => {
                      const selected = form.format === option.id
                      const accent = selected
                        ? form.accent
                        : form.saved[option.id]?.accent || normalizeIdCardTemplate({ format: option.id }).accent
                      return (
                        <button
                          key={option.id}
                          type="button"
                          aria-pressed={selected}
                          disabled={!canEdit}
                          onClick={() => chooseFormat(option.id)}
                          className={cn(
                            "rounded-xl border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-60",
                            selected
                              ? "border-primary bg-primary/5 ring-2 ring-primary/30"
                              : "hover:bg-muted/40",
                          )}
                        >
                          <IdCardFormatMark format={option.id} accent={accent} />
                          <p className="mt-2 text-sm font-medium">{option.name}</p>
                          <p className="text-xs text-muted-foreground">{option.description}</p>
                        </button>
                      )
                    })}
                  </div>
                </section>

                <section className="space-y-2">
                  <Label>Photo side</Label>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        ["photo-left", "Photo left"],
                        ["photo-right", "Photo right"],
                      ] as const
                    ).map(([value, label]) => (
                      <Button
                        key={value}
                        type="button"
                        size="sm"
                        variant={form.layout === value ? "default" : "outline"}
                        onClick={() => patch("layout", value)}
                        disabled={!canEdit}
                      >
                        {label}
                      </Button>
                    ))}
                  </div>
                </section>

                <section className="space-y-2">
                  <Label>Sides</Label>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        ["front", "Front only"],
                        ["front-back", "Front + back"],
                      ] as const
                    ).map(([value, label]) => (
                      <Button
                        key={value}
                        type="button"
                        size="sm"
                        variant={form.sides === value ? "default" : "outline"}
                        onClick={() => patch("sides", value)}
                        disabled={!canEdit}
                      >
                        {label}
                      </Button>
                    ))}
                  </div>
                </section>

                <section className="space-y-2">
                  <Label htmlFor="accent">Accent color</Label>
                  <Input
                    id="accent"
                    type="color"
                    value={form.accent}
                    onChange={(e) => patch("accent", e.target.value)}
                    disabled={!canEdit}
                    className="h-10 w-20 p-1"
                  />
                </section>

                <section className="space-y-3">
                  <div>
                    <p className="text-sm font-medium">Fields and labels</p>
                    <p className="text-xs text-muted-foreground">
                      Turn a line on, then rename what prints beside it.
                    </p>
                  </div>
                  <div className="space-y-2.5">
                    {FIELD_TOGGLES.map((field) => {
                      const checked = Boolean(form[field.key])
                      return (
                        <div key={field.key} className="flex items-center gap-2">
                          <label className="flex min-w-0 flex-1 items-center gap-2 text-sm">
                            <Checkbox
                              checked={checked}
                              onCheckedChange={(value) => patch(field.key, value === true)}
                              disabled={!canEdit}
                            />
                            <span className="truncate">{field.label}</span>
                          </label>
                          {field.labelKey && checked ? (
                            <Input
                              value={form.labels[field.labelKey]}
                              onChange={(event) => patchLabel(field.labelKey!, event.target.value)}
                              disabled={!canEdit}
                              maxLength={18}
                              aria-label={`${field.label} label`}
                              placeholder={DEFAULT_LABELS[field.labelKey]}
                              className="h-8 w-32 text-xs"
                            />
                          ) : null}
                        </div>
                      )
                    })}
                  </div>
                </section>

                <section className="space-y-2">
                  <Label htmlFor="headerText">Header line</Label>
                  <Input
                    id="headerText"
                    value={form.headerText}
                    onChange={(e) => patch("headerText", e.target.value)}
                    disabled={!canEdit}
                    maxLength={60}
                  />
                </section>
                <section className="space-y-2">
                  <Label htmlFor="extraLine">Extra line (affiliation, school code)</Label>
                  <Input
                    id="extraLine"
                    value={form.extraLine}
                    onChange={(e) => patch("extraLine", e.target.value)}
                    disabled={!canEdit}
                    maxLength={80}
                  />
                </section>
                <section className="space-y-2">
                  <Label htmlFor="validThrough">Valid through</Label>
                  <Input
                    id="validThrough"
                    value={form.validThrough}
                    onChange={(e) => patch("validThrough", e.target.value)}
                    placeholder="31 Mar 2026"
                    disabled={!canEdit}
                    maxLength={40}
                  />
                </section>
                <section className="space-y-2">
                  <Label htmlFor="footerText">Back / footer text</Label>
                  <Input
                    id="footerText"
                    value={form.footerText}
                    onChange={(e) => patch("footerText", e.target.value)}
                    disabled={!canEdit}
                    maxLength={160}
                  />
                </section>
              </CardContent>
              <div className="flex items-center justify-between gap-3 border-t bg-muted/20 px-5 py-3.5">
                <p className="text-xs text-muted-foreground">
                  {canEdit
                    ? "School name, logo, and address are edited in Institute settings."
                    : "You have view-only access to ID cards."}
                </p>
                {canEdit ? (
                  <Button type="submit" size="sm" disabled={save.isPending}>
                    {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    {save.isPending ? "Saving…" : "Save template"}
                  </Button>
                ) : null}
              </div>
            </Card>
          </form>

          <div className="space-y-3 xl:sticky xl:top-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold">Preview</h3>
                <p className="text-[11px] text-muted-foreground">The sample uses the saved card, with a sample student.</p>
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" disabled={downloading} onClick={handleSample}>
                  <Download className="h-4 w-4" />
                  {downloading ? "Preparing…" : "Sample PDF"}
                </Button>
                {canPrint ? (
                  <Button type="button" size="sm" asChild>
                    <Link href="/settings/id-cards/print">Print cards</Link>
                  </Button>
                ) : null}
              </div>
            </div>
            <div className="overflow-hidden rounded-lg border bg-zinc-100 p-3 dark:bg-zinc-900">
              <IdCardPreview school={school} template={form} person={SAMPLE_ID_CARD_PERSON} />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
