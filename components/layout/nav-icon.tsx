import type { ElementType } from "react"
import { cn } from "@/lib/utils"

const GROUP_TONES: Record<string, string> = {
  Overview: "from-sky-500 to-indigo-600",
  Management: "from-violet-500 to-purple-600",
  "Academic Setup": "from-blue-500 to-cyan-500",
  "Student Management": "from-amber-500 to-orange-500",
  "Faculty & Staff": "from-teal-500 to-emerald-500",
  Attendance: "from-rose-500 to-pink-500",
  Timetable: "from-indigo-500 to-violet-500",
  Examinations: "from-fuchsia-500 to-purple-500",
  Finance: "from-emerald-500 to-teal-500",
  Store: "from-orange-500 to-amber-500",
  Transportation: "from-cyan-500 to-blue-500",
  "Hostel Management": "from-violet-500 to-fuchsia-500",
  "Campus Operations": "from-lime-500 to-green-600",
  Communication: "from-pink-500 to-rose-500",
  "Identity & Access": "from-slate-500 to-indigo-500",
  System: "from-slate-500 to-blue-600",
  "My Children": "from-amber-400 to-orange-500",
  Leave: "from-rose-500 to-red-500",
}

const ITEM_TONES: Record<string, string> = {
  "/zai": "from-violet-500 to-cyan-400",
  "/dashboard": "from-blue-500 to-indigo-600",
  "/parent-portal": "from-blue-500 to-indigo-600",
}

const DEFAULT_TONE = "from-blue-500 to-indigo-500"

export function resolveNavTone(groupTitle?: string, href?: string) {
  if (href && ITEM_TONES[href]) return ITEM_TONES[href]
  if (groupTitle && GROUP_TONES[groupTitle]) return GROUP_TONES[groupTitle]
  return DEFAULT_TONE
}

export function NavGradientIcon({
  icon: Icon,
  tone,
  active = false,
  size = "md",
  className,
}: {
  icon: ElementType
  tone: string
  active?: boolean
  size?: "sm" | "md"
  className?: string
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative z-10 grid shrink-0 place-items-center rounded-lg bg-gradient-to-br text-white shadow-[0_1px_2px_rgba(15,23,42,0.18)] transition-transform duration-200 group-hover:scale-[1.04]",
        size === "sm" ? "h-5 w-5" : "h-6 w-6",
        tone,
        active && "ring-1 ring-white/40",
        className,
      )}
    >
      <Icon className={cn("shrink-0 text-white", size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5")} />
    </span>
  )
}
