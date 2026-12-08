"use client"

import { Loader2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { ingestIsActive, type LearnIngestJob } from "@/lib/api/learn"

export function IngestStatus({ job }: { job?: LearnIngestJob | null }) {
  if (!job) return <span className="text-xs text-muted-foreground">No ingest yet</span>
  if (ingestIsActive(job)) {
    const percent = typeof job.percent === "number" ? Math.max(0, Math.min(100, job.percent)) : null
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
        <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
        <span className="font-medium text-foreground tabular-nums">
          {percent == null ? "…" : `${percent}%`}
        </span>
        <span className="truncate max-w-[10rem]">{job.stage || job.status}</span>
      </span>
    )
  }
  if (job.status === "failed") {
    return (
      <Badge variant="destructive" title={job.error || "Ingest failed"}>
        Failed
      </Badge>
    )
  }
  if (job.status === "needs_review") {
    return <Badge variant="secondary">Needs review</Badge>
  }
  if (job.status === "succeeded") {
    return <Badge variant="outline">Ingested</Badge>
  }
  return <Badge variant="secondary">{job.status}</Badge>
}
