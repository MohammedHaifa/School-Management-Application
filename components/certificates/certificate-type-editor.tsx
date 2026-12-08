"use client"

import { useRef, useState } from "react"
import { Award, Loader2, Plus, Save, Trash2 } from "lucide-react"
import { CertificatePreview } from "@/components/print/certificate-preview"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  CERTIFICATE_TOKENS,
  SAMPLE_CERTIFICATE_TOKENS,
  STARTER_CERTIFICATE_TEMPLATES,
  formatCertificateDate,
  type CertificateType,
  type CertificateTypeInput,
} from "@/lib/print/certificate"
import type { PrintLetterheadConfig, PrintSchoolIdentity } from "@/lib/print/letterhead"

interface CertificateTypeEditorProps {
  initial: CertificateType | null
  school: PrintSchoolIdentity
  letterhead: PrintLetterheadConfig
  saving: boolean
  deleting: boolean
  canEdit: boolean
  onCancel: () => void
  onSave: (data: CertificateTypeInput) => void
  onDelete?: () => void
}

function emptyDraft(): CertificateTypeInput {
  return {
    name: "",
    title: "",
    content: "",
    signatures: ["Principal"],
    isActive: true,
  }
}

export function CertificateTypeEditor({
  initial,
  school,
  letterhead,
  saving,
  deleting,
  canEdit,
  onCancel,
  onSave,
  onDelete,
}: CertificateTypeEditorProps) {
  const [draft, setDraft] = useState<CertificateTypeInput>(() =>
    initial
      ? {
          name: initial.name,
          title: initial.title,
          content: initial.content,
          signatures: initial.signatures.length ? [...initial.signatures] : [""],
          isActive: initial.isActive,
        }
      : emptyDraft(),
  )
  const [confirmDelete, setConfirmDelete] = useState(false)
  const contentRef = useRef<HTMLTextAreaElement>(null)

  const patch = <K extends keyof CertificateTypeInput>(key: K, value: CertificateTypeInput[K]) => {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  const insertToken = (key: string) => {
    const token = `{{${key}}}`
    const el = contentRef.current
    if (!el) {
      patch("content", `${draft.content}${token}`)
      return
    }
    const start = el.selectionStart ?? draft.content.length
    const end = el.selectionEnd ?? draft.content.length
    const next = draft.content.slice(0, start) + token + draft.content.slice(end)
    patch("content", next)
    requestAnimationFrame(() => {
      el.focus()
      const cursor = start + token.length
      el.setSelectionRange(cursor, cursor)
    })
  }

  const applyStarter = (id: string) => {
    const starter = STARTER_CERTIFICATE_TEMPLATES.find((item) => item.id === id)
    if (!starter) return
    setDraft({
      name: starter.name,
      title: starter.title,
      content: starter.content,
      signatures: [...starter.signatures],
      isActive: true,
    })
  }

  const handleSave = () => {
    onSave({
      name: draft.name.trim(),
      title: draft.title.trim(),
      content: draft.content,
      signatures: draft.signatures.map((item) => item.trim()).filter(Boolean),
      isActive: draft.isActive !== false,
    })
  }

  const sampleTokens = {
    ...SAMPLE_CERTIFICATE_TOKENS,
    schoolName: school.schoolName || SAMPLE_CERTIFICATE_TOKENS.schoolName,
    issueDate: formatCertificateDate(new Date()),
  }

  return (
    <>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(320px,420px)]">
        <Card className="overflow-hidden py-0">
          <CardHeader className="border-b px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-100 to-violet-100 text-indigo-700 ring-1 ring-indigo-200/70">
                <Award className="h-[18px] w-[18px]" />
              </div>
              <div>
                <CardTitle className="text-base">{initial ? "Edit certificate type" : "New certificate type"}</CardTitle>
                <CardDescription className="mt-1 text-xs">
                  Title, body, and signatures belong to this type. Header comes from Print letterhead.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-5 px-5 py-5">
            {!initial ? (
              <section className="space-y-2">
                <Label>Start from</Label>
                <div className="flex flex-wrap gap-2">
                  {STARTER_CERTIFICATE_TEMPLATES.map((item) => (
                    <Button key={item.id} type="button" size="sm" variant="outline" onClick={() => applyStarter(item.id)}>
                      {item.name.replace(" certificate", "")}
                    </Button>
                  ))}
                </div>
              </section>
            ) : null}

            <section className="space-y-2">
              <Label htmlFor="cert-name">Type name</Label>
              <Input
                id="cert-name"
                value={draft.name}
                onChange={(event) => patch("name", event.target.value)}
                placeholder="e.g. Bonafide certificate"
                disabled={!canEdit}
                maxLength={80}
              />
              <p className="text-xs text-muted-foreground">
                Shown in the list and the print picker. Not printed unless you also put it in the title.
              </p>
            </section>

            <section className="space-y-2">
              <Label htmlFor="cert-title">Printed title</Label>
              <Input
                id="cert-title"
                value={draft.title}
                onChange={(event) => patch("title", event.target.value)}
                placeholder="BONAFIDE CERTIFICATE"
                disabled={!canEdit}
                maxLength={120}
              />
            </section>

            <section className="space-y-2">
              <Label htmlFor="cert-content">Content</Label>
              <p className="text-xs text-muted-foreground">
                Write the letter. Click a token to insert it at the cursor. Tokens fill when someone prints for a student.
              </p>
              <div className="flex flex-wrap gap-1.5">
                {CERTIFICATE_TOKENS.map((token) => (
                  <button
                    key={token.key}
                    type="button"
                    title={token.label}
                    disabled={!canEdit}
                    onClick={() => insertToken(token.key)}
                    className="rounded-full border border-dashed border-indigo-200 bg-indigo-50 px-2.5 py-1 font-mono text-[11px] text-indigo-800 hover:bg-indigo-100 disabled:opacity-50"
                  >
                    {`{{${token.key}}}`}
                  </button>
                ))}
              </div>
              <Textarea
                id="cert-content"
                ref={contentRef}
                value={draft.content}
                onChange={(event) => patch("content", event.target.value)}
                placeholder="This is to certify that…"
                disabled={!canEdit}
                maxLength={8000}
                className="min-h-44"
              />
            </section>

            <section className="space-y-2">
              <Label>Signatures</Label>
              <p className="text-xs text-muted-foreground">
                Free-text labels. Add as many as you need — parent, class teacher, principal, office, etc.
              </p>
              <div className="space-y-2">
                {draft.signatures.map((value, index) => (
                  <div key={index} className="flex gap-2">
                    <Input
                      value={value}
                      onChange={(event) => {
                        const next = [...draft.signatures]
                        next[index] = event.target.value
                        patch("signatures", next)
                      }}
                      placeholder="e.g. Principal, Parent, Class teacher"
                      disabled={!canEdit}
                      maxLength={40}
                    />
                    {canEdit ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={draft.signatures.length === 1}
                        onClick={() => patch("signatures", draft.signatures.filter((_, i) => i !== index))}
                      >
                        Remove
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
              {canEdit && draft.signatures.length < 6 ? (
                <Button type="button" variant="outline" size="sm" onClick={() => patch("signatures", [...draft.signatures, ""])}>
                  <Plus className="h-3.5 w-3.5" />
                  Add signature
                </Button>
              ) : null}
            </section>

            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={draft.isActive !== false}
                onCheckedChange={(checked) => patch("isActive", checked === true)}
                disabled={!canEdit}
              />
              Active — available when printing
            </label>

            <div className="rounded-lg bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-900">
              Letterhead (logo, school name, address, footer) is taken from{" "}
              <strong>Settings → Print letterhead</strong>. It is not edited here. Certificate signatures replace the
              letterhead’s own signature lines.
            </div>
          </CardContent>
          <div className="flex items-center justify-between gap-3 border-t bg-muted/20 px-5 py-3.5">
            <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
              Back to types
            </Button>
            {canEdit ? (
              <div className="flex gap-2">
                {initial && onDelete ? (
                  <Button type="button" variant="outline" size="sm" onClick={() => setConfirmDelete(true)}>
                    <Trash2 className="h-4 w-4" />
                    Delete
                  </Button>
                ) : null}
                <Button type="button" size="sm" disabled={saving} onClick={handleSave}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  {saving ? "Saving…" : "Save type"}
                </Button>
              </div>
            ) : null}
          </div>
        </Card>

        <div className="space-y-3 xl:sticky xl:top-6">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Preview</h3>
            <span className="text-xs text-muted-foreground">Sample student · {sampleTokens.studentName}</span>
          </div>
          <div className="overflow-hidden rounded-lg border bg-zinc-100 p-3 dark:bg-zinc-900">
            <CertificatePreview
              school={school}
              letterhead={letterhead}
              title={draft.title}
              content={draft.content}
              signatures={draft.signatures}
              tokens={sampleTokens}
            />
          </div>
        </div>
      </div>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this certificate type?</AlertDialogTitle>
            <AlertDialogDescription>
              “{draft.name || initial?.name}” will be removed. Existing printed copies are not affected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              disabled={deleting}
              onClick={onDelete}
            >
              {deleting ? "Deleting…" : "Delete type"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
