/**
 * Company catalog reads include draft chapters when a book has a newer draft.
 * Syllabus sync may copy only the live published revision.
 */

export function isPublishedTextbook(book) {
  if (!book || book.status !== "published") return false
  const revision = Number(book.revision)
  return Number.isInteger(revision) && revision >= 1
}

export function liveTextbookChapters(book) {
  if (!isPublishedTextbook(book)) return []
  const revision = Number(book.revision)
  const chapters = Array.isArray(book.chapters) ? book.chapters : []
  return chapters.filter((chapter) => {
    if (!(Number(chapter?.number) > 0)) return false
    if (!String(chapter?.title || "").trim()) return false
    return Number(chapter.revision) === revision
  })
}
