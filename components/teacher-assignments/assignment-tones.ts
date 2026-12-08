export const SUBJECT_TONES = [
  {
    chip: "bg-violet-100 text-violet-700 ring-violet-200/80 dark:bg-violet-950/70 dark:text-violet-200 dark:ring-violet-800/60",
    wash: "bg-violet-50/70 dark:bg-violet-950/20",
    card: "border-violet-200/80 bg-gradient-to-br from-violet-50 to-white dark:border-violet-800/50 dark:from-violet-950/40 dark:to-card",
    bar: "from-violet-500 to-indigo-500",
  },
  {
    chip: "bg-indigo-100 text-indigo-700 ring-indigo-200/80 dark:bg-indigo-950/70 dark:text-indigo-200 dark:ring-indigo-800/60",
    wash: "bg-indigo-50/70 dark:bg-indigo-950/20",
    card: "border-indigo-200/80 bg-gradient-to-br from-indigo-50 to-white dark:border-indigo-800/50 dark:from-indigo-950/40 dark:to-card",
    bar: "from-indigo-500 to-sky-500",
  },
  {
    chip: "bg-sky-100 text-sky-700 ring-sky-200/80 dark:bg-sky-950/70 dark:text-sky-200 dark:ring-sky-800/60",
    wash: "bg-sky-50/70 dark:bg-sky-950/20",
    card: "border-sky-200/80 bg-gradient-to-br from-sky-50 to-white dark:border-sky-800/50 dark:from-sky-950/40 dark:to-card",
    bar: "from-sky-500 to-cyan-500",
  },
  {
    chip: "bg-teal-100 text-teal-800 ring-teal-200/80 dark:bg-teal-950/70 dark:text-teal-200 dark:ring-teal-800/60",
    wash: "bg-teal-50/70 dark:bg-teal-950/20",
    card: "border-teal-200/80 bg-gradient-to-br from-teal-50 to-white dark:border-teal-800/50 dark:from-teal-950/40 dark:to-card",
    bar: "from-teal-500 to-emerald-500",
  },
  {
    chip: "bg-amber-100 text-amber-800 ring-amber-200/80 dark:bg-amber-950/70 dark:text-amber-200 dark:ring-amber-800/60",
    wash: "bg-amber-50/70 dark:bg-amber-950/20",
    card: "border-amber-200/80 bg-gradient-to-br from-amber-50 to-white dark:border-amber-800/50 dark:from-amber-950/40 dark:to-card",
    bar: "from-amber-500 to-orange-500",
  },
  {
    chip: "bg-rose-100 text-rose-700 ring-rose-200/80 dark:bg-rose-950/70 dark:text-rose-200 dark:ring-rose-800/60",
    wash: "bg-rose-50/70 dark:bg-rose-950/20",
    card: "border-rose-200/80 bg-gradient-to-br from-rose-50 to-white dark:border-rose-800/50 dark:from-rose-950/40 dark:to-card",
    bar: "from-rose-500 to-pink-500",
  },
  {
    chip: "bg-fuchsia-100 text-fuchsia-700 ring-fuchsia-200/80 dark:bg-fuchsia-950/70 dark:text-fuchsia-200 dark:ring-fuchsia-800/60",
    wash: "bg-fuchsia-50/70 dark:bg-fuchsia-950/20",
    card: "border-fuchsia-200/80 bg-gradient-to-br from-fuchsia-50 to-white dark:border-fuchsia-800/50 dark:from-fuchsia-950/40 dark:to-card",
    bar: "from-fuchsia-500 to-violet-500",
  },
  {
    chip: "bg-emerald-100 text-emerald-800 ring-emerald-200/80 dark:bg-emerald-950/70 dark:text-emerald-200 dark:ring-emerald-800/60",
    wash: "bg-emerald-50/70 dark:bg-emerald-950/20",
    card: "border-emerald-200/80 bg-gradient-to-br from-emerald-50 to-white dark:border-emerald-800/50 dark:from-emerald-950/40 dark:to-card",
    bar: "from-emerald-500 to-teal-500",
  },
] as const

export function toneForName(name: string) {
  let hash = 0
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0
  }
  return SUBJECT_TONES[hash % SUBJECT_TONES.length]
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "?"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}
