"use client"

import { FormEvent, useEffect, useState } from "react"
import { Download, Loader2, Save, ScrollText } from "lucide-react"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { PageHeader } from "@/components/shared/page-header"
import { PrintDocumentFrame } from "@/components/print/print-letterhead"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { usePermissionStore } from "@/stores/permission-store"
import { usePrintLetterhead, useSavePrintLetterhead } from "@/hooks/use-print-letterhead"
import { printDocumentsApi } from "@/lib/api/print-documents"
import { toast } from "sonner"
import {
  DEFAULT_LETTERHEAD,
  type PrintLetterheadConfig,
  type PrintSchoolIdentity,
} from "@/lib/print/letterhead"

const emptySchool: PrintSchoolIdentity = {
  schoolName: "",
  logo: null,
  caption: null,
  contactPhone: null,
  contactEmail: null,
  contactAddress: null,
}

export default function PrintLetterheadPage() {
  const canEdit = usePermissionStore((s) => s.hasPermission("settings:write"))
  const { data, isLoading, isError, error, refetch } = usePrintLetterhead()
  const save = useSavePrintLetterhead()
  const [form, setForm] = useState<PrintLetterheadConfig>(DEFAULT_LETTERHEAD)
  const [downloading, setDownloading] = useState(false)

  useEffect(() => {
    if (data?.letterhead) setForm(data.letterhead)
  }, [data])

  const school = data?.school ?? emptySchool

  const patch = <K extends keyof PrintLetterheadConfig>(key: K, value: PrintLetterheadConfig[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!canEdit) return
    save.mutate(form)
  }

  const handleDownloadSample = async () => {
    try {
      setDownloading(true)
      await printDocumentsApi.sample()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not download sample")
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="space-y-5">
      <Breadcrumbs
        items={[
          { label: "System Grouping", href: "/settings" },
          { label: "Print letterhead" },
        ]}
      />
      <PageHeader
        title="Print letterhead"
        description="Choose how the school name, logo, and address appear at the top of every printed document. Identity still comes from Institute settings."
      />

      {isLoading ? (
        <Card>
          <CardContent className="flex min-h-48 items-center justify-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Loading letterhead…
          </CardContent>
        </Card>
      ) : isError ? (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="py-8 text-center">
            <p className="font-medium text-destructive">Letterhead could not be loaded</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {error instanceof Error ? error.message : "Please try again."}
            </p>
            <Button className="mt-4" variant="outline" onClick={() => refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(320px,420px)]">
          <form onSubmit={handleSubmit}>
            <Card className="overflow-hidden py-0">
              <CardHeader className="border-b px-5 py-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-100 to-orange-100 text-amber-700 ring-1 ring-amber-200/70 dark:from-amber-950/70 dark:to-orange-950/60 dark:text-amber-300">
                    <ScrollText className="h-[18px] w-[18px]" />
                  </div>
                  <div>
                    <CardTitle className="text-base">Letterhead options</CardTitle>
                    <CardDescription className="mt-1 text-xs">
                      These options apply to receipts and later print documents. Save to keep them.
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-6 px-5 py-5">
                <section className="space-y-3">
                  <p className="text-sm font-medium">Show on letterhead</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(
                      [
                        ["showLogo", "Logo"],
                        ["showName", "School name"],
                        ["showCaption", "Tagline"],
                        ["showAddress", "Address"],
                        ["showPhone", "Phone"],
                        ["showEmail", "Email"],
                      ] as const
                    ).map(([key, label]) => (
                      <label key={key} className="flex items-center gap-2 text-sm">
                        <Checkbox
                          checked={form[key]}
                          onCheckedChange={(checked) => patch(key, checked === true)}
                          disabled={!canEdit}
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                </section>

                <section className="space-y-2">
                  <Label>Logo position</Label>
                  <div className="flex gap-2">
                    {(
                      [
                        ["left", "Left"],
                        ["center", "Centered"],
                      ] as const
                    ).map(([value, label]) => (
                      <Button
                        key={value}
                        type="button"
                        size="sm"
                        variant={form.logoPosition === value ? "default" : "outline"}
                        onClick={() => patch("logoPosition", value)}
                        disabled={!canEdit}
                      >
                        {label}
                      </Button>
                    ))}
                  </div>
                </section>

                <section className="space-y-2">
                  <Label htmlFor="extraLine">Extra line (affiliation, UDISE, school code)</Label>
                  <Input
                    id="extraLine"
                    value={form.extraLine}
                    onChange={(e) => patch("extraLine", e.target.value)}
                    placeholder="Affiliated to CBSE · Affiliation No. 123456"
                    disabled={!canEdit}
                    maxLength={160}
                  />
                </section>

                <section className="space-y-2">
                  <Label htmlFor="footerText">Footer</Label>
                  <Input
                    id="footerText"
                    value={form.footerText}
                    onChange={(e) => patch("footerText", e.target.value)}
                    disabled={!canEdit}
                    maxLength={240}
                  />
                </section>

                <section className="space-y-3">
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={form.showSignatures}
                      onCheckedChange={(checked) => patch("showSignatures", checked === true)}
                      disabled={!canEdit}
                    />
                    Signature lines
                  </label>
                  {form.showSignatures ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="leftSignatureLabel">Left label</Label>
                        <Input
                          id="leftSignatureLabel"
                          value={form.leftSignatureLabel}
                          onChange={(e) => patch("leftSignatureLabel", e.target.value)}
                          disabled={!canEdit}
                          maxLength={40}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="rightSignatureLabel">Right label</Label>
                        <Input
                          id="rightSignatureLabel"
                          value={form.rightSignatureLabel}
                          onChange={(e) => patch("rightSignatureLabel", e.target.value)}
                          disabled={!canEdit}
                          maxLength={40}
                        />
                      </div>
                    </div>
                  ) : null}
                </section>
              </CardContent>
              <div className="flex items-center justify-between gap-3 border-t bg-muted/20 px-5 py-3.5">
                <p className="text-xs text-muted-foreground">
                  {canEdit
                    ? "School name, logo, and address are edited in Institute settings."
                    : "You have view-only access to letterhead."}
                </p>
                {canEdit ? (
                  <Button type="submit" size="sm" disabled={save.isPending}>
                    {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    {save.isPending ? "Saving…" : "Save letterhead"}
                  </Button>
                ) : null}
              </div>
            </Card>
          </form>

          <div className="space-y-3 xl:sticky xl:top-6">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Preview</h3>
              <Button type="button" variant="outline" size="sm" disabled={downloading} onClick={handleDownloadSample}>
                <Download className="h-4 w-4" />
                {downloading ? "Preparing…" : "Download sample PDF"}
              </Button>
            </div>
            <div className="overflow-hidden rounded-lg border bg-zinc-100 p-3 dark:bg-zinc-900">
              <PrintDocumentFrame
                school={school}
                letterhead={form}
                title="Sample document"
                className="min-h-[420px] p-6 shadow-sm"
              >
                <p className="text-sm leading-6 text-zinc-700">
                  Fee receipts, report cards, and other printed documents will appear in this space,
                  under the letterhead you configured.
                </p>
              </PrintDocumentFrame>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
