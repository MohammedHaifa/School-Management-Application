export const PARENT_INVITE_TTL_MS: number
export const PARENT_INVITE_CHUNK_SIZE: number
export const PARENT_INVITE_MAX_IDS: number

export type ParentInviteBucket = "registered" | "live_link" | "no_phone" | "invalid_phone" | "sms"
export type ParentInviteAction =
  | "skip_registered"
  | "skip_live"
  | "resend"
  | "link_existing"
  | "issue_link"
  | "issue_sms"
  | "invalid_phone"

export interface InvitePlanParent {
  id: string
  fullName?: string
  phone?: string | null
  email?: string | null
  isRegistered?: boolean
  registrationToken?: string | null
  registrationTokenExp?: string | Date | null
}

export function classifyParentInvite(parent: InvitePlanParent, now?: Date): ParentInviteBucket
export type ParentStatusLabel = "Registered" | "Pending Invite" | "Not invited"
export function parentStatusLabel(
  parent: {
    isRegistered?: boolean
    registrationToken?: string | null
    registrationTokenExp?: string | Date | null
    phone?: string | null
  },
  now?: Date,
): ParentStatusLabel
export function parentInviteAction(
  parent: InvitePlanParent,
  now?: Date,
  mode?: "invite" | "retry",
): ParentInviteAction
export function planParentInvites<T extends InvitePlanParent>(
  parents: T[],
  now?: Date,
): {
  sms: T[]
  noPhone: T[]
  invalidPhone: T[]
  registered: T[]
  liveLink: T[]
}
export function chunkIds(ids: string[], size?: number): string[][]
export function parentInviteScope(input?: {
  sectionId?: string
  gradeId?: string
  courseId?: string
  gradeName?: string
  sectionName?: string
  courseName?: string
}): { label: string; wholeSchool: boolean; description: string }
export function parentInviteLinksCsv(
  links: Array<{
    parentName?: string
    phone?: string
    email?: string
    inviteLink?: string
    status?: string
  }>,
): string
