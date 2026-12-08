/**
 * Company-only signed GCS write/read for Learn PDFs under company/learn/.
 */

import { createStorage } from "../../lib/gcs-config.js"

const PREFIX = "company/learn/"
const MAX_BYTES = 150 * 1024 * 1024
const WRITE_TTL_MS = 30 * 60 * 1000
const READ_TTL_MS = 60 * 60 * 1000
const RESUMABLE_AFTER = 8 * 1024 * 1024

export function parsePdfByteSize(size) {
  let bytes = NaN
  if (typeof size === "number") bytes = size
  else if (typeof size === "string" && /^\d+$/.test(size.trim())) bytes = Number(size.trim())
  if (!Number.isSafeInteger(bytes) || bytes < 1 || bytes > MAX_BYTES) return null
  return bytes
}

/** Browser Origin for a resumable session. GCS echoes it on later PUTs. */
export function browserUploadOrigin(origin) {
  if (typeof origin !== "string") return undefined
  const trimmed = origin.trim()
  try {
    const url = new URL(trimmed)
    if (url.protocol !== "http:" && url.protocol !== "https:") return undefined
    if (url.origin !== trimmed) return undefined
    return url.origin
  } catch {
    return undefined
  }
}

export function resumableSessionOptions(bytes, origin) {
  const uploadOrigin = browserUploadOrigin(origin)
  return {
    ...(uploadOrigin ? { origin: uploadOrigin } : {}),
    metadata: {
      contentType: "application/pdf",
      contentLength: bytes,
    },
  }
}

function bucketName() {
  const name = process.env.GCS_BUCKET_NAME
  if (!name) throw new Error("GCS_BUCKET_NAME is not set")
  return name
}

function slugPart(value) {
  return String(value || "book")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48) || "book"
}

export function assertLearnGcsUri(uri) {
  const bucket = bucketName()
  const expected = `gs://${bucket}/${PREFIX}`
  if (!String(uri || "").startsWith(expected)) {
    const err = new Error(`gcsUri must start with ${expected}`)
    err.statusCode = 400
    throw err
  }
  return uri
}

export function objectKeyForBook(book, filename) {
  const stamp = Date.now()
  const safeName = slugPart(String(filename || "full").replace(/\.pdf$/i, ""))
  return [
    PREFIX.replace(/\/$/, ""),
    slugPart(book.board || "cbse"),
    String(book.grade || "0"),
    slugPart(book.subjectCanon || book.subject || "subject"),
    slugPart(book.title || book.id),
    `${safeName}_${stamp}.pdf`,
  ].join("/")
}

export async function createLearnUploadSession({ book, filename, contentType, size, origin }) {
  if (contentType && contentType !== "application/pdf") {
    const err = new Error("Only PDF uploads are allowed.")
    err.statusCode = 400
    throw err
  }
  const bytes = parsePdfByteSize(size)
  if (bytes == null) {
    const err = new Error("PDF must be between 1 byte and 150 MB.")
    err.statusCode = 400
    throw err
  }
  const storage = createStorage()
  const key = objectKeyForBook(book, filename)
  const file = storage.bucket(bucketName()).file(key)
  const gcsUri = `gs://${bucketName()}/${key}`
  const resumable = bytes > RESUMABLE_AFTER

  if (resumable) {
    const [sessionUri] = await file.createResumableUpload(resumableSessionOptions(bytes, origin))
    return {
      uploadUrl: sessionUri,
      gcsUri,
      mode: "resumable",
      headers: { "Content-Type": "application/pdf" },
    }
  }

  const [uploadUrl] = await file.getSignedUrl({
    version: "v4",
    action: "write",
    expires: Date.now() + WRITE_TTL_MS,
    contentType: "application/pdf",
    extensionHeaders: {
      "x-goog-content-length-range": `1,${MAX_BYTES}`,
    },
  })
  return {
    uploadUrl,
    gcsUri,
    mode: "signed",
    headers: {
      "Content-Type": "application/pdf",
      "x-goog-content-length-range": `1,${MAX_BYTES}`,
    },
  }
}

export async function signLearnReadUrl(gcsUri) {
  assertLearnGcsUri(gcsUri)
  const key = gcsUri.replace(/^gs:\/\/[^/]+\//, "")
  const storage = createStorage()
  const [url] = await storage.bucket(bucketName()).file(key).getSignedUrl({
    version: "v4",
    action: "read",
    expires: Date.now() + READ_TTL_MS,
  })
  return url
}
