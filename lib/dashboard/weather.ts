/**
 * Shared weather-hero helpers.
 *
 * Phase 1 is time-of-day only. Phase 2 fills `WeatherSnapshot` from Open-Meteo.
 * Never invent temperature / AQI / forecast numbers on the client.
 */

export type TimeOfDay = "morning" | "afternoon" | "evening" | "night"

export type WeatherCondition = "clear" | "cloudy" | "rain" | "storm" | "fog"

export type WeatherDay = {
  weekday: string
  condition: WeatherCondition
  highC: number
  lowC: number
}

export type WeatherSnapshot = {
  available: boolean
  reason?: string | null
  locationLabel: string | null
  temperatureC: number | null
  condition: WeatherCondition
  conditionLabel: string
  humidity: number | null
  aqi: number | null
  headline: string
  detail: string
  days: WeatherDay[]
}

export function greetingForHour(hour: number): string {
  if (hour < 12) return "Good morning"
  if (hour < 18) return "Good afternoon"
  return "Good evening"
}

export function resolveTimeOfDay(hour: number): TimeOfDay {
  if (hour < 6) return "night"
  if (hour < 12) return "morning"
  if (hour < 17) return "afternoon"
  if (hour < 20) return "evening"
  return "night"
}

export function formatLocationLabel(address?: {
  city?: string | null
  state?: string | null
} | null): string | null {
  if (!address) return null
  const city = address.city?.trim()
  const state = address.state?.trim()
  if (city && state && city.toLowerCase() !== state.toLowerCase()) {
    return `${city}, ${state}`
  }
  return city || state || null
}

const TIME_COPY: Record<TimeOfDay, { headline: string; detail: string }> = {
  morning: {
    headline: "A fresh start to the day.",
    detail: "A good window to walk the campus before first bell.",
  },
  afternoon: {
    headline: "Bright and busy afternoon.",
    detail: "Plenty of daylight left for classes and games.",
  },
  evening: {
    headline: "Bright and pleasant evening.",
    detail: "Perfect time to plan tomorrow.",
  },
  night: {
    headline: "A quiet night on campus.",
    detail: "The school day is done — review and reset.",
  },
}

export function timeOfDayCopy(time: TimeOfDay): { headline: string; detail: string } {
  return TIME_COPY[time]
}

/** Prefer local clock so greeting and copy stay on the same part of day. */
export function weatherCopy(
  time: TimeOfDay,
  condition: WeatherCondition,
): { headline: string; detail: string } {
  if (condition === "rain") {
    if (time === "morning") {
      return {
        headline: "Wet start to the day.",
        detail: "Keep indoor backups ready for assembly and games.",
      }
    }
    if (time === "night") {
      return {
        headline: "Rain overnight on campus.",
        detail: "Check grounds and pickup points in the morning.",
      }
    }
    return {
      headline: "Rain around campus.",
      detail: "A good day to keep outdoor events flexible.",
    }
  }
  if (condition === "storm") {
    return {
      headline: "Stormy conditions nearby.",
      detail: "Pause outdoor activity until the weather settles.",
    }
  }
  if (condition === "fog") {
    return {
      headline: "Low visibility around campus.",
      detail: "Allow extra time for arrivals and transport.",
    }
  }
  if (condition === "cloudy") {
    if (time === "evening") {
      return {
        headline: "A calm, overcast evening.",
        detail: "A quiet stretch to review the day.",
      }
    }
    return {
      headline: "Soft cloud cover today.",
      detail: "Comfortable for classes and movement between blocks.",
    }
  }
  return TIME_COPY[time]
}

export function conditionLabel(condition: WeatherCondition): string {
  switch (condition) {
    case "cloudy":
      return "Cloudy"
    case "rain":
      return "Rain"
    case "storm":
      return "Storm"
    case "fog":
      return "Fog"
    default:
      return "Sunny"
  }
}

/** Scene key used by CSS: `{time}-{condition}`. */
export function resolveWeatherScene(
  time: TimeOfDay,
  condition: WeatherCondition = "clear",
): string {
  return `${time}-${condition}`
}
