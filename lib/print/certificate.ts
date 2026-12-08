export const CERTIFICATE_TOKENS = [
  { key: "studentName", label: "Student name" },
  { key: "admissionNumber", label: "Admission no." },
  { key: "grade", label: "Grade" },
  { key: "section", label: "Section" },
  { key: "dateOfBirth", label: "Date of birth" },
  { key: "gender", label: "Gender" },
  { key: "fatherName", label: "Father" },
  { key: "motherName", label: "Mother" },
  { key: "guardianName", label: "Guardian" },
  { key: "academicYear", label: "Academic year" },
  { key: "issueDate", label: "Issue date" },
  { key: "schoolName", label: "School name" },
] as const

export type CertificateTokenKey = (typeof CERTIFICATE_TOKENS)[number]["key"]

export type CertificateTokenValues = Partial<Record<CertificateTokenKey, string | null | undefined>>

export interface CertificateType {
  id: string
  tenantId: string
  name: string
  title: string
  content: string
  signatures: string[]
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface CertificateTypeInput {
  name: string
  title: string
  content: string
  signatures: string[]
  isActive?: boolean
}

export const SAMPLE_CERTIFICATE_TOKENS: Record<CertificateTokenKey, string> = {
  studentName: "Aanya Sharma",
  admissionNumber: "EDZ-2024-0142",
  grade: "8",
  section: "A",
  dateOfBirth: "12 Apr 2012",
  gender: "Female",
  fatherName: "Rohit Sharma",
  motherName: "Neha Sharma",
  guardianName: "Rohit Sharma",
  academicYear: "2025-26",
  issueDate: "24 Aug 2026",
  schoolName: "EduX Public School",
}

export const STARTER_CERTIFICATE_TEMPLATES: Array<
  Omit<CertificateTypeInput, "isActive"> & { id: string }
> = [
  {
    id: "bonafide",
    name: "Bonafide certificate",
    title: "Bonafide Certificate",
    content:
      "This is to certify that {{studentName}}, Admission No. {{admissionNumber}}, is a bonafide student of {{schoolName}}, studying in Grade {{grade}} – Section {{section}} during the academic year {{academicYear}}.\n\nThis certificate is issued on {{issueDate}} at the request of the student / parent for official purposes.",
    signatures: ["Class teacher", "Principal"],
  },
  {
    id: "character",
    name: "Character certificate",
    title: "Character Certificate",
    content:
      "This is to certify that {{studentName}}, Admission No. {{admissionNumber}}, son/daughter of {{fatherName}}, was a student of this institution in Grade {{grade}} – Section {{section}}.\n\nTo the best of our knowledge, the student’s conduct and character have been good during the period of study.",
    signatures: ["Principal"],
  },
  {
    id: "tc",
    name: "Transfer certificate",
    title: "Transfer Certificate",
    content:
      "This is to certify that {{studentName}}, Admission No. {{admissionNumber}}, Date of birth {{dateOfBirth}}, son/daughter of {{fatherName}} and {{motherName}}, was studying in Grade {{grade}} – Section {{section}}.\n\nThe student is leaving the school on {{issueDate}}. All school dues have been cleared as on the date of issue.",
    signatures: ["Office", "Principal", "Parent"],
  },
  {
    id: "fee",
    name: "Fee paid certificate",
    title: "Fee Paid Certificate",
    content:
      "This is to certify that {{studentName}}, Admission No. {{admissionNumber}}, of Grade {{grade}} – Section {{section}} has paid the school fees for the academic year {{academicYear}} as per the records of this office.\n\nIssued on {{issueDate}}.",
    signatures: ["Accountant", "Principal"],
  },
]

export function normalizeSignatures(raw: unknown): string[] {
  const list = Array.isArray(raw) ? raw : []
  return list
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean)
    .slice(0, 6)
    .map((item) => item.slice(0, 40))
}

export function fillCertificateTemplate(
  template: string,
  tokens: CertificateTokenValues | null | undefined,
): string {
  if (!tokens) return String(template || "")
  return String(template || "").replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key: string) => {
    if (!Object.prototype.hasOwnProperty.call(tokens, key)) return match
    const value = tokens[key as CertificateTokenKey]
    if (value == null || String(value).trim() === "") return "—"
    return String(value)
  })
}

export function studentDisplayName(student: {
  firstName?: string | null
  middleName?: string | null
  lastName?: string | null
}): string {
  return [student.firstName, student.middleName, student.lastName].filter(Boolean).join(" ").trim()
}

export function tokensFromStudent(input: {
  firstName?: string | null
  middleName?: string | null
  lastName?: string | null
  admissionNumber?: string | null
  dateOfBirth?: string | Date | null
  gender?: string | null
  fatherName?: string | null
  motherName?: string | null
  guardianName?: string | null
  gradeName?: string | null
  sectionName?: string | null
  academicYear?: string | null
  schoolName?: string | null
  issueDate?: string | null
}): Record<CertificateTokenKey, string> {
  return {
    studentName: studentDisplayName(input) || "—",
    admissionNumber: input.admissionNumber?.trim() || "—",
    grade: input.gradeName?.trim() || "—",
    section: input.sectionName?.trim() || "—",
    dateOfBirth: formatCertificateDate(input.dateOfBirth),
    gender: input.gender?.trim() || "—",
    fatherName: input.fatherName?.trim() || "—",
    motherName: input.motherName?.trim() || "—",
    guardianName: input.guardianName?.trim() || "—",
    academicYear: input.academicYear?.trim() || "—",
    issueDate: input.issueDate?.trim() || formatCertificateDate(new Date()),
    schoolName: input.schoolName?.trim() || "—",
  }
}

export function formatCertificateDate(value: string | Date | null | undefined): string {
  if (!value) return "—"
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}
