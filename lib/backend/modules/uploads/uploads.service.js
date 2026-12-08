// src/modules/uploads/upload.service.js  (Prisma version)
import { createStorage } from "../../lib/gcs-config.js";
import { prisma } from "../../lib/prisma.js";
import { v4 as uuidv4 } from "uuid";

// Initialize GCS
// Supports both local dev (GCS_SERVICE_ACCOUNT_PATH) and production (GCS_SERVICE_ACCOUNT_JSON)
const storage = createStorage();

const bucketName = process.env.GCS_BUCKET_NAME;
const bucket = storage.bucket(bucketName);

/**
 * Resolve the GCS folder path prefix based on upload context.
 * For company uploads, returns "company". For tenant uploads, returns tenantId.
 */
const resolveGcsPrefix = (uploadFor, tenantId) => {
  if (uploadFor === "company") return "company";
  if (tenantId) return tenantId;
  throw new Error("uploadFor or tenantId is required");
};

/**
 * Resolve the DB tenantId value.
 * For company uploads (no tenant FK), returns null.
 * For tenant uploads, returns the tenantId UUID.
 */
const resolveDbTenantId = (uploadFor, tenantId) => {
  if (uploadFor === "company") return null;
  if (tenantId) return tenantId;
  throw new Error("uploadFor or tenantId is required");
};

/**
 * Generate a signed URL for file upload to Google Cloud Storage.
 */
export const getPresignedUrl = async (uploadFor, tenantId, category, filePath, mimeType) => {
  const fileParts = filePath.split(".");
  const extension = fileParts.pop();
  const filename = fileParts.join(".");
  const timestamp = Date.now();

  const prefix = resolveGcsPrefix(uploadFor, tenantId);
  const fullPath = `${prefix}/${category}/${fileParts.join(".")}_${timestamp}.${extension}`;

  const file = bucket.file(fullPath);

  const [url] = await file.getSignedUrl({
    action: "write",
    expires: Date.now() + 10 * 60 * 1000,
    contentType: mimeType,
  });

  return {
    uploadUrl: url,
    fileUrl: `https://storage.googleapis.com/${bucketName}/${fullPath}`,
  };
};

/**
 * Store file metadata in the database after successful upload.
 */
export const storeFileMetadata = async (
  uploadFor,
  tenantId,
  category,
  entityId,
  documentType,
  gcsUrl
) => {
  return prisma.upload.create({
    data: {
      tenantId: resolveDbTenantId(uploadFor, tenantId),
      entityType: category,
      entityId: entityId,
      documentType: documentType,
      fileUrl: gcsUrl,
    },
  });
};

export const publicFilePrefix = () => `https://storage.googleapis.com/${bucketName}/`;

export async function signReadUrl(fileUrl) {
  if (!fileUrl) return fileUrl;
  const prefix = publicFilePrefix();
  const gcsKey = fileUrl.startsWith(prefix) ? fileUrl.slice(prefix.length) : null;
  if (!gcsKey) return fileUrl;
  try {
    const [readUrl] = await bucket.file(gcsKey).getSignedUrl({
      action: "read",
      expires: Date.now() + 60 * 60 * 1000,
    });
    return readUrl;
  } catch {
    return fileUrl;
  }
}

async function withSignedReadUrl(record) {
  if (!record) return null;
  return { ...record, fileUrl: await signReadUrl(record.fileUrl) };
}

/**
 * Get all files for an entity.
 */
export const getFiles = async (uploadFor, tenantId, category, entityId) => {
  const dbTenantId = resolveDbTenantId(uploadFor, tenantId);
  const files = await prisma.upload.findMany({
    where: { tenantId: dbTenantId, entityType: category, entityId: entityId },
    orderBy: { uploadedAt: "desc" },
  });
  return Promise.all(files.map(withSignedReadUrl));
};

/**
 * Get a specific file by document type.
 */
export const getSpecificFile = async (
  uploadFor,
  tenantId,
  category,
  entityId,
  documentType
) => {
  const dbTenantId = resolveDbTenantId(uploadFor, tenantId);
  const file = await prisma.upload.findFirst({
    where: { tenantId: dbTenantId, entityType: category, entityId: entityId, documentType: documentType },
    orderBy: { uploadedAt: "desc" },
  });
  return withSignedReadUrl(file);
};

/**
 * Delete a file from Google Cloud Storage and remove its record from the database.
 */
export const deleteFile = async (uploadFor, tenantId, category, entityId, fileId, documentType) => {
  const dbTenantId = resolveDbTenantId(uploadFor, tenantId);
  const fileRecord = await prisma.upload.findFirst({
    where: {
      tenantId: dbTenantId,
      entityType: category,
      entityId,
      OR: [
        fileId ? { id: fileId } : undefined,
        documentType ? { documentType } : undefined,
      ].filter(Boolean),
    },
    orderBy: { uploadedAt: "desc" },
    select: { id: true, fileUrl: true },
  });
  if (!fileRecord) throw new Error("File not found");

  const prefix = `https://storage.googleapis.com/${bucketName}/`;
  const gcsKey = fileRecord.fileUrl.startsWith(prefix)
    ? fileRecord.fileUrl.slice(prefix.length)
    : null;

  if (!gcsKey) {
    throw new Error("Stored file URL is invalid");
  }

  await bucket.file(gcsKey).delete();
  await prisma.upload.delete({ where: { id: fileRecord.id } });

  return { success: true };
};