import type { FieldErrors, FieldValues } from "react-hook-form"
import { z } from "zod"
import { toast } from "@/components/ui/sonner"

export const LIMITS = {
  personName: 50,
  entityName: 80,
  email: 254,
  phone: 15,
  aadhaarDigits: 12,
  pincode: 6,
  passwordMin: 8,
  passwordMax: 128,
  address: 500,
  description: 2000,
  otp: 6,
  govId: 20,
  drivingLicense: 20,
} as const

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PERSON_NAME_RE = /^[\p{L}\p{M}][\p{L}\p{M}\s.'’()-]*$/u
const PINCODE_RE = /^[1-9][0-9]{5}$/
const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/i
const VOTER_RE = /^[A-Z]{3}[0-9]{7}$/i
const PASSPORT_RE = /^[A-Z][0-9]{7}$/i
const HOSTNAME_RE = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i
const VEHICLE_RE = /^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}$/

export function isBlank(value: unknown): boolean {
  return value === undefined || value === null || String(value).trim() === ""
}

export function digitsOnly(value: unknown): string {
  return String(value ?? "").replace(/\D/g, "")
}

export function isValidEmail(value: unknown): boolean {
  const email = String(value ?? "").trim()
  return email.length > 0 && email.length <= LIMITS.email && EMAIL_RE.test(email)
}

export function isValidPhone(value: unknown): boolean {
  const digits = digitsOnly(value)
  if (digits.length < 10 || digits.length > 15) return false
  if (digits.length === 12 && digits.startsWith("91")) return true
  if (digits.length === 11 && digits.startsWith("0")) return true
  return true
}

export function isValidPersonName(value: unknown): boolean {
  const name = String(value ?? "").trim()
  return name.length > 0 && name.length <= LIMITS.personName && PERSON_NAME_RE.test(name)
}

export function isValidEntityName(value: unknown, max = LIMITS.entityName): boolean {
  const name = String(value ?? "").trim()
  return name.length > 0 && name.length <= max
}

export function isValidAadhaar(value: unknown): boolean {
  return digitsOnly(value).length === LIMITS.aadhaarDigits
}

export function isValidPincode(value: unknown): boolean {
  return PINCODE_RE.test(String(value ?? "").trim())
}

export function isValidPan(value: unknown): boolean {
  return PAN_RE.test(String(value ?? "").trim())
}

export function isValidPassword(value: unknown): boolean {
  const password = String(value ?? "")
  return (
    password.length >= LIMITS.passwordMin &&
    password.length <= LIMITS.passwordMax &&
    /[A-Za-z]/.test(password) &&
    /\d/.test(password)
  )
}

export function isValidOtp(value: unknown): boolean {
  return new RegExp(`^\\d{${LIMITS.otp}}$`).test(String(value ?? "").trim())
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"])

function isValidPort(port: string): boolean {
  if (port === "") return true
  if (!/^\d{1,5}$/.test(port)) return false
  const n = Number(port)
  return n >= 1 && n <= 65535
}

function hostFromDomainInput(raw: string): string | null {
  if (raw.includes("://")) {
    const url = new URL(raw)
    if (url.username || url.password) return null
    return url.host
  }
  return raw.split("/")[0]
}

export function isValidDomain(value: unknown): boolean {
  const raw = String(value ?? "").trim()
  if (!raw || raw.length > 253 || /\s/.test(raw) || raw.includes("@")) return false
  let host: string | null
  try {
    host = hostFromDomainInput(raw)
  } catch {
    return false
  }
  if (!host) return false
  host = host.toLowerCase()
  const colon = host.lastIndexOf(":")
  let hostname = host
  let port = ""
  if (colon !== -1) {
    if (host.indexOf(":") !== colon) return false
    hostname = host.slice(0, colon)
    port = host.slice(colon + 1)
    if (!port) return false
  }
  if (!hostname || !isValidPort(port)) return false
  if (LOCAL_HOSTS.has(hostname)) return true
  return HOSTNAME_RE.test(hostname)
}

export function isValidVehicleReg(value: unknown): boolean {
  const plate = String(value ?? "").replace(/[\s-]/g, "").toUpperCase()
  return VEHICLE_RE.test(plate)
}

export function isValidDrivingLicense(value: unknown): boolean {
  const license = String(value ?? "").replace(/[\s-]/g, "")
  return license.length >= 8 && license.length <= LIMITS.drivingLicense && /^[A-Za-z0-9]+$/.test(license)
}

export function isValidGovId(type: unknown, value: unknown): boolean {
  const id = String(value ?? "").trim()
  if (!id) return false
  switch (String(type ?? "").toLowerCase()) {
    case "aadhar":
    case "aadhaar":
      return isValidAadhaar(id)
    case "pan":
      return isValidPan(id)
    case "voter_id":
      return VOTER_RE.test(id)
    case "passport":
      return PASSPORT_RE.test(id)
    default:
      return id.length <= LIMITS.govId
  }
}

export function passwordMessage(value: unknown): string | true {
  const password = String(value ?? "")
  if (password.length < LIMITS.passwordMin) return `Password must be at least ${LIMITS.passwordMin} characters`
  if (password.length > LIMITS.passwordMax) return `Password must be ${LIMITS.passwordMax} characters or fewer`
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return "Password must include at least one letter and one number"
  }
  return true
}

type RuleOptions = {
  required?: boolean | string
  max?: number
  label?: string
}

function requiredMessage(required: boolean | string | undefined, fallback: string) {
  if (!required) return false
  return typeof required === "string" ? required : fallback
}

export function emailRules(options: RuleOptions = {}) {
  const label = options.label || "Email"
  return {
    required: requiredMessage(options.required, `${label} is required`),
    maxLength: { value: LIMITS.email, message: `${label} must be ${LIMITS.email} characters or fewer` },
    validate: (value: unknown) => isBlank(value) || isValidEmail(value) || `Please enter a valid ${label.toLowerCase()}`,
  }
}

export function phoneRules(options: RuleOptions = {}) {
  const label = options.label || "Phone number"
  return {
    required: requiredMessage(options.required, `${label} is required`),
    validate: (value: unknown) =>
      isBlank(value) || isValidPhone(value) || `${label} must be 10–15 digits`,
  }
}

export function personNameRules(options: RuleOptions = {}) {
  const max = options.max ?? LIMITS.personName
  const label = options.label || "Name"
  return {
    required: requiredMessage(options.required, `${label} is required`),
    maxLength: { value: max, message: `${label} must be ${max} characters or fewer` },
    validate: (value: unknown) => {
      if (isBlank(value)) return true
      const name = String(value).trim()
      if (name.length > max) return `${label} must be ${max} characters or fewer`
      return PERSON_NAME_RE.test(name) || `${label} can only include letters, spaces, apostrophes, and hyphens`
    },
  }
}

export function entityNameRules(options: RuleOptions = {}) {
  const max = options.max ?? LIMITS.entityName
  const label = options.label || "Name"
  return {
    required: requiredMessage(options.required, `${label} is required`),
    maxLength: { value: max, message: `${label} must be ${max} characters or fewer` },
  }
}

export function aadhaarRules(options: RuleOptions = {}) {
  const label = options.label || "Aadhaar number"
  return {
    required: requiredMessage(options.required, `${label} is required`),
    validate: (value: unknown) => isBlank(value) || isValidAadhaar(value) || `${label} must be 12 digits`,
  }
}

export function pincodeRules(options: RuleOptions = {}) {
  const label = options.label || "Pincode"
  return {
    required: requiredMessage(options.required, `${label} is required`),
    validate: (value: unknown) => isBlank(value) || isValidPincode(value) || `${label} must be a 6-digit Indian PIN`,
  }
}

export function passwordRules(options: RuleOptions = {}) {
  return {
    required: requiredMessage(options.required, "Password is required"),
    validate: (value: unknown) => isBlank(value) || passwordMessage(value),
  }
}

export function otpRules() {
  return {
    required: "OTP is required",
    validate: (value: unknown) => isValidOtp(value) || "OTP must be 6 digits",
  }
}

export function domainRules(options: RuleOptions = {}) {
  return {
    required: requiredMessage(options.required, "Domain is required"),
    validate: (value: unknown) =>
      isBlank(value) || isValidDomain(value) || "Enter a host such as rsl.eduxsol.com or localhost:3000",
  }
}

export function vehicleRegRules(options: RuleOptions = {}) {
  return {
    required: requiredMessage(options.required, "Registration number is required"),
    validate: (value: unknown) =>
      isBlank(value) || isValidVehicleReg(value) || "Enter a valid registration number (e.g. KA04MZ5255)",
  }
}

export function drivingLicenseRules(options: RuleOptions = {}) {
  return {
    required: requiredMessage(options.required, "License number is required"),
    validate: (value: unknown) =>
      isBlank(value) || isValidDrivingLicense(value) || "Enter a valid driving license number",
  }
}

export function maxLengthRules(max: number, label = "This field") {
  return {
    maxLength: { value: max, message: `${label} must be ${max} characters or fewer` },
  }
}

export const zEmail = z
  .string()
  .trim()
  .min(1, "Email is required")
  .max(LIMITS.email, `Email must be ${LIMITS.email} characters or fewer`)
  .refine(isValidEmail, "Please enter a valid email address")

export const zOptionalEmail = z
  .string()
  .trim()
  .max(LIMITS.email, `Email must be ${LIMITS.email} characters or fewer`)
  .refine((value) => isBlank(value) || isValidEmail(value), "Please enter a valid email address")

export const zPhone = z
  .string()
  .trim()
  .min(1, "Phone number is required")
  .refine(isValidPhone, "Phone number must be 10–15 digits")

export const zOptionalPhone = z
  .string()
  .trim()
  .refine((value) => isBlank(value) || isValidPhone(value), "Phone number must be 10–15 digits")

export const zPersonName = (label = "Name", max = LIMITS.personName) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be ${max} characters or fewer`)
    .refine((value) => PERSON_NAME_RE.test(value), `${label} can only include letters, spaces, apostrophes, and hyphens`)

export const zEntityName = (label = "Name", max = LIMITS.entityName) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be ${max} characters or fewer`)

export const zPassword = z.string().superRefine((value, ctx) => {
  const result = passwordMessage(value)
  if (result !== true) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: result })
  }
})

export const zOptionalPassword = z.string().superRefine((value, ctx) => {
  if (isBlank(value)) return
  const result = passwordMessage(value)
  if (result !== true) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: result })
  }
})

export const zOtp = z
  .string()
  .trim()
  .refine(isValidOtp, "OTP must be 6 digits")

function humanizeFieldName(fieldName: string) {
  return fieldName
    .replace(/Id$/, "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/^./, (character) => character.toUpperCase())
}

export function showRequiredFieldsToast<T extends FieldValues>(
  errors: FieldErrors<T>,
  labels: Partial<Record<keyof T, string>> = {},
) {
  const missingFields = Object.keys(errors).map(
    (fieldName) => labels[fieldName as keyof T] || humanizeFieldName(fieldName),
  )

  if (missingFields.length === 0) {
    toast.error("Please complete the required fields")
    return
  }

  toast.error(
    missingFields.length === 1
      ? `${missingFields[0]} is required`
      : "Required fields are missing",
    {
      description:
        missingFields.length === 1
          ? `Please enter or select ${missingFields[0].toLowerCase()} before saving.`
          : `Please complete: ${missingFields.join(", ")}.`,
    },
  )
}
