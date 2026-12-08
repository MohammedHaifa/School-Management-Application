import {
  canStaffPrintIdCards as canStaffPrintIdCardsRaw,
  idCardCheckedDownload as idCardCheckedDownloadRaw,
  idCardDownloadFileName as idCardDownloadFileNameRaw,
  idCardInitialCheckedIds as idCardInitialCheckedIdsRaw,
} from "./id-card-batch.js"
import {
  applyIdCardFormat as applyIdCardFormatRaw,
  DEFAULT_ID_CARD as DEFAULT_ID_CARD_RAW,
  DEFAULT_LABELS as DEFAULT_LABELS_RAW,
  idCardFieldRows as idCardFieldRowsRaw,
  ID_CARD_FORMATS as ID_CARD_FORMATS_RAW,
  normalizeIdCardTemplate as normalizeIdCardTemplateRaw,
  SAMPLE_ID_CARD_PERSON as SAMPLE_ID_CARD_PERSON_RAW,
} from "./id-card-model.js"

export type IdCardFormat = "classic" | "banner" | "split" | "quiet"
export type IdCardLayout = "photo-left" | "photo-right"

export interface IdCardLabels {
  admissionNumber: string
  classSection: string
  rollNumber: string
  bloodGroup: string
  dateOfBirth: string
  guardian: string
  emergencyPhone: string
}

export interface IdCardStyle {
  layout: IdCardLayout
  sides: "front" | "front-back"
  accent: string
  headerText: string
  extraLine: string
  footerText: string
  validThrough: string
  showPhoto: boolean
  showAdmissionNumber: boolean
  showClassSection: boolean
  showRollNumber: boolean
  showBloodGroup: boolean
  showDateOfBirth: boolean
  showGuardian: boolean
  showEmergencyPhone: boolean
  showQr: boolean
  labels: IdCardLabels
}

export interface IdCardTemplate extends IdCardStyle {
  format: IdCardFormat
  saved: Partial<Record<IdCardFormat, IdCardStyle>>
}

export interface IdCardPerson {
  fullName: string
  admissionNumber: string | null
  classSection: string | null
  rollNumber: string | null
  bloodGroup: string | null
  dateOfBirth: string | null
  guardianName: string | null
  emergencyPhone: string | null
  academicYear: string | null
  initials: string
}

export interface IdCardFieldRow {
  label: string
  value: string
}

export interface IdCardPayload {
  template: IdCardTemplate
  school: {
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
}

export const ID_CARD_FORMATS = ID_CARD_FORMATS_RAW as readonly IdCardFormat[]

export const ID_CARD_FORMAT_OPTIONS: Array<{
  id: IdCardFormat
  name: string
  description: string
}> = [
  {
    id: "classic",
    name: "Side photo",
    description: "Photo along the side, details beside it.",
  },
  {
    id: "banner",
    name: "Header band",
    description: "School name on a color band across the top.",
  },
  {
    id: "split",
    name: "Color panel",
    description: "Color block on top, details in two columns.",
  },
  {
    id: "quiet",
    name: "Quiet",
    description: "White card, thin accent, and a small photo.",
  },
]

export const DEFAULT_LABELS = DEFAULT_LABELS_RAW as IdCardLabels
export const DEFAULT_ID_CARD = DEFAULT_ID_CARD_RAW as IdCardTemplate
export const SAMPLE_ID_CARD_PERSON = SAMPLE_ID_CARD_PERSON_RAW as IdCardPerson

export function normalizeIdCardTemplate(raw: unknown): IdCardTemplate {
  return normalizeIdCardTemplateRaw(raw) as IdCardTemplate
}

export function applyIdCardFormat(current: IdCardTemplate, format: IdCardFormat): IdCardTemplate {
  return applyIdCardFormatRaw(current, format) as IdCardTemplate
}

export function idCardFieldRows(template: IdCardTemplate, person: IdCardPerson): IdCardFieldRow[] {
  return idCardFieldRowsRaw(template, person) as IdCardFieldRow[]
}

export function idCardDownloadFileName(input: {
  scope: "grade" | "section" | "student" | "selected"
  gradeName?: string | null
  sectionName?: string | null
  admissionNumber?: string | null
}): string {
  return idCardDownloadFileNameRaw(input)
}

export function idCardCheckedDownload<
  T extends {
    enrollmentId: string
    admissionNumber?: string | null
    sectionName?: string | null
  },
>(input: {
  gradeId?: string | null
  sectionId?: string | null
  gradeName?: string | null
  rosterFileName?: string | null
  students?: readonly T[] | null
  selectedIds?: Iterable<string> | null
}): {
  query: {
    gradeId?: string
    sectionId?: string
    enrollmentId?: string
    enrollmentIds?: string[]
  } | null
  fileName: string
  selected: T[]
} {
  return idCardCheckedDownloadRaw(input) as {
    query: {
      gradeId?: string
      sectionId?: string
      enrollmentId?: string
      enrollmentIds?: string[]
    } | null
    fileName: string
    selected: T[]
  }
}

export function idCardInitialCheckedIds(
  students: ReadonlyArray<{ enrollmentId?: string | null }> | null | undefined,
  enrollmentId?: string | null,
): string[] {
  return idCardInitialCheckedIdsRaw(students, enrollmentId) as string[]
}

export function canStaffPrintIdCards(
  permissionCodes: Iterable<string> | Set<string> | null | undefined,
): boolean {
  return Boolean(canStaffPrintIdCardsRaw(permissionCodes))
}
