/**
 * Built-in staff leave types. Seeded when staff apply or the categories
 * screen is opened so offices are not stuck with an empty dropdown.
 */

export const DEFAULT_STAFF_LEAVE_CATEGORIES = [
  {
    name: "Casual Leave",
    description: "Short planned personal leave",
    sortOrder: 10,
    daysAllocated: 12,
    isPaid: true,
    allowHalfDay: true,
  },
  {
    name: "Sick Leave",
    description: "Illness or medical rest",
    sortOrder: 20,
    daysAllocated: 12,
    isPaid: true,
    allowHalfDay: true,
  },
  {
    name: "Earned Leave",
    description: "Accrued privilege leave",
    sortOrder: 30,
    daysAllocated: 15,
    isPaid: true,
    allowHalfDay: false,
  },
  {
    name: "Unpaid Leave",
    description: "Leave without pay",
    sortOrder: 40,
    daysAllocated: null,
    isPaid: false,
    allowHalfDay: true,
  },
];

/**
 * @param {import('@prisma/client').PrismaClient} prisma
 * @param {string} tenantId
 */
export async function ensureStaffLeaveCategories(prisma, tenantId) {
  if (!tenantId) return [];

  for (const cat of DEFAULT_STAFF_LEAVE_CATEGORIES) {
    await prisma.leaveCategory.upsert({
      where: {
        uniqueLeaveCategoryPerTenant: {
          tenantId,
          name: cat.name,
          applicantType: "employee",
        },
      },
      create: {
        tenantId,
        name: cat.name,
        description: cat.description,
        applicantType: "employee",
        isActive: true,
        sortOrder: cat.sortOrder,
        daysAllocated: cat.daysAllocated,
        isPaid: cat.isPaid,
        requiresApproval: true,
        allowHalfDay: cat.allowHalfDay ?? true,
      },
      update: {
        applicantType: "employee",
        isActive: true,
      },
    });
  }

  return prisma.leaveCategory.findMany({
    where: {
      tenantId,
      applicantType: "employee",
      isActive: true,
    },
    orderBy: { sortOrder: "asc" },
  });
}

export default {
  DEFAULT_STAFF_LEAVE_CATEGORIES,
  ensureStaffLeaveCategories,
};
