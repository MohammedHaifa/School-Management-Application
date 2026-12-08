import { Guard } from "../../rbac/guards.js";
import { resolveEffectivePermissions } from "../../rbac/engine.js";
import {
  canStaffPrintIdCards,
  idCardBatchMeta,
  idCardEmptyMessage,
  idCardHttpError,
  normalizeIdCardQuery,
  prepareIdCardPhotos,
  sortIdCardPeople,
} from "../../../print/id-card-batch.js";
import {
  buildIdCardSheetPdf,
  loadIdCardContext,
  mapEnrollmentToCardPerson,
} from "./id-card.js";

export async function assertCanPrintIdCards(req) {
  const corporateDenial = await Guard.action(req, "students:read");
  if (corporateDenial) throw corporateDenial;
  const perms = await resolveEffectivePermissions(req.user);
  if (!canStaffPrintIdCards(perms)) {
    throw idCardHttpError("You do not have access to print ID cards.", 403);
  }
}

async function passportPhotoUrls(prisma, tenantId, studentIds) {
  const ids = [...new Set(studentIds.filter(Boolean))];
  const urls = new Map();
  if (!ids.length) return urls;
  const uploads = await prisma.upload.findMany({
    where: {
      tenantId,
      entityType: "students",
      entityId: { in: ids },
      documentType: "passport_photo",
    },
    orderBy: { uploadedAt: "desc" },
    select: { entityId: true, fileUrl: true },
  });
  for (const upload of uploads) {
    if (!upload.fileUrl || urls.has(upload.entityId)) continue;
    urls.set(upload.entityId, upload.fileUrl);
  }
  return urls;
}

async function signCardPhotoUrls(people) {
  const { signReadUrl } = await import("../uploads/uploads.service.js");
  const unique = [...new Set(people.map((person) => person.photoUrl).filter(Boolean))];
  const signed = new Map();
  await Promise.all(
    unique.map(async (url) => {
      try {
        signed.set(url, (await signReadUrl(url)) || url);
      } catch {
        signed.set(url, url);
      }
    }),
  );
  return people.map((person) => {
    if (!person.photoUrl) return person;
    return { ...person, photoUrl: signed.get(person.photoUrl) || person.photoUrl };
  });
}

export async function loadIdCardBatch(tenantId, query) {
  const normalized = normalizeIdCardQuery(query);
  const { prisma } = await import("../../lib/prisma.js");
  const year = await prisma.academicYear.findFirst({
    where: { tenantId, status: "active" },
    select: { id: true },
  });
  if (!year) {
    throw idCardHttpError("No active academic year. Activate a year before printing ID cards.", 400);
  }

  const where = {
    tenantId,
    status: "active",
    academicYearId: year.id,
    student: { deletedAt: null },
  };
  if (normalized.enrollmentId) {
    where.id = normalized.enrollmentId;
  } else {
    where.gradeId = normalized.gradeId;
    if (normalized.sectionId) where.sectionId = normalized.sectionId;
    if (normalized.enrollmentIds.length) where.id = { in: normalized.enrollmentIds };
  }

  const enrollments = await prisma.studentEnrollment.findMany({
    where,
    include: {
      student: true,
      grade: { select: { id: true, gradeName: true, courseId: true } },
      section: { select: { id: true, sectionName: true } },
      academicYear: { select: { name: true } },
    },
  });
  const photos = await passportPhotoUrls(
    prisma,
    tenantId,
    enrollments.map((enrollment) => enrollment.studentId),
  );
  const people = sortIdCardPeople(
    enrollments.map((enrollment) =>
      mapEnrollmentToCardPerson(enrollment, photos.get(enrollment.studentId) || null),
    ),
  );
  if (!people.length) throw idCardHttpError(idCardEmptyMessage(normalized), 400);
  return {
    query: normalized,
    people,
    meta: idCardBatchMeta(people, normalized),
  };
}

export async function buildIdCardDownload(tenantId, query) {
  const { people, meta } = await loadIdCardBatch(tenantId, query);
  const ctx = await loadIdCardContext(tenantId);
  if (!ctx) throw idCardHttpError("Institute not found.", 404);
  const signed = await signCardPhotoUrls(people);
  const prepared = await prepareIdCardPhotos(signed);
  const bytes = await buildIdCardSheetPdf({
    school: ctx.school,
    template: ctx.template,
    people: prepared.people,
  });
  return {
    pdfBase64: Buffer.from(bytes).toString("base64"),
    fileName: meta.fileName,
    missing: prepared.missing,
    failed: prepared.failed,
  };
}
