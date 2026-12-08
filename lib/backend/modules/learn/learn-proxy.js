/**
 * 204 and 205 must be forwarded with no body. NextResponse.json throws for
 * those statuses, and the catalog client treats them as success.
 */
export function emptyLearnBody(status) {
  return status === 204 || status === 205
}
