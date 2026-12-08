"use client"

import { useState } from "react"
import { Loader2, Users } from "lucide-react"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { parentsApi } from "@/lib/api/parents"
import type { Parent, ParentInviteFailure, ParentInviteLink, SendParentInvitesResponse } from "@/lib/api/parents"
import {
  PARENT_INVITE_CHUNK_SIZE,
  chunkIds,
  parentInviteLinksCsv,
  planParentInvites,
} from "@/lib/parents/invite-plan.js"
import { cn } from "@/lib/utils"

interface InviteScope {
  label: string
  wholeSchool: boolean
  description: string
}

interface InviteParentsButtonProps {
  parents: Parent[]
  scope: InviteScope
  className?: string
}

interface InviteAggregate {
  sent: number
  sawRealSms: boolean
  failed: ParentInviteFailure[]
  links: ParentInviteLink[]
  liveKept: number
}

type Phase = "confirm" | "sending" | "result"

function emptyAggregate(liveKept: number): InviteAggregate {
  return { sent: 0, sawRealSms: false, failed: [], links: [], liveKept }
}

function applyChunk(
  aggregate: InviteAggregate,
  data: SendParentInvitesResponse,
  chunk: string[],
  countLiveSkipsAsSent: boolean,
) {
  const inChunk = new Set(chunk)
  // A live link on retry means the earlier SMS was saved but the response was lost.
  // Count it as sent instead of texting that parent again.
  let alreadySent = 0
  if (countLiveSkipsAsSent) {
    for (const row of data.skipped || []) {
      if (row.reason === "live_link" && inChunk.has(row.parentId)) alreadySent += 1
    }
  }
  aggregate.sent += (data.sent || 0) + alreadySent
  if (((data.sent || 0) > 0 && !data.dryRun) || alreadySent > 0) aggregate.sawRealSms = true
  const skippedIds = new Set((data.skipped || []).map((row) => row.parentId))
  aggregate.failed = aggregate.failed.filter((row) => !inChunk.has(row.parentId) && !skippedIds.has(row.parentId))
  aggregate.failed.push(...(data.failed || []))
  const links = new Map(aggregate.links.map((link) => [link.parentId, link]))
  for (const link of data.links || []) links.set(link.parentId, link)
  aggregate.links = Array.from(links.values())
}

function downloadLinks(links: ParentInviteLink[]) {
  const csv = parentInviteLinksCsv(
    [...links].sort((a, b) => a.parentName.localeCompare(b.parentName)),
  )
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = "parent-invite-links.csv"
  anchor.click()
  URL.revokeObjectURL(url)
}

function parentLink(parent: Parent, status: string): ParentInviteLink {
  return {
    parentId: parent.id,
    parentName: parent.fullName,
    phone: parent.phone || "",
    email: parent.email || "",
    inviteLink: "",
    status,
  }
}

function downloadRows(
  links: ParentInviteLink[],
  failed: ParentInviteFailure[],
  invalidPhone: Parent[],
  known: Parent[],
) {
  const rows = new Map(links.map((link) => [link.parentId, link]))
  const byId = new Map(known.map((parent) => [parent.id, parent]))
  for (const parent of invalidPhone) {
    if (!rows.has(parent.id)) rows.set(parent.id, parentLink(parent, "Phone cannot receive SMS"))
  }
  for (const failure of failed) {
    if (rows.has(failure.parentId)) continue
    const parent = byId.get(failure.parentId)
    rows.set(
      failure.parentId,
      parent
        ? parentLink(parent, failure.reason)
        : {
            parentId: failure.parentId,
            parentName: failure.parentName,
            phone: "",
            email: "",
            inviteLink: "",
            status: failure.reason,
          },
    )
  }
  return Array.from(rows.values())
}

function CountRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-border/70 py-2.5 text-sm first:border-t-0">
      <span>{label}</span>
      <span className="font-medium tabular-nums">{value}</span>
    </div>
  )
}

export function InviteParentsButton({ parents, scope, className }: InviteParentsButtonProps) {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [phase, setPhase] = useState<Phase>("confirm")
  const [statusText, setStatusText] = useState("Sending invites…")
  const [snapshot, setSnapshot] = useState(() => planParentInvites(parents))
  const [result, setResult] = useState<InviteAggregate | null>(null)

  const actionable = snapshot.sms.length + snapshot.noPhone.length
  const fileRows = result
    ? downloadRows(
        result.links,
        result.failed,
        snapshot.invalidPhone,
        [...snapshot.sms, ...snapshot.noPhone, ...snapshot.invalidPhone],
      )
    : []

  const openDialog = () => {
    setSnapshot(planParentInvites(parents))
    setResult(null)
    setPhase("confirm")
    setOpen(true)
  }

  const onOpenChange = (next: boolean) => {
    if (!next && phase === "sending") return
    setOpen(next)
  }

  const deliver = async (
    ids: string[],
    mode: "invite" | "retry",
    base: InviteAggregate,
    countLiveSkipsAsSent: boolean,
  ) => {
    const names = new Map(
      [...snapshot.sms, ...snapshot.noPhone].map((parent) => [parent.id, parent.fullName]),
    )
    const chunks = chunkIds(ids, PARENT_INVITE_CHUNK_SIZE)
    const aggregate = base
    let processed = 0
    setPhase("sending")
    setStatusText(ids.length > 0 ? `Sending invites… 0 of ${ids.length}` : "Sending invites…")

    for (let index = 0; index < chunks.length; index += 1) {
      const chunk = chunks[index]
      try {
        const response = await parentsApi.sendInvites({ parentIds: chunk, mode })
        applyChunk(
          aggregate,
          response.data ?? { sent: 0, dryRun: false, failed: [], links: [], skippedLive: 0, skippedRegistered: 0 },
          chunk,
          countLiveSkipsAsSent,
        )
      } catch (error) {
        const message = error instanceof Error ? error.message : "Invite failed"
        const inChunk = new Set(chunk)
        aggregate.failed = aggregate.failed.filter((row) => !inChunk.has(row.parentId))
        const remaining = chunks.slice(index).flat()
        for (const parentId of remaining) {
          aggregate.failed.push({
            parentId,
            parentName: names.get(parentId) || "Parent",
            reason: message,
          })
        }
        toast.error("Some invites did not finish", { description: message })
        break
      }
      processed += chunk.length
      setStatusText(`Sending invites… ${processed} of ${ids.length}`)
    }

    setResult({ ...aggregate, failed: [...aggregate.failed], links: [...aggregate.links] })
    setPhase("result")
    queryClient.invalidateQueries({ queryKey: ["parents"] })
  }

  const send = () => {
    const ids = [...snapshot.sms, ...snapshot.noPhone].map((parent) => parent.id)
    if (ids.length === 0) return
    void deliver(ids, "invite", emptyAggregate(snapshot.liveLink.length), false)
  }

  const retry = () => {
    if (!result || result.failed.length === 0) return
    void deliver(
      result.failed.map((row) => row.parentId),
      "invite",
      { ...result, failed: [] },
      true,
    )
  }

  const resultTitle = !result
    ? "Invites sent"
    : result.sent > 0
      ? `${result.sent} ${result.sent === 1 ? "invite" : "invites"} sent`
      : result.links.length > 0 && result.failed.length === 0
        ? `${result.links.length} ${result.links.length === 1 ? "link" : "links"} ready`
        : "Invites need attention"

  return (
    <>
      <Button type="button" size="sm" onClick={openDialog} className={cn("gap-1.5", className)}>
        <Users className="h-3.5 w-3.5" />
        Invite parents
      </Button>

      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className="sm:max-w-md"
          showCloseButton={phase !== "sending"}
          onEscapeKeyDown={(event) => {
            if (phase === "sending") event.preventDefault()
          }}
          onInteractOutside={(event) => {
            if (phase === "sending") event.preventDefault()
          }}
        >
          <DialogHeader>
            <DialogTitle>
              {phase === "result" ? resultTitle : phase === "sending" ? "Sending invites" : "Send registration invites"}
            </DialogTitle>
            <DialogDescription>
              {phase === "result" ? scope.label : scope.description}
            </DialogDescription>
          </DialogHeader>

          {phase === "confirm" && (
            <>
              {scope.wholeSchool && (
                <p className="text-sm text-muted-foreground">This covers every class in the school.</p>
              )}
              <div className="rounded-md bg-muted px-3.5">
                <CountRow label="Will receive an SMS" value={snapshot.sms.length} />
                <CountRow label="No phone, link only" value={snapshot.noPhone.length} />
                {snapshot.invalidPhone.length > 0 && (
                  <CountRow label="Phone cannot receive SMS" value={snapshot.invalidPhone.length} />
                )}
                <CountRow label="Already registered" value={snapshot.registered.length} />
                <CountRow label="Already have a live link" value={snapshot.liveLink.length} />
              </div>
              {snapshot.invalidPhone.length > 0 && (
                <p className="text-sm text-muted-foreground">
                  {snapshot.invalidPhone.length === 1
                    ? "1 phone number cannot receive an SMS. Update that parent, then invite again."
                    : `${snapshot.invalidPhone.length} phone numbers cannot receive an SMS. Update those parents, then invite again.`}
                </p>
              )}
              <p className="text-sm text-muted-foreground">
                Each SMS uses one message from this school&apos;s quota. Links expire in 3 days. Parents with a
                live link keep the message they already have.
              </p>
            </>
          )}

          {phase === "sending" && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
              <Loader2 className="h-4 w-4 animate-spin" />
              {statusText}
            </p>
          )}

          {phase === "result" && result && (
            <>
              <div className="rounded-md bg-muted px-3.5">
                <CountRow
                  label={result.sent > 0 && !result.sawRealSms ? "Logged (dry-run)" : "SMS sent"}
                  value={result.sent}
                />
                <CountRow label="Failed" value={result.failed.length} />
                <CountRow
                  label="No phone, link only"
                  value={result.links.filter((link) => !link.phone?.trim()).length}
                />
              </div>
              {result.liveKept > 0 && (
                <p className="text-sm text-muted-foreground">
                  {result.liveKept} {result.liveKept === 1 ? "parent" : "parents"} kept their current link.
                </p>
              )}
              {fileRows.length > 0 && (
                <p className="text-sm text-muted-foreground">
                  The download lists every parent in this send, including parents who have a phone number.
                </p>
              )}
              {result.failed.length > 0 && result.links.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  Retry the {result.failed.length} that failed.
                </p>
              )}
              {result.failed.length > 0 && (
                <ul className="space-y-1 text-xs text-muted-foreground">
                  {result.failed.slice(0, 4).map((row) => (
                    <li key={row.parentId}>
                      {row.parentName}: {row.reason}
                    </li>
                  ))}
                  {result.failed.length > 4 && <li>{result.failed.length - 4} more failed.</li>}
                </ul>
              )}
              <div className="flex flex-col gap-2">
                {fileRows.length > 0 && (
                  <Button type="button" variant="outline" onClick={() => downloadLinks(fileRows)}>
                    Download list
                  </Button>
                )}
                {result.failed.length > 0 && (
                  <Button type="button" variant="outline" onClick={retry}>
                    Retry {result.failed.length} failed
                  </Button>
                )}
              </div>
            </>
          )}

          {phase !== "sending" && (
            <DialogFooter>
              {phase === "confirm" && (
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
              )}
              {phase === "confirm" && (
                <Button type="button" onClick={send} disabled={actionable === 0}>
                  Send invites
                </Button>
              )}
              {phase === "result" && (
                <Button type="button" onClick={() => setOpen(false)}>
                  Done
                </Button>
              )}
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
