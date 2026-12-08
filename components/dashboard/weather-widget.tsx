"use client"

import {
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  Droplets,
  Leaf,
  MapPin,
  Moon,
  Sun,
} from "lucide-react"
import { cn } from "@/lib/utils"
import {
  conditionLabel,
  weatherCopy,
  type TimeOfDay,
  type WeatherCondition,
  type WeatherSnapshot,
} from "@/lib/dashboard/weather"

type WeatherWidgetProps = {
  timeOfDay: TimeOfDay
  locationLabel?: string | null
  weather?: WeatherSnapshot | null
  loading?: boolean
  className?: string
}

function ConditionIcon({
  condition,
  timeOfDay,
  className,
}: {
  condition: WeatherCondition
  timeOfDay: TimeOfDay
  className?: string
}) {
  if (condition === "rain") return <CloudRain className={className} />
  if (condition === "storm") return <CloudLightning className={className} />
  if (condition === "fog") return <CloudFog className={className} />
  if (condition === "cloudy") return <Cloud className={className} />
  if (timeOfDay === "night") return <Moon className={className} />
  return <Sun className={className} />
}

function ForecastIcon({
  condition,
  className,
}: {
  condition: WeatherCondition
  className?: string
}) {
  if (condition === "rain") return <CloudRain className={className} />
  if (condition === "storm") return <CloudLightning className={className} />
  if (condition === "fog") return <CloudFog className={className} />
  if (condition === "cloudy") return <Cloud className={className} />
  return <Sun className={className} />
}

export function WeatherWidget({
  timeOfDay,
  locationLabel,
  weather,
  loading = false,
  className,
}: WeatherWidgetProps) {
  const condition = weather?.condition ?? "clear"
  const copy = weatherCopy(timeOfDay, condition)
  const place = weather?.locationLabel || locationLabel
  const showNumbers = Boolean(weather?.available && weather.temperatureC != null)
  const days = showNumbers ? weather?.days?.slice(0, 7) ?? [] : []

  return (
    <div
      className={cn(
        "weather-widget glass-glossy w-full rounded-3xl p-4 text-card-foreground sm:p-5",
        className,
      )}
    >
      <div
        className={cn(
          "grid items-start gap-4",
          days.length
            ? "md:grid-cols-[10.5rem_minmax(12rem,1fr)] xl:grid-cols-[10.5rem_minmax(12rem,1fr)_15.5rem]"
            : "md:grid-cols-[10.5rem_minmax(12rem,1fr)]",
        )}
      >
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-500 dark:bg-amber-500/15">
            <ConditionIcon
              condition={condition}
              timeOfDay={timeOfDay}
              className="h-7 w-7"
            />
          </div>
          <div className="min-w-0">
            {showNumbers ? (
              <>
                <p className="text-3xl font-semibold leading-none tracking-tight text-foreground">
                  {Math.round(weather!.temperatureC!)}
                  <span className="ml-0.5 align-top text-base font-medium text-muted-foreground">
                    °C
                  </span>
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {weather?.conditionLabel || conditionLabel(condition)}
                </p>
              </>
            ) : (
              <>
                <p className="text-base font-semibold text-foreground">
                  {conditionLabel(condition)}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {loading ? "Checking campus weather…" : "Campus sky"}
                </p>
              </>
            )}
            {place && (
              <p className="mt-1 flex items-start gap-1 text-[11px] leading-snug text-muted-foreground">
                <MapPin className="mt-0.5 h-3 w-3 shrink-0" />
                <span className="line-clamp-2">{place}</span>
              </p>
            )}
          </div>
        </div>

        <div className="min-w-0 border-t border-white/25 pt-3 md:border-l md:border-t-0 md:px-4 md:pt-0">
          <p className="text-sm font-medium leading-snug text-foreground text-pretty">
            {copy.headline}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground text-pretty">
            {copy.detail}
          </p>
          {showNumbers && (
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
              {weather?.aqi != null && (
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <Leaf className="h-3 w-3 text-emerald-600" />
                  AQI {weather.aqi}
                </span>
              )}
              {weather?.humidity != null && (
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <Droplets className="h-3 w-3 text-sky-600" />
                  Humidity {weather.humidity}%
                </span>
              )}
            </div>
          )}
        </div>

        {days.length > 0 && (
          <div className="flex justify-between gap-1 border-t border-white/25 pt-3 md:col-span-2 xl:col-span-1 xl:border-l xl:border-t-0 xl:pl-4 xl:pt-0">
            {days.map((day) => (
              <div key={day.weekday} className="min-w-0 flex-1 text-center">
                <p className="text-[10px] font-medium text-muted-foreground">
                  {day.weekday}
                </p>
                <ForecastIcon
                  condition={day.condition}
                  className="mx-auto mt-1 h-3.5 w-3.5 text-amber-500"
                />
                <p className="mt-1 text-[10px] tabular-nums text-foreground">
                  {Math.round(day.highC)}°
                </p>
                <p className="text-[10px] tabular-nums text-muted-foreground">
                  {Math.round(day.lowC)}°
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
