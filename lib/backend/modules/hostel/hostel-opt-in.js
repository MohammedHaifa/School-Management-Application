/**
 * Hostel opt-in is per enrollment (academic year).
 * Onboarding Hosteler sets the flag; room is allocated later.
 */

export function isHostelerStatus(value) {
  const normalized = String(value || "").trim().toLowerCase();
  return normalized === "hosteler" || normalized === "hostel";
}

/**
 * @param {import("@prisma/client").Prisma.TransactionClient | import("@prisma/client").PrismaClient} db
 */
export async function syncEnrollmentHostelOptIn(db, { tenantId, studentId, optedIn }) {
  if (!tenantId || !studentId) return;

  const activeYear = await db.academicYear.findFirst({
    where: { tenantId, status: "active" },
    select: { id: true },
  });

  const where = {
    tenantId,
    studentId,
    status: "active",
    ...(activeYear?.id ? { academicYearId: activeYear.id } : {}),
  };

  await db.studentEnrollment.updateMany({
    where,
    data: { hostelOptedIn: !!optedIn },
  });

  if (optedIn) return;

  const enrollments = await db.studentEnrollment.findMany({
    where,
    select: { id: true },
  });
  if (!enrollments.length) return;

  await db.studentHostelAllocation.updateMany({
    where: {
      tenantId,
      enrollmentId: { in: enrollments.map((row) => row.id) },
      status: "active",
    },
    data: { status: "inactive", toDate: new Date() },
  });
}
