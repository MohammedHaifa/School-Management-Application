import { cn } from "@/lib/utils"
import type { SyllabusTopicStatus } from "@/lib/api/syllabus"

export function topicStatusClass(status: SyllabusTopicStatus | string) {
  if (status === "done") {
    return "border-transparent bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
  }
  if (status === "in_progress") {
    return "border-transparent bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200"
  }
  return "border-transparent bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200"
}

export function topicRowClass(status?: SyllabusTopicStatus | string) {
  return cn(
    "flex items-center gap-2 border-t border-sky-100/80 px-3 py-2 first:border-t-0",
    status === "done"
      ? "bg-emerald-50/60 dark:bg-emerald-950/20"
      : status === "in_progress"
        ? "bg-amber-50/70 dark:bg-amber-950/20"
        : "bg-sky-50/80 dark:bg-sky-950/25",
  )
}
