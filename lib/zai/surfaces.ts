/** Learn With Zai stays off until a published book exists and this public flag is on. */
export const ZAI_ACADEMICS_ENABLED =
  process.env.NEXT_PUBLIC_ZAI_ACADEMICS_ENABLED === "true" ||
  process.env.NEXT_PUBLIC_ZAI_ACADEMICS_ENABLED === "1"

export type ZaiSurface = "learn" | "academics"

export function resolveZaiSurface(surface?: string | null): ZaiSurface {
  if (ZAI_ACADEMICS_ENABLED && surface === "academics") return "academics"
  return "learn"
}
