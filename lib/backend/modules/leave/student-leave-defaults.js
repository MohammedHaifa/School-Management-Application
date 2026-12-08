/**
 * Built-in student leave types (not staff/employee categories).
 * Seeded per tenant when parents (or staff) need student leave options.
 * Existing rows are not overwritten beyond staying active.
 */

export const DEFAULT_STUDENT_LEAVE_CATEGORIES = [
  {
    name: "Sick Leave",
    description: "Illness or medical rest",
    sortOrder: 10,
    studentApprovalMode: "section_incharge",
    allowHalfDay: true,
  },
  {
    name: "Personal / Family",
    description: "Family event or personal reason",
    sortOrder: 20,
    studentApprovalMode: "section_incharge",
    allowHalfDay: true,
  },
  {
    name: "Medical Appointment",
    description: "Doctor, dental, or hospital appointment",
    sortOrder: 30,
    studentApprovalMode: "section_incharge",
    allowHalfDay: true,
  },
  {
    name: "Emergency",
    description: "Urgent unforeseen absence",
    sortOrder: 40,
    studentApprovalMode: "section_incharge_then_admin",
    allowHalfDay: false,
  },
  {
    name: "Other",
    description: "Other student leave (reason required)",
    sortOrder: 50,
    studentApprovalMode: "admin",
    allowHalfDay: true,
  },
];

/**
 * Ensure default student leave categories exist for a tenant.
 * Does not create employee/staff leave types.
 *
 * @param {import('@prisma/client').PrismaClient} prisma
 * @param {string} tenantId
 */
export async function ensureStudentLeaveCategories(prisma, tenantId) {
  if (!tenantId) return [];

  for (const cat of DEFAULT_STUDENT_LEAVE_CATEGORIES) {
    await prisma.leaveCategory.upsert({
      where: {
        uniqueLeaveCategoryPerTenant: {
          tenantId,
          name: cat.name,
          applicantType: "student",
        },
      },
      create: {
        tenantId,
        name: cat.name,
        description: cat.description,
        applicantType: "student",
        isActive: true,
        sortOrder: cat.sortOrder,
        studentApprovalMode: cat.studentApprovalMode,
        allowHalfDay: cat.allowHalfDay ?? true,
        // Student leave is not balance-driven like employee leave
        isPaid: false,
        requiresApproval: cat.studentApprovalMode !== "none",
        daysAllocated: null,
      },
      update: {
        // Keep admin renames/edits; only ensure type stays student + usable
        applicantType: "student",
        isActive: true,
      },
    });
  }

  return prisma.leaveCategory.findMany({
    where: {
      tenantId,
      applicantType: "student",
      isActive: true,
    },
    orderBy: { sortOrder: "asc" },
  });
}

export default {
  DEFAULT_STUDENT_LEAVE_CATEGORIES,
  ensureStudentLeaveCategories,
};
