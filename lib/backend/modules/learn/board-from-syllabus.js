/**
 * Map a company PlatformSyllabus name to the Learn board slug (e.g. CBSE → cbse).
 */
export function boardSlugFromSyllabusName(name) {
  const slug = String(name || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return slug || null
}

export function gradeNumberFromName(name) {
  const digits = String(name || "").match(/\b(\d{1,2})\b/)
  if (!digits) return null
  const n = Number(digits[1])
  if (n >= 7 && n <= 12) return n
  return null
}
