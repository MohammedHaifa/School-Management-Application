"use client"

import { useState } from "react"
import { CertificatePrintPanel } from "@/components/certificates/certificate-print-panel"
import { CertificateTypeEditor } from "@/components/certificates/certificate-type-editor"
import { CertificateTypeList } from "@/components/certificates/certificate-type-list"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { PageHeader } from "@/components/shared/page-header"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  useCertificateTypes,
  useCreateCertificateType,
  useDeleteCertificateType,
  useUpdateCertificateType,
} from "@/hooks/use-certificates"
import { usePrintLetterhead } from "@/hooks/use-print-letterhead"
import { DEFAULT_LETTERHEAD, type PrintSchoolIdentity } from "@/lib/print/letterhead"
import type { CertificateType, CertificateTypeInput } from "@/lib/print/certificate"
import { usePermissionStore } from "@/stores/permission-store"

const emptySchool: PrintSchoolIdentity = {
  schoolName: "",
  logo: null,
  caption: null,
  contactPhone: null,
  contactEmail: null,
  contactAddress: null,
}

export default function CertificatesPage() {
  const canEdit = usePermissionStore((s) => s.hasPermission("settings:write"))
  const canPrint = usePermissionStore((s) => s.hasPermission("students:read"))
  const typesQuery = useCertificateTypes()
  const letterheadQuery = usePrintLetterhead()
  const createType = useCreateCertificateType()
  const updateType = useUpdateCertificateType()
  const deleteType = useDeleteCertificateType()

  const [tab, setTab] = useState<"types" | "print">("types")
  const [query, setQuery] = useState("")
  const [editing, setEditing] = useState<CertificateType | "new" | null>(null)
  const [printTypeId, setPrintTypeId] = useState<string | null>(null)

  const types = typesQuery.data ?? []
  const school = letterheadQuery.data?.school ?? emptySchool
  const letterhead = letterheadQuery.data?.letterhead ?? DEFAULT_LETTERHEAD

  const handleSave = async (data: CertificateTypeInput) => {
    if (editing && editing !== "new") {
      await updateType.mutateAsync({ id: editing.id, data })
    } else {
      await createType.mutateAsync(data)
    }
    setEditing(null)
    setTab("types")
  }

  const handleDelete = async () => {
    if (!editing || editing === "new") return
    await deleteType.mutateAsync(editing.id)
    setEditing(null)
    setTab("types")
  }

  const openPrint = (type?: CertificateType) => {
    setEditing(null)
    setPrintTypeId(type?.id ?? null)
    setTab("print")
  }

  return (
    <div className="space-y-5">
      <Breadcrumbs
        items={[
          { label: "System Grouping", href: "/settings" },
          { label: "Certificates" },
        ]}
      />
      <PageHeader
        title="Certificates"
        description="Create reusable certificate types. Each type has a title, body, and signature labels. Use tokens like {{studentName}} — they fill from the student record at print time. The school letterhead is attached automatically."
      />

      {editing ? (
        <CertificateTypeEditor
          initial={editing === "new" ? null : editing}
          school={school}
          letterhead={letterhead}
          saving={createType.isPending || updateType.isPending}
          deleting={deleteType.isPending}
          canEdit={canEdit}
          onCancel={() => setEditing(null)}
          onSave={handleSave}
          onDelete={editing === "new" ? undefined : handleDelete}
        />
      ) : (
        <>
          <Tabs value={tab} onValueChange={(value) => setTab(value as "types" | "print")}>
            <TabsList>
              <TabsTrigger value="types">Certificate types</TabsTrigger>
              <TabsTrigger value="print" disabled={!canPrint}>
                Print certificate
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {tab === "types" ? (
            <CertificateTypeList
              types={types}
              isLoading={typesQuery.isLoading}
              isError={typesQuery.isError}
              errorMessage={typesQuery.error instanceof Error ? typesQuery.error.message : undefined}
              query={query}
              onQueryChange={setQuery}
              canEdit={canEdit}
              canPrint={canPrint}
              onRetry={() => typesQuery.refetch()}
              onNew={() => setEditing("new")}
              onEdit={setEditing}
              onPrint={openPrint}
            />
          ) : (
            <CertificatePrintPanel
              types={types}
              initialTypeId={printTypeId}
              school={school}
              letterhead={letterhead}
            />
          )}
        </>
      )}
    </div>
  )
}
