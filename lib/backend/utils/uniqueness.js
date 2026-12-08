import { digitsOnly, isBlank } from "./format-validation.js";

/** Match the same handset, including a 91 country prefix, without treating a shorter number as the same. */
function samePhoneDigits(left, right) {
  if (!left || !right) return false;
  if (left === right) return true;
  if (left.length >= 10 && right.length >= 10) return left.slice(-10) === right.slice(-10);
  return false;
}

function notDeleted(where = {}) {
  return { ...where, deletedAt: null };
}

export async function findExisting(prisma, model, where, excludeId) {
  return prisma[model].findFirst({
    where: excludeId ? { ...where, id: { not: excludeId } } : where,
    select: { id: true },
  });
}

export async function assertStudentUniqueness(prisma, data, tenantId, excludeId = null) {
  const checks = [
    ["aadhaarNumber", data.aadhaarNumber, "A student with this Aadhaar number already exists."],
    ["pen", data.pen, "A student with this PEN already exists."],
    ["apaarId", data.apaarId, "A student with this APAAR ID already exists."],
    ["admissionNumber", data.admissionNumber, "A student with this admission number already exists."],
  ];

  for (const [field, value, message] of checks) {
    if (isBlank(value)) continue;
    const existing = await findExisting(
      prisma,
      "student",
      notDeleted({ tenantId, [field]: String(value).trim() }),
      excludeId,
    );
    if (existing) throw new Error(message);
  }

  const firstName = data.firstName?.trim();
  const lastName = data.lastName?.trim() || null;
  const dateOfBirth = data.dateOfBirth ? new Date(data.dateOfBirth) : null;
  if (firstName && dateOfBirth && !Number.isNaN(dateOfBirth.getTime())) {
    const existing = await prisma.student.findFirst({
      where: {
        tenantId,
        deletedAt: null,
        firstName: { equals: firstName, mode: "insensitive" },
        ...(lastName
          ? { lastName: { equals: lastName, mode: "insensitive" } }
          : { OR: [{ lastName: null }, { lastName: "" }] }),
        dateOfBirth,
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      select: { id: true },
    });
    if (existing) {
      throw new Error("A student with this name and date of birth already exists.");
    }
  }
}

export async function assertTeacherUniqueness(prisma, data, tenantId, excludeId = null) {
  if (!isBlank(data.email)) {
    const existing = await findExisting(
      prisma,
      "teacher",
      { tenantId, deletedAt: null, email: { equals: String(data.email).trim(), mode: "insensitive" } },
      excludeId,
    );
    if (existing) throw new Error("A staff member with this email already exists.");
  }

  if (!isBlank(data.phone)) {
    const digits = digitsOnly(data.phone);
    if (digits.length >= 10) {
      const candidates = await prisma.teacher.findMany({
        where: {
          tenantId,
          deletedAt: null,
          phone: { not: null },
          ...(excludeId ? { id: { not: excludeId } } : {}),
        },
        select: { id: true, phone: true },
      });
      const clash = candidates.find((row) => samePhoneDigits(digitsOnly(row.phone), digits));
      if (clash) throw new Error("A staff member with this phone number already exists.");
    }
  }

  if (!isBlank(data.governmentIdNumber)) {
    const existing = await findExisting(
      prisma,
      "teacher",
      { tenantId, deletedAt: null, governmentIdNumber: String(data.governmentIdNumber).trim() },
      excludeId,
    );
    if (existing) throw new Error("A staff member with this ID number already exists.");
  }
}

export async function assertUserUniqueness(prisma, data, tenantId, excludeId = null) {
  if (!isBlank(data.email)) {
    const existing = await findExisting(
      prisma,
      "user",
      { tenantId: tenantId ?? null, deletedAt: null, email: { equals: String(data.email).trim(), mode: "insensitive" } },
      excludeId,
    );
    if (existing) throw new Error("A user with this email already exists.");
  }

  if (!isBlank(data.phone)) {
    const existing = await findExisting(
      prisma,
      "user",
      { tenantId: tenantId ?? null, deletedAt: null, phone: String(data.phone).trim() },
      excludeId,
    );
    if (existing) throw new Error("A user with this phone number already exists.");
  }
}

export async function assertNamedEntityUniqueness(prisma, model, name, tenantId, excludeId, label) {
  if (isBlank(name)) return;
  const existing = await findExisting(
    prisma,
    model,
    { tenantId, name: { equals: String(name).trim(), mode: "insensitive" } },
    excludeId,
  );
  if (existing) throw new Error(`A ${label} named "${String(name).trim()}" already exists.`);
}

export function uniqueConstraintMessage(error, fallback) {
  const target = error?.meta?.target;
  const fields = Array.isArray(target) ? target.join(" ") : String(target || "");
  if (/aadhaar/i.test(fields)) return "A student with this Aadhaar number already exists.";
  if (/pen/i.test(fields)) return "A student with this PEN already exists.";
  if (/apaar/i.test(fields)) return "A student with this APAAR ID already exists.";
  if (/admission/i.test(fields)) return "A student with this admission number already exists.";
  if (/phone/i.test(fields)) return "This phone number is already in use.";
  if (/email/i.test(fields)) return "This email address is already in use.";
  return fallback || "A record with these details already exists.";
}
