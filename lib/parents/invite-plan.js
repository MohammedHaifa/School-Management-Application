import { toSmsAddress } from "../backend/modules/communication/providers/phone.js"

/** Registration links stay valid for 72 hours, matching the single-parent invite. */
export const PARENT_INVITE_TTL_MS = 72 * 60 * 60 * 1000

/** One request stays small enough to finish SMS before the HTTP call times out. */
export const PARENT_INVITE_CHUNK_SIZE = 40

export const PARENT_INVITE_MAX_IDS = 50

function phoneText(phone) {
  return typeof phone === "string" ? phone.trim() : ""
}

function tokenIsLive(parent, now) {
  if (!parent?.registrationTokenExp) return false
  const expires = new Date(parent.registrationTokenExp).getTime()
  if (!Number.isFinite(expires) || expires <= now.getTime()) return false
  // The parent list omits the secret token. An explicit empty token means there is no link.
  if (Object.prototype.hasOwnProperty.call(parent, "registrationToken")) {
    return typeof parent.registrationToken === "string" && parent.registrationToken.trim().length > 0
  }
  return true
}

/**
 * One bucket per parent. A live link wins over a missing phone so a second
 * click does not replace a link the parent may already have.
 */
export function classifyParentInvite(parent, now = new Date()) {
  if (parent?.isRegistered) return "registered"
  if (tokenIsLive(parent, now)) return "live_link"
  if (!phoneText(parent?.phone)) return "no_phone"
  if (!toSmsAddress(parent.phone)) return "invalid_phone"
  return "sms"
}

/** Parents-page badge. Only a still-valid link is pending; otherwise the parent was not invited. */
export function parentStatusLabel(parent, now = new Date()) {
  const bucket = classifyParentInvite(parent, now)
  if (bucket === "registered") return "Registered"
  if (bucket === "live_link") return "Pending Invite"
  return "Not invited"
}

/**
 * What the bulk sender should do.
 * `invite` leaves a live link untouched.
 * `retry` sends the same link again. A phone that cannot receive SMS still returns that link.
 */
export function parentInviteAction(parent, now = new Date(), mode = "invite") {
  const bucket = classifyParentInvite(parent, now)
  if (bucket === "registered") return "skip_registered"
  if (bucket === "live_link") {
    if (mode === "retry") {
      if (!phoneText(parent?.phone) || !toSmsAddress(parent.phone)) return "link_existing"
      return "resend"
    }
    return "skip_live"
  }
  if (bucket === "no_phone") return "issue_link"
  if (bucket === "invalid_phone") return "invalid_phone"
  return "issue_sms"
}

export function planParentInvites(parents, now = new Date()) {
  const seen = new Set()
  const plan = { sms: [], noPhone: [], invalidPhone: [], registered: [], liveLink: [] }
  for (const parent of parents || []) {
    if (!parent?.id || seen.has(parent.id)) continue
    seen.add(parent.id)
    const bucket = classifyParentInvite(parent, now)
    if (bucket === "sms") plan.sms.push(parent)
    else if (bucket === "no_phone") plan.noPhone.push(parent)
    else if (bucket === "invalid_phone") plan.invalidPhone.push(parent)
    else if (bucket === "registered") plan.registered.push(parent)
    else plan.liveLink.push(parent)
  }
  return plan
}

export function chunkIds(ids, size = PARENT_INVITE_CHUNK_SIZE) {
  const chunks = []
  const list = Array.isArray(ids) ? ids : []
  const step = size > 0 ? size : PARENT_INVITE_CHUNK_SIZE
  for (let index = 0; index < list.length; index += step) {
    chunks.push(list.slice(index, index + step))
  }
  return chunks
}

export function parentInviteScope({
  sectionId,
  gradeId,
  courseId,
  gradeName,
  sectionName,
  courseName,
} = {}) {
  if (sectionId) {
    const label = [gradeName, sectionName].filter(Boolean).join(" · ") || "This section"
    return {
      label,
      wholeSchool: false,
      description: `${label}. One text per parent. A parent with two children in this section is included once.`,
    }
  }
  if (gradeId) {
    const label = gradeName || "This grade"
    return {
      label,
      wholeSchool: false,
      description: `${label}. One text per parent. A parent with two children in this grade is included once.`,
    }
  }
  if (courseId) {
    const label = courseName || "This course"
    return {
      label,
      wholeSchool: false,
      description: `${label}. One text per parent. A parent with two children in this course is included once.`,
    }
  }
  return {
    label: "The whole school",
    wholeSchool: true,
    description: "The whole school. One text per parent. A parent with two children is included once.",
  }
}

function csvCell(value) {
  const text = String(value ?? "")
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`
  return text
}

export function parentInviteLinksCsv(links) {
  const header = "parent,phone,email,link,status"
  const lines = (links || []).map((link) =>
    [link.parentName, link.phone || "", link.email || "", link.inviteLink || "", link.status || ""].map(csvCell).join(","),
  )
  return [header, ...lines].join("\n")
}
