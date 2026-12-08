import Image from "next/image"
import { cn } from "@/lib/utils"

type AppLoaderSize = "sm" | "md" | "lg"

const SIZES: Record<AppLoaderSize, { ring: string; disc: string; mark: string; icon: string }> = {
  sm: { ring: "h-12 w-12", disc: "inset-1.5", mark: "h-8 w-8 rounded-lg", icon: "h-4 w-4" },
  md: { ring: "h-20 w-20", disc: "inset-2", mark: "h-12 w-12 rounded-xl", icon: "h-6 w-6" },
  lg: { ring: "h-28 w-28", disc: "inset-2.5", mark: "h-16 w-16 rounded-2xl", icon: "h-8 w-8" },
}

/**
 * Branded loader — a gradient ring around the EduX mark, with a soft glow and
 * animated wordmark/dots. Adapts to light & dark mode via the app's gradient
 * CSS variables (`--gradient-start/mid/end`).
 */
export function AppLoader({
  fullScreen = false,
  size = "md",
  label = "Loading",
  showWordmark = true,
  className,
}: {
  fullScreen?: boolean
  size?: AppLoaderSize
  label?: string
  showWordmark?: boolean
  className?: string
}) {
  const s = SIZES[size]

  const content = (
    <div className={cn("flex flex-col items-center justify-center gap-7", className)}>
      <div className={cn("relative", s.ring)}>
        {/* Soft pulsing glow behind the ring */}
        <div className="absolute -inset-5 rounded-full bg-gradient-to-tr from-blue-500/25 via-violet-500/25 to-indigo-500/25 blur-2xl animate-pulse" />
        {/* Spinning gradient comet ring */}
        <div className="app-loader-ring absolute inset-0 rounded-full" aria-hidden />
        {/* Glassy disc + brand mark */}
        <div
          className={cn(
            "absolute flex items-center justify-center rounded-full border border-border/50 bg-card/70 shadow-sm backdrop-blur-md",
            s.disc,
          )}
        >
          <div
            className={cn(
              "app-loader-breathe flex items-center justify-center overflow-hidden bg-white shadow-lg shadow-primary/25",
              s.mark,
              "rounded-full",
            )}
          >
            <Image src="/edux-mark.png" alt="" width={64} height={64} className="h-full w-full object-contain" />
          </div>
        </div>
      </div>

      <div className="flex flex-col items-center gap-1.5">
        {showWordmark && (
          <Image
            src="/edux-wordmark.png"
            alt="EduX"
            width={160}
            height={64}
            className="h-8 w-auto rounded-md bg-white px-1.5"
          />
        )}
        <div className="flex items-center gap-1 text-sm text-muted-foreground">
          <span>{label}</span>
          <span className="app-loader-dots inline-flex gap-0.5" aria-hidden>
            <span className="h-1 w-1 rounded-full bg-current" />
            <span className="h-1 w-1 rounded-full bg-current" />
            <span className="h-1 w-1 rounded-full bg-current" />
          </span>
        </div>
      </div>
    </div>
  )

  if (fullScreen) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-background bg-ambient-glow">
        {content}
      </div>
    )
  }

  return content
}
