"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { ArrowLeft, Loader2, Plus } from "lucide-react"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { PageHeader } from "@/components/shared/page-header"
import { ConfirmTextButton } from "@/components/corporates/confirm-action"
import { CorporateInvitePanel } from "@/components/corporates/corporate-invite-panel"
import { CorporateStatusBadge, SetupBadge } from "@/components/corporates/corporate-status"
import { InviteAdminDialog, ResendInviteDialog } from "@/components/corporates/invite-admin-dialog"
import { LinkCampusDialog } from "@/components/corporates/link-campus-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  useCorporate,
  useDeleteCorporate,
  useRemoveCorporateAdmin,
  useUnlinkCampus,
  useUpdateCorporate,
} from "@/hooks/use-corporates"
import { usePermission } from "@/hooks/use-permission"
import type { CorporateInvite, CorporateStatus } from "@/lib/api/types"
import { toast } from "@/components/ui/sonner"
import { isValidEntityName } from "@/lib/form-validation"

export default function CorporateDetailPage() {
  const params = useParams()
  const router = useRouter()
  const id = String(params.id || "")
  const canWrite = usePermission("tenants:write")
  const { data: corporate, isLoading, isError, error } = useCorporate(id)
  const updateCorporate = useUpdateCorporate(id)
  const deleteCorporate = useDeleteCorporate()
  const unlinkCampus = useUnlinkCampus(id)
  const removeAdmin = useRemoveCorporateAdmin(id)

  const [name, setName] = useState("")
  const [status, setStatus] = useState<CorporateStatus>("active")
  const [invite, setInvite] = useState<CorporateInvite | null>(null)
  const [linkOpen, setLinkOpen] = useState(false)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [resendAdmin, setResendAdmin] = useState<{ id: string; fullName: string } | null>(null)

  useEffect(() => {
    if (!corporate) return
    setName(corporate.name)
    setStatus(corporate.status)
  }, [corporate])

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (isError || !corporate) {
    return (
      <div className="space-y-4">
        <Breadcrumbs items={[{ label: "Corporates", href: "/corporates" }, { label: "Corporate" }]} />
        <Card>
          <CardHeader>
            <CardTitle>Corporate not found</CardTitle>
            <CardDescription>{(error as Error | null)?.message || "This corporate is not available."}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" asChild>
              <Link href="/corporates">Back to corporates</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const saveDetails = () => {
    const trimmed = name.trim()
    if (!isValidEntityName(trimmed)) {
      toast.error("Enter a corporate name of 80 characters or fewer.")
      return
    }
    updateCorporate.mutate({ name: trimmed, status })
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <Breadcrumbs items={[{ label: "Corporates", href: "/corporates" }, { label: corporate.name }]} />
      <PageHeader title={corporate.name} description="Schools stay tenants. Admins sign in on a linked school and can switch between them.">
        <Button variant="outline" onClick={() => router.push("/corporates")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          All corporates
        </Button>
      </PageHeader>

      {invite ? <CorporateInvitePanel invite={invite} onDone={() => setInvite(null)} /> : null}

      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
          <CardDescription>Suspending a corporate blocks sign-in. Linking and invites still work.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-[1fr_180px_auto] md:items-end">
          <div className="space-y-2">
            <Label htmlFor="corporate-edit-name">Name</Label>
            <Input
              id="corporate-edit-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              disabled={!canWrite}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="corporate-status">Status</Label>
            <Select value={status} onValueChange={(value) => setStatus(value as CorporateStatus)} disabled={!canWrite}>
              <SelectTrigger id="corporate-status" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
                <SelectItem value="suspended">Suspended</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {canWrite ? (
            <div className="flex gap-2">
              <Button type="button" onClick={saveDetails} disabled={updateCorporate.isPending}>
                {updateCorporate.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Save
              </Button>
              <ConfirmTextButton
                label="Delete"
                destructive
                pending={deleteCorporate.isPending}
                title={`Delete ${corporate.name}?`}
                description="Linked schools stay, with their data. Corporate admins lose access. This cannot be undone."
                confirmLabel="Delete corporate"
                onConfirm={() => {
                  deleteCorporate.mutate(id, {
                    onSuccess: () => router.push("/corporates"),
                  })
                }}
              />
            </div>
          ) : (
            <CorporateStatusBadge status={corporate.status} />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <CardTitle>Schools</CardTitle>
            <CardDescription>One school belongs to one corporate.</CardDescription>
          </div>
          {canWrite ? (
            <Button type="button" size="sm" onClick={() => setLinkOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Link school
            </Button>
          ) : null}
        </CardHeader>
        <CardContent>
          {corporate.campuses.length === 0 ? (
            <p className="text-sm text-muted-foreground">No schools linked yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>School</TableHead>
                  <TableHead>Domain</TableHead>
                  <TableHead>Linked</TableHead>
                  {canWrite ? <TableHead className="text-right">Actions</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {corporate.campuses.map((campus) => (
                  <TableRow key={campus.tenantId}>
                    <TableCell>
                      <Link href={`/tenants/${campus.tenantId}`} className="font-medium hover:underline">
                        {campus.schoolName}
                      </Link>
                      {campus.city ? <p className="text-xs text-muted-foreground">{campus.city}</p> : null}
                    </TableCell>
                    <TableCell>{campus.domain || "Not configured"}</TableCell>
                    <TableCell>{new Date(campus.linkedAt).toLocaleDateString()}</TableCell>
                    {canWrite ? (
                      <TableCell className="text-right">
                        <div className="flex justify-end">
                          <ConfirmTextButton
                            label="Unlink"
                            destructive
                            pending={unlinkCampus.isPending}
                            title={`Unlink ${campus.schoolName}?`}
                            description="Corporate admins lose access to this school on the next request. The school and its data stay."
                            confirmLabel="Unlink school"
                            onConfirm={() => unlinkCampus.mutate(campus.tenantId)}
                          />
                        </div>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <CardTitle>Admins</CardTitle>
            <CardDescription>They sign in on a linked school with their own email or phone.</CardDescription>
          </div>
          {canWrite ? (
            <Button type="button" size="sm" onClick={() => setInviteOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Invite admin
            </Button>
          ) : null}
        </CardHeader>
        <CardContent>
          {corporate.admins.length === 0 ? (
            <p className="text-sm text-muted-foreground">No admins yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Admin</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Setup</TableHead>
                  <TableHead>Account</TableHead>
                  {canWrite ? <TableHead className="text-right">Actions</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {corporate.admins.map((admin) => (
                  <TableRow key={admin.id}>
                    <TableCell>
                      <p className="font-medium">{admin.fullName}</p>
                      <p className="text-xs text-muted-foreground">{admin.email}</p>
                    </TableCell>
                    <TableCell>{admin.phone || "—"}</TableCell>
                    <TableCell>
                      <SetupBadge setup={admin.setup} />
                    </TableCell>
                    <TableCell>
                      <CorporateStatusBadge status={admin.status} />
                    </TableCell>
                    {canWrite ? (
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          {admin.setup !== "complete" ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setResendAdmin({ id: admin.id, fullName: admin.fullName })}
                            >
                              New link
                            </Button>
                          ) : null}
                          <ConfirmTextButton
                            label="Remove"
                            destructive
                            pending={removeAdmin.isPending}
                            title={`Remove ${admin.fullName}?`}
                            description="They lose access to every school in this corporate."
                            confirmLabel="Remove admin"
                            onConfirm={() => removeAdmin.mutate(admin.id)}
                          />
                        </div>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <LinkCampusDialog
        corporateId={id}
        linkedTenantIds={corporate.campuses.map((campus) => campus.tenantId)}
        open={linkOpen}
        onOpenChange={setLinkOpen}
      />
      <InviteAdminDialog
        corporateId={id}
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        onInvited={setInvite}
      />
      <ResendInviteDialog
        corporateId={id}
        admin={resendAdmin}
        open={Boolean(resendAdmin)}
        onOpenChange={(open) => {
          if (!open) setResendAdmin(null)
        }}
        onInvited={setInvite}
      />
    </motion.div>
  )
}
