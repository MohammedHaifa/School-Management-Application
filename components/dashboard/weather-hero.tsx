"use client"

import type { ReactNode } from "react"
import { motion } from "framer-motion"
import { cn } from "@/lib/utils"
import {
  resolveTimeOfDay,
  type WeatherCondition,
  type WeatherSnapshot,
} from "@/lib/dashboard/weather"
import { WeatherWidget } from "@/components/dashboard/weather-widget"

type WeatherHeroProps = {
  title: string
  description?: string
  chips?: ReactNode
  actions?: ReactNode
  locationLabel?: string | null
  weather?: WeatherSnapshot | null
  weatherLoading?: boolean
  now?: Date
  className?: string
}

export function WeatherHero({
  title,
  description,
  chips,
  actions,
  locationLabel,
  weather,
  weatherLoading = false,
  now,
  className,
}: WeatherHeroProps) {
  const hour = (now ?? new Date()).getHours()
  const timeOfDay = resolveTimeOfDay(hour)
  const condition: WeatherCondition = weather?.condition ?? "clear"
  const inkLight = timeOfDay === "night" || condition === "storm"

  return (
    <motion.section
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className={cn(
        "weather-hero",
        `weather-hero--${timeOfDay}`,
        `weather-hero--${condition}`,
        inkLight && "weather-hero--ink-light",
        className,
      )}
    >
      <div
        className="weather-hero__art"
        style={{ backgroundImage: "url(/weather/campus-horizon.jpg)" }}
        aria-hidden
      />
      <div className="weather-hero__tint" aria-hidden />
      <div className="weather-hero__fade" aria-hidden />

      <div className="relative z-10 grid gap-5 xl:grid-cols-[minmax(14rem,1fr)_minmax(45rem,52rem)] xl:items-start">
        <div className="max-w-xl space-y-3">
          <div className="space-y-1.5">
            <h1 className="weather-hero__title text-3xl font-semibold tracking-tight sm:text-[2rem]">
              {title}
            </h1>
            {description && (
              <p className="weather-hero__sub text-sm">{description}</p>
            )}
          </div>
          {chips && (
            <div className="flex flex-wrap items-center gap-2">{chips}</div>
          )}
        </div>

        <div className="flex min-w-0 flex-col items-stretch gap-3">
          {actions && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {actions}
            </div>
          )}
          <WeatherWidget
            timeOfDay={timeOfDay}
            locationLabel={locationLabel}
            weather={weather}
            loading={weatherLoading}
          />
        </div>
      </div>
    </motion.section>
  )
}
