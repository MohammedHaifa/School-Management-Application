/**
 * School transport opt-in is per enrollment (academic year).
 * Onboarding "School Bus" / "School Transport" sets the flag; vehicle/pickup
 * are assigned later on the transport assignment screens.
 */

export function isSchoolTransportMode(value) {
  const normalized = String(value || "").trim().toLowerCase();
  return normalized === "school bus" || normalized === "school transport";
}

/**
 * @param {import("@prisma/client").Prisma.TransactionClient | import("@prisma/client").PrismaClient} db
 */
export async function syncEnrollmentTransportOptIn(db, { tenantId, studentId, optedIn }) {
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
    data: { schoolTransportOptedIn: !!optedIn },
  });

  if (optedIn) return;

  const enrollments = await db.studentEnrollment.findMany({
    where,
    select: { id: true },
  });
  if (!enrollments.length) return;

  await db.studentTransportAssignment.updateMany({
    where: {
      tenantId,
      enrollmentId: { in: enrollments.map((row) => row.id) },
      isActive: true,
    },
    data: { isActive: false },
  });
}
