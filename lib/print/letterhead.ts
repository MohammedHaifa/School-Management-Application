export type LetterheadLogoPosition = "left" | "center"

export interface PrintLetterheadConfig {
  showLogo: boolean
  showName: boolean
  showCaption: boolean
  showAddress: boolean
  showPhone: boolean
  showEmail: boolean
  extraLine: string
  logoPosition: LetterheadLogoPosition
  footerText: string
  showSignatures: boolean
  leftSignatureLabel: string
  rightSignatureLabel: string
}

export interface PrintSchoolIdentity {
  schoolName: string
  logo: string | null
  caption: string | null
  contactPhone: string | null
  contactEmail: string | null
  contactAddress: {
    street?: string
    city?: string
    state?: string
    zip?: string
  } | null
}

export interface PrintLetterheadPayload {
  letterhead: PrintLetterheadConfig
  school: PrintSchoolIdentity
}

export const DEFAULT_LETTERHEAD: PrintLetterheadConfig = {
  showLogo: true,
  showName: true,
  showCaption: true,
  showAddress: true,
  showPhone: true,
  showEmail: true,
  extraLine: "",
  logoPosition: "left",
  footerText: "This is a computer-generated document.",
  showSignatures: false,
  leftSignatureLabel: "Accountant",
  rightSignatureLabel: "Principal",
}

export function normalizeLetterhead(raw: unknown): PrintLetterheadConfig {
  const src = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {}
  const bool = (key: keyof PrintLetterheadConfig, fallback: boolean) =>
    typeof src[key] === "boolean" ? (src[key] as boolean) : fallback
  const str = (key: keyof PrintLetterheadConfig, fallback: string) =>
    typeof src[key] === "string" ? (src[key] as string) : fallback

  return {
    showLogo: bool("showLogo", DEFAULT_LETTERHEAD.showLogo),
    showName: bool("showName", DEFAULT_LETTERHEAD.showName),
    showCaption: bool("showCaption", DEFAULT_LETTERHEAD.showCaption),
    showAddress: bool("showAddress", DEFAULT_LETTERHEAD.showAddress),
    showPhone: bool("showPhone", DEFAULT_LETTERHEAD.showPhone),
    showEmail: bool("showEmail", DEFAULT_LETTERHEAD.showEmail),
    extraLine: str("extraLine", DEFAULT_LETTERHEAD.extraLine).slice(0, 160),
    logoPosition: src.logoPosition === "center" ? "center" : "left",
    footerText: str("footerText", DEFAULT_LETTERHEAD.footerText).slice(0, 240),
    showSignatures: bool("showSignatures", DEFAULT_LETTERHEAD.showSignatures),
    leftSignatureLabel: str("leftSignatureLabel", DEFAULT_LETTERHEAD.leftSignatureLabel).slice(0, 40),
    rightSignatureLabel: str("rightSignatureLabel", DEFAULT_LETTERHEAD.rightSignatureLabel).slice(0, 40),
  }
}

export function formatSchoolAddress(address: PrintSchoolIdentity["contactAddress"]): string {
  if (!address || typeof address !== "object") return ""
  return [address.street, address.city, address.state, address.zip].filter(Boolean).join(", ")
}
