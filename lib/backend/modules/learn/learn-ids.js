const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** True for a canonical UUID string. Rejects path segments such as ".." . */
export function isUuid(value) {
  return typeof value === "string" && UUID.test(value)
}
