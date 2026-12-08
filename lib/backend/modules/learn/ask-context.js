/**
 * History and scope sent from a school chat to Learn.
 * School ZAI rows share zai_messages. Only academics answers are forwarded.
 * The current question is omitted: it is posted as `question`, and a user
 * row with no following academics answer is not a prior turn.
 */

const MAX_HISTORY_MESSAGES = 12

function timeOf(message, index) {
  const value = message?.createdAt
  if (value instanceof Date) return value.getTime()
  if (typeof value === "number" && Number.isFinite(value)) return value
  const parsed = typeof value === "string" ? Date.parse(value) : NaN
  return Number.isFinite(parsed) ? parsed : index
}

function orderedMessages(messages) {
  return (Array.isArray(messages) ? messages : [])
    .map((message, index) => ({ message, index }))
    .sort((a, b) => timeOf(a.message, a.index) - timeOf(b.message, b.index) || a.index - b.index)
    .map((row) => row.message)
}

export function isAcademicsAssistant(message) {
  const used = message?.queryUsed
  return (
    message?.role === "assistant" &&
    used &&
    typeof used === "object" &&
    !Array.isArray(used) &&
    used.surface === "academics"
  )
}

function copyObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null
  return { ...value }
}

export function academicsScope(messages) {
  const ordered = orderedMessages(messages)
  for (let i = ordered.length - 1; i >= 0; i--) {
    if (!isAcademicsAssistant(ordered[i])) continue
    const used = ordered[i].queryUsed
    return {
      learnScope: copyObject(used.learnScope) || {},
      learnPending: copyObject(used._learnPending),
    }
  }
  return { learnScope: {}, learnPending: null }
}

export function academicsTurns(messages) {
  const ordered = orderedMessages(messages)
  const turns = []
  for (let i = 0; i < ordered.length; i++) {
    const message = ordered[i]
    if (!isAcademicsAssistant(message)) continue
    const previous = ordered[i - 1]
    if (previous?.role === "user") {
      turns.push({ role: "user", content: String(previous.content || "") })
    }
    turns.push({ role: "assistant", content: String(message.content || "") })
  }
  return turns.slice(-MAX_HISTORY_MESSAGES)
}

/**
 * @param {Set<string> | null | undefined} allowed null means every student in the tenant
 * @param {string | undefined} studentId
 */
export function studentIdOutsideScope(allowed, studentId) {
  if (!studentId) return false
  if (allowed == null) return false
  return !allowed.has(studentId)
}
