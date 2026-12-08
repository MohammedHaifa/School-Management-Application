import { prisma } from "../../lib/prisma.js";
import bcrypt from "bcryptjs";
import { computeFeeTotals, computeBalance, findNextDueDate } from "../fees/fee-totals.js";
import { requireValidEmail, requireValidPassword, requireValidPhone } from "../../utils/format-validation.js";
import {
  PARENT_INVITE_MAX_IDS,
  PARENT_INVITE_TTL_MS,
  parentInviteAction,
} from "../../../parents/invite-plan.js";
import { createRegistrationToken } from "../communication/admin-invite-sms.js";

// Mapper for Parent output
function mapParentOut(row) {
  if (!row) return null;
  return {
    id: row.id,
    tenantId: row.tenantId,
    userId: row.userId,
    fullName: row.fullName,
    phone: row.phone,
    email: row.email,
    relation: row.relation,
    aadhaarNumber: row.aadhaarNumber,
    occupation: row.occupation,
    isRegistered: row.isRegistered,
    registrationTokenExp: row.registrationTokenExp,
    status: row.status,
    students: row.students
      ? row.students.map((sp) => {
          const student = sp.student;
          // Prefer active academic year enrollment, else most recent active enrollment
          const enrollments = student.enrollments || [];
          const currentEnrollment =
            enrollments.find((e) => e.academicYear?.status === "active") ||
            enrollments[0] ||
            null;
          const gradeId =
            currentEnrollment?.gradeId ||
            currentEnrollment?.grade?.id ||
            student.gradeId ||
            student.grade?.id ||
            null;
          const sectionId =
            currentEnrollment?.sectionId ||
            currentEnrollment?.section?.id ||
            student.sectionId ||
            student.section?.id ||
            null;
          const courseId =
            currentEnrollment?.grade?.courseId ||
            student.grade?.courseId ||
            null;

          return {
            id: student.id,
            firstName: student.firstName,
            lastName: student.lastName,
            admissionNumber: student.admissionNumber,
            courseId,
            gradeId,
            sectionId,
            gradeName:
              currentEnrollment?.grade?.gradeName || student.grade?.gradeName,
            sectionName:
              currentEnrollment?.section?.sectionName || student.section?.sectionName,
            isPrimary: sp.isPrimary,
            enrollmentId: currentEnrollment?.id || null,
            academicYearLabel: currentEnrollment?.academicYear?.name || null,
          };
        })
      : [],
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

// Mapper for invite token response (public)
function mapInviteOut(row) {
  if (!row) return null;

  // Determine which mandatory fields are missing for registration
  const missingFields = [];
  if (!row.email) missingFields.push("email");
  if (!row.phone) missingFields.push("phone");

  return {
    fullName: row.fullName,
    phone: row.phone || "",
    email: row.email || "",
    relation: row.relation,
    missingFields,
  };
}

function inviteLinkFor(base, token) {
  const url = new URL("/parent-register", `${base}/`);
  url.searchParams.set("token", token);
  return url.toString();
}

async function mapPool(items, limit, fn) {
  const results = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await fn(items[index]);
    }
  });
  await Promise.all(workers);
  return results;
}

/**
 * Issue or reuse a registration link, then SMS when the action asks for it.
 * A failed first SMS rolls the token back so the parent stays eligible.
 * A retry of an existing link keeps that link even when SMS fails.
 */
async function deliverParentInvite(parent, action, context) {
  const previous = {
    registrationToken: parent.registrationToken,
    registrationTokenExp: parent.registrationTokenExp,
  };
  let token = parent.registrationToken;
  let issued = false;
  try {
    if (action === "issue_sms" || action === "issue_link") {
      token = context.createToken();
      await prisma.parent.update({
        where: { id: parent.id, tenantId: context.tenantId },
        data: {
          registrationToken: token,
          registrationTokenExp: context.tokenExp,
        },
      });
      issued = true;
    }
    const inviteLink = inviteLinkFor(context.base, token);
    if (action === "issue_link" || action === "link_existing") {
      return {
        outcome: "link",
        parentId: parent.id,
        parentName: parent.fullName,
        phone: parent.phone || "",
        email: parent.email || "",
        inviteLink,
      };
    }
    const sms = await context.sendSms({
      phone: parent.phone,
      fullName: parent.fullName,
      inviteLink,
      expiresInDays: 3,
      tenantId: context.tenantId,
      schoolName: context.schoolName,
    });
    if (sms && (sms.status === "sent" || sms.status === "delivered")) {
      return {
        outcome: "sent",
        parentId: parent.id,
        parentName: parent.fullName,
        phone: parent.phone || "",
        email: parent.email || "",
        inviteLink,
        dryRun: Boolean(sms.dryRun),
      };
    }
    if (issued) {
      await prisma.parent.update({
        where: { id: parent.id, tenantId: context.tenantId },
        data: previous,
      });
    }
    return {
      outcome: "failed",
      parentId: parent.id,
      parentName: parent.fullName,
      phone: parent.phone || "",
      email: parent.email || "",
      inviteLink: issued ? "" : inviteLink,
      reason: sms?.reason || "SMS failed",
    };
  } catch (error) {
    if (issued) {
      try {
        await prisma.parent.update({
          where: { id: parent.id, tenantId: context.tenantId },
          data: previous,
        });
      } catch {
        // The new link may still be stored. The next invite leaves a live link alone.
      }
    }
    return {
      outcome: "failed",
      parentId: parent.id,
      parentName: parent.fullName,
      reason: error?.message || "Invite failed",
    };
  }
}

export default {
  // ─── Admin: Send invitation ────────────────────────────────────────────────
  async sendInvite(parentId, tenantId, { headers } = {}) {
    const parent = await prisma.parent.findUnique({
      where: { id: parentId, tenantId },
    });

    if (!parent) {
      throw new Error("Parent not found.");
    }

    if (parent.isRegistered) {
      throw new Error("Parent is already registered.");
    }

    const token = createRegistrationToken();

    const tokenExp = new Date(Date.now() + PARENT_INVITE_TTL_MS);

    await prisma.parent.update({
      where: { id: parentId, tenantId },
      data: {
        registrationToken: token,
        registrationTokenExp: tokenExp,
      },
    });

    const { buildAppUrl } = await import("../../utils/app-base-url.js");
    const inviteLink = await buildAppUrl(
      "/parent-register",
      { token },
      { headers, tenantId },
    );

    const { sendRegistrationLinkSms } = await import(
      "../communication/registration-invite-sms.js"
    );
    const sms = await sendRegistrationLinkSms({
      phone: parent.phone,
      fullName: parent.fullName,
      inviteLink,
      expiresInDays: 3,
      tenantId,
    });

    return {
      parentId: parent.id,
      parentName: parent.fullName,
      phone: parent.phone,
      email: parent.email,
      token,
      tokenExpiresAt: tokenExp,
      inviteLink,
      sms,
    };
  },

  // ─── Admin: Send invitations to many parents ────────────────────────────────
  async sendInvites(parentIds, tenantId, { headers, mode } = {}) {
    if (!tenantId) {
      throw new Error("School context is required.");
    }
    if (!Array.isArray(parentIds)) {
      throw new Error("Choose at least one parent.");
    }
    const unique = [
      ...new Set(
        parentIds
          .filter((id) => typeof id === "string")
          .map((id) => id.trim())
          .filter(Boolean),
      ),
    ];
    if (unique.length === 0) {
      throw new Error("Choose at least one parent.");
    }
    if (unique.length > PARENT_INVITE_MAX_IDS) {
      throw new Error(`Send at most ${PARENT_INVITE_MAX_IDS} parents at a time.`);
    }

    const inviteMode = mode === "retry" ? "retry" : "invite";
    const now = new Date();
    const parents = await prisma.parent.findMany({
      where: { tenantId, id: { in: unique }, deletedAt: null },
      select: {
        id: true,
        fullName: true,
        phone: true,
        email: true,
        isRegistered: true,
        registrationToken: true,
        registrationTokenExp: true,
      },
    });
    const byId = new Map(parents.map((parent) => [parent.id, parent]));

    let skippedLive = 0;
    let skippedRegistered = 0;
    const skipped = [];
    const failed = [];
    const jobs = [];
    for (const id of unique) {
      const parent = byId.get(id);
      if (!parent) {
        failed.push({
          parentId: id,
          parentName: "Parent",
          reason: "Parent not found.",
        });
        continue;
      }
      const action = parentInviteAction(parent, now, inviteMode);
      if (action === "skip_registered") {
        skippedRegistered += 1;
        skipped.push({
          parentId: parent.id,
          parentName: parent.fullName,
          reason: "registered",
        });
        continue;
      }
      if (action === "skip_live") {
        skippedLive += 1;
        skipped.push({
          parentId: parent.id,
          parentName: parent.fullName,
          reason: "live_link",
        });
        continue;
      }
      if (action === "invalid_phone") {
        failed.push({
          parentId: parent.id,
          parentName: parent.fullName,
          reason: "Phone number is not valid for SMS.",
        });
        continue;
      }
      jobs.push({ parent, action });
    }

    let delivered = [];
    if (jobs.length > 0) {
      const [{ resolveAppBaseUrl }, { sendRegistrationLinkSms }] = await Promise.all([
        import("../../utils/app-base-url.js"),
        import("../communication/registration-invite-sms.js"),
      ]);
      const base = await resolveAppBaseUrl({ headers, tenantId });
      let schoolName = "";
      try {
        const tenant = await prisma.tenant.findUnique({
          where: { id: tenantId },
          select: { schoolName: true },
        });
        schoolName = tenant?.schoolName || "";
      } catch {
        schoolName = "";
      }
      const context = {
        tenantId,
        base,
        schoolName,
        tokenExp: new Date(now.getTime() + PARENT_INVITE_TTL_MS),
        sendSms: sendRegistrationLinkSms,
        createToken: createRegistrationToken,
      };
      delivered = await mapPool(jobs, 5, (job) =>
        deliverParentInvite(job.parent, job.action, context),
      );
    }

    let sent = 0;
    let dryRunSends = 0;
    const links = [];
    for (const item of delivered) {
      if (item.outcome === "sent" || item.outcome === "link") {
        if (item.outcome === "sent") {
          sent += 1;
          if (item.dryRun) dryRunSends += 1;
        }
        links.push({
          parentId: item.parentId,
          parentName: item.parentName,
          phone: item.phone || "",
          email: item.email || "",
          inviteLink: item.inviteLink,
          status: item.outcome === "sent"
            ? (item.dryRun ? "Logged (dry-run)" : "SMS sent")
            : "Link only",
        });
      } else {
        failed.push({
          parentId: item.parentId,
          parentName: item.parentName,
          phone: item.phone || "",
          email: item.email || "",
          inviteLink: item.inviteLink || "",
          reason: item.reason || "Invite failed",
        });
      }
    }

    return {
      sent,
      dryRun: sent > 0 && dryRunSends === sent,
      failed,
      links,
      skipped,
      skippedLive,
      skippedRegistered,
    };
  },

  // ─── Public: Validate invite token ──────────────────────────────────────────
  async validateInviteToken(token) {
    if (!token) {
      throw new Error("Token is required.");
    }

    const parent = await prisma.parent.findFirst({
      where: { registrationToken: token },
    });

    if (!parent) {
      throw new Error("Invalid or expired registration link.");
    }

    if (parent.isRegistered) {
      throw new Error("This parent has already registered.");
    }

    if (
      parent.registrationTokenExp &&
      new Date() > parent.registrationTokenExp
    ) {
      throw new Error("Registration link has expired. Please request a new one.");
    }

    return mapInviteOut(parent);
  },

  // ─── Public: Complete registration ──────────────────────────────────────────
  async registerParent({ token, email, phone, password }) {
    if (!token) {
      throw new Error("Registration token is required.");
    }
    requireValidPassword(password);

    const parent = await prisma.parent.findFirst({
      where: { registrationToken: token },
    });

    if (!parent) {
      throw new Error("Invalid or expired registration link.");
    }

    if (parent.isRegistered) {
      throw new Error("This parent has already registered.");
    }

    if (
      parent.registrationTokenExp &&
      new Date() > parent.registrationTokenExp
    ) {
      throw new Error("Registration link has expired. Please request a new one.");
    }

    // Use provided email or fall back to the email on the parent record
    const userEmail = email || parent.email;
    requireValidEmail(userEmail);
    const userPhone = phone || parent.phone;
    requireValidPhone(userPhone);

    // Check if a user with this email already exists for this tenant
    const existingUser = await prisma.user.findFirst({
      where: {
        tenantId: parent.tenantId,
        email: userEmail,
      },
    });

    if (existingUser) {
      throw new Error("An account with this email already exists.");
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // Create the user and link to parent in a transaction
    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          tenantId: parent.tenantId,
          fullName: parent.fullName,
          email: userEmail,
          phone: userPhone,
          password: hashedPassword,
          isFirstLogin: false,
        },
      });

      // Assign the "Parent" role — required so login lands on the parent portal.
      const parentRole = await tx.role.findFirst({
        where: { tenantId: parent.tenantId, roleName: { equals: "Parent", mode: "insensitive" } },
        select: { id: true },
      });
      if (!parentRole) {
        throw new Error("The Parent role is not set up for this school. Ask an administrator.");
      }
      await tx.userRole.create({
        data: {
          userId: user.id,
          roleId: parentRole.id,
          tenantId: parent.tenantId,
        },
      });

      // Also update the parent record with any newly provided details
      const parentUpdateData = {
        userId: user.id,
        isRegistered: true,
        registrationToken: null,
        registrationTokenExp: null,
      };
      if (email && !parent.email) {
        parentUpdateData.email = email;
      }
      if (phone && !parent.phone) {
        parentUpdateData.phone = phone;
      }

      const updatedParent = await tx.parent.update({
        where: { id: parent.id, tenantId: parent.tenantId },
        data: parentUpdateData,
        include: {
          students: {
            include: {
              student: {
                include: {
                  grade: true,
                  section: true,
                },
              },
            },
          },
        },
      });

      return { user, parent: updatedParent };
    });

    return {
      message: "Registration successful. Please sign in with your email and password.",
      email: userEmail,
      parent: mapParentOut(result.parent),
    };
  },

  // ─── Parent: Get own profile (by userId) with children ─────────────────────
  async getMyProfile(userId, tenantId) {
    const parent = await prisma.parent.findFirst({
      where: { userId, tenantId, deletedAt: null },
      include: {
        students: {
          include: {
            student: {
              include: {
                grade: true,
                section: true,
                enrollments: {
                  where: { tenantId, status: "active" },
                  include: {
                    grade: { select: { gradeName: true } },
                    section: { select: { sectionName: true } },
                    academicYear: { select: { id: true, name: true, status: true } },
                  },
                  orderBy: { joinedAt: "desc" },
                },
              },
            },
          },
        },
      },
    });

    return mapParentOut(parent);
  },

  // ─── Parent: Get store orders for own children ──────────────────────────
  async getMyChildrenStoreOrders(userId, tenantId) {
    const parent = await prisma.parent.findFirst({
      where: { userId, tenantId, deletedAt: null },
      include: {
        students: {
          include: {
            student: {
              include: {
                enrollments: {
                  where: { tenantId, status: "active" },
                  select: { id: true },
                },
              },
            },
          },
        },
      },
    })

    if (!parent || !parent.students?.length) return []

    const enrollmentIds = parent.students.flatMap((sp) =>
      sp.student.enrollments.map((e) => e.id)
    )

    const orders = await prisma.storeOrder.findMany({
      where: {
        tenantId,
        enrollmentId: { in: enrollmentIds },
      },
      include: {
        items: {
          include: {
            product: { select: { id: true, name: true, imageUrl: true } },
          },
        },
        dues: true,
      },
      orderBy: { createdAt: "desc" },
    })

    return orders.map((order) => {
      const parentStudent = parent.students.find((sp) =>
        sp.student.enrollments.some((e) => e.id === order.enrollmentId)
      )

      return {
        id: order.id,
        studentId: parentStudent?.student?.id,
        studentName: parentStudent?.student
          ? `${parentStudent.student.firstName} ${parentStudent.student.lastName}`
          : "",
        gradeName: parentStudent?.student?.grade?.gradeName,
        sectionName: parentStudent?.student?.section?.sectionName,
        orderNumber: order.orderNumber,
        status: order.status,
        totalAmount: Number(order.totalAmount),
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        dueAmount: order.dues
          ? order.dues.reduce((sum, d) => sum + Number(d.dueAmount), 0) -
            (order.dues.reduce((sum, d) => sum + Number(d.paidAmount), 0) || 0)
          : 0,
        items: order.items.map((item) => ({
          productName: item.product?.name || item.productName || "Unknown",
          quantity: item.quantity,
          unitPrice: Number(item.unitPrice),
          totalPrice: Number(item.totalPrice),
          status: item.status,
        })),
        createdAt: order.createdAt,
      }
    })
  },

  // ─── Parent: Get leave requests for own children ─────────────────────────
  async getMyChildrenLeave(userId, tenantId) {
    const parent = await prisma.parent.findFirst({
      where: { userId, tenantId, deletedAt: null },
      include: {
        students: {
          include: {
            student: { select: { id: true, firstName: true, lastName: true } },
          },
        },
      },
    })

    if (!parent || !parent.students?.length) return []

    const studentIds = parent.students.map((sp) => sp.student.id)

    const requests = await prisma.leaveRequest.findMany({
      where: {
        tenantId,
        studentId: { in: studentIds },
        applicantType: "student",
      },
      include: {
        leaveCategory: { select: { id: true, name: true } },
        student: { select: { id: true, firstName: true, lastName: true } },
        enrollment: {
          select: {
            id: true,
            rollNumber: true,
            grade: { select: { gradeName: true } },
            section: { select: { sectionName: true } },
          },
        },
        approvals: {
          orderBy: { level: "asc" },
          select: { id: true, status: true, level: true, remarks: true, decidedAt: true },
        },
      },
      orderBy: { createdAt: "desc" },
    })

    return requests.map((r) => ({
      id: r.id,
      studentId: r.studentId,
      studentName: r.student ? `${r.student.firstName} ${r.student.lastName}` : "",
      gradeName: r.enrollment?.grade?.gradeName,
      sectionName: r.enrollment?.section?.sectionName,
      leaveCategoryId: r.leaveCategoryId,
      leaveCategoryName: r.leaveCategory?.name || "Unknown",
      startDate: r.startDate.toISOString().split("T")[0],
      endDate: r.endDate.toISOString().split("T")[0],
      startFraction: r.startFraction,
      endFraction: r.endFraction,
      reason: r.reason,
      status: r.status,
      calculatedDays: r.calculatedDays,
      approvals: r.approvals,
      createdAt: r.createdAt,
    }))
  },

  // ─── Parent: Student leave categories only (never staff/employee types) ──
  async getStudentLeaveCategories(tenantId) {
    const { ensureStudentLeaveCategories } = await import(
      "../leave/student-leave-defaults.js"
    )
    return ensureStudentLeaveCategories(prisma, tenantId)
  },

  // ─── Parent: Submit leave request for a child ────────────────────────────
  async submitLeaveForChild(userId, tenantId, data) {
    const { studentId, leaveCategoryId, startDate, endDate, startFraction, endFraction, reason } = data || {}

    if (!studentId || !leaveCategoryId || !startDate || !endDate || !reason) {
      throw new Error("Missing required fields: studentId, leaveCategoryId, startDate, endDate, reason")
    }

    // Category must be a student leave type for this tenant
    const category = await prisma.leaveCategory.findFirst({
      where: {
        id: leaveCategoryId,
        tenantId,
        applicantType: "student",
        isActive: true,
      },
    })
    if (!category) {
      throw new Error("Invalid leave type. Please choose a student leave category.")
    }

    // Verify parent is linked to this student (Prisma model: StudentParent)
    const link = await prisma.studentParent.findFirst({
      where: {
        tenantId,
        studentId,
        parent: { userId, deletedAt: null },
      },
      include: {
        student: {
          include: {
            enrollments: {
              where: { tenantId, status: "active" },
              select: { id: true },
              take: 1,
              orderBy: { joinedAt: "desc" },
            },
          },
        },
      },
    })

    if (!link) {
      throw new Error("You are not authorized to submit leave for this student.")
    }

    const enrollmentId = link.student.enrollments[0]?.id || null
    if (!enrollmentId) {
      throw new Error("This student has no active enrollment. Contact the school office.")
    }

    const LeaveService = (await import("../leave/leave.service.js")).default

    // Create as draft, then submit (submitRequest only accepts draft)
    const request = await LeaveService.createRequest(
      {
        tenantId,
        applicantType: "student",
        studentId,
        enrollmentId,
        leaveCategoryId,
        startDate,
        endDate,
        startFraction: startFraction || "full_day",
        endFraction: endFraction || "full_day",
        reason,
        status: "draft",
        createdById: userId,
      },
      tenantId,
    )

    const submitted = await LeaveService.submitRequest(request.id, userId, tenantId)

    return {
      id: submitted.id,
      status: submitted.status,
      message: "Leave request submitted successfully.",
    }
  },

  // ─── Parent: Get fee details for own children ─────────────────────────────
  async getMyChildrenFees(userId, tenantId) {
    const parent = await prisma.parent.findFirst({
      where: { userId, tenantId, deletedAt: null },
      include: {
        students: {
          include: {
            student: {
              include: {
                enrollments: {
                  where: { tenantId, status: "active" },
                  select: { id: true, sectionId: true },
                },
                grade: true,
                section: true,
              },
            },
          },
        },
      },
    })

    if (!parent || !parent.students?.length) return []

    const enrollmentIds = parent.students.flatMap((sp) =>
      sp.student.enrollments.map((e) => e.id)
    )

    // Fetch student fees with payments
    const studentFees = await prisma.studentFee.findMany({
      where: {
        tenantId,
        enrollmentId: { in: enrollmentIds },
      },
      include: {
        feeHeads: {
          include: { feeHead: { select: { id: true, name: true } } },
        },
        payments: {
          include: {
            feeHead: { select: { id: true, name: true } },
            term: { select: { id: true, name: true, dueDate: true } },
            refunds: true,
          },
          orderBy: { paymentDate: "desc" },
        },
        enrollment: {
          select: {
            id: true,
            rollNumber: true,
            academicYearId: true,
            student: { select: { id: true, firstName: true, lastName: true } },
            section: {
              select: {
                id: true,
                sectionName: true,
                sectionFees: {
                  select: {
                    academicYearId: true,
                    terms: {
                      select: { id: true, name: true, dueDate: true },
                    },
                  },
                },
              },
            },
          },
        },
      },
    })

    // Map to child-level fee summary
    return parent.students.map((sp) => {
      const studentEnrollmentIds = sp.student.enrollments.map((e) => e.id)
      const feeRecord = studentFees.find((sf) => studentEnrollmentIds.includes(sf.enrollmentId))

      if (!feeRecord) {
        return {
          studentId: sp.student.id,
          studentName: `${sp.student.firstName} ${sp.student.lastName}`,
          gradeName: sp.student.grade?.gradeName,
          sectionName: sp.student.section?.sectionName,
          totalNegotiatedFee: 0,
          totalActualFee: 0,
          totalPaid: 0,
          totalRefunded: 0,
          balance: 0,
          nextDueDate: null,
          feeHeads: [],
          payments: [],
          isEmpty: true,
        }
      }

      const { totalPaid, totalRefunded } = computeFeeTotals(feeRecord.payments)
      const totalNegotiated = Number(feeRecord.totalNegotiatedFee)
      const nextDueDate = findNextDueDate(
        feeRecord.enrollment?.section?.sectionFees,
        feeRecord.enrollment?.academicYearId,
      )

      return {
        studentId: sp.student.id,
        studentName: `${sp.student.firstName} ${sp.student.lastName}`,
        gradeName: sp.student.grade?.gradeName,
        sectionName: sp.student.section?.sectionName,
        rollNumber: feeRecord.enrollment?.rollNumber || "",
        totalNegotiatedFee: totalNegotiated,
        totalActualFee: Number(feeRecord.totalActualFee),
        totalPaid,
        totalRefunded,
        balance: computeBalance(feeRecord.totalNegotiatedFee, feeRecord.payments),
        nextDueDate,
        feeHeads: feeRecord.feeHeads.map((h) => ({
          feeHeadId: h.feeHeadId,
          feeHeadName: h.feeHead?.name || "Unknown",
          actualAmount: Number(h.actualAmount),
          negotiatedAmount: Number(h.negotiatedAmount),
        })),
        payments: feeRecord.payments.map((p) => ({
          id: p.id,
          amountPaid: Number(p.amountPaid),
          paymentDate: p.paymentDate.toISOString().split("T")[0],
          paymentMethod: p.paymentMethod,
          status: p.status,
          transactionId: p.transactionId,
          feeHeadName: p.feeHead?.name || null,
          termName: p.term?.name || null,
          refunds: (p.refunds || []).map((r) => ({
            amount: Number(r.amount),
            reason: r.reason,
            refundDate: r.refundDate.toISOString().split("T")[0],
          })),
        })),
        isEmpty: false,
      }
    })
  },

  // ─── Parent: Get exam results for own children ─────────────────────────────
  // Align with student-dashboard:
  //  - released admin exams (not draft/cancelled/archived)
  //  - custom section schedules with no parent exam (e.g. Slip Test)
  async getMyChildrenResults(userId, tenantId, { examId }) {
    const RELEASED_EXAM_STATUSES = ["published", "in_progress", "completed", "locked"]
    const RELEASED_CUSTOM_SCHEDULE_STATUSES = ["completed", "scheduled"]

    // Get parent with their linked students (enrollments)
    const parent = await prisma.parent.findFirst({
      where: { userId, tenantId, deletedAt: null },
      include: {
        students: {
          include: {
            student: {
              include: {
                enrollments: {
                  // StudentEnrollment has no deletedAt — filter by tenant + active
                  where: { tenantId, status: "active" },
                  select: { id: true, sectionId: true },
                },
                grade: true,
                section: true,
              },
            },
          },
        },
      },
    })

    if (!parent || !parent.students?.length) return []

    const enrollmentIds = parent.students.flatMap((sp) =>
      sp.student.enrollments.map((e) => e.id)
    )

    if (enrollmentIds.length === 0) return []

    // Fetch marks: released admin exams OR released custom section schedules
    const marksWhere = {
      tenantId,
      enrollmentId: { in: enrollmentIds },
      examPaper: {
        schedule: {
          OR: [
            {
              exam: {
                status: { in: RELEASED_EXAM_STATUSES },
              },
            },
            {
              examId: null,
              status: { in: RELEASED_CUSTOM_SCHEDULE_STATUSES },
            },
          ],
        },
      },
    }

    const marks = await prisma.examMark.findMany({
      where: marksWhere,
      include: {
        examPaper: {
          include: {
            schedule: {
              select: {
                id: true,
                name: true,
                sectionId: true,
                examId: true,
                status: true,
                exam: { select: { id: true, name: true, examType: true, status: true } },
              },
            },
            sectionSubject: {
              include: {
                subject: { select: { id: true, subjectName: true } },
              },
            },
          },
        },
        enrollment: {
          select: {
            id: true,
            rollNumber: true,
            sectionId: true,
            student: { select: { id: true, firstName: true, lastName: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    })

    // Filter by examId if provided (supports admin exam id or custom:scheduleId)
    const filteredMarks = examId
      ? marks.filter((m) => {
          const schedule = m.examPaper?.schedule
          const exam = schedule?.exam
          if (exam?.id === examId) return true
          if (!exam && schedule?.id) {
            return schedule.id === examId || examId === `custom:${schedule.id}`
          }
          return false
        })
      : marks

    // Group marks by exam → schedule → student
    // Custom schedules (no parent exam) get their own group keyed by schedule id.
    const examMap = new Map()

    for (const mark of filteredMarks) {
      const schedule = mark.examPaper?.schedule
      if (!schedule) continue
      const exam = schedule.exam // null for custom section exams

      const examKey = exam?.id || `custom:${schedule.id}`
      if (!examMap.has(examKey)) {
        examMap.set(examKey, {
          examId: exam?.id || `custom:${schedule.id}`,
          examName: exam?.name || schedule.name,
          examType: exam?.examType || "custom",
          schedules: new Map(),
        })
      }

      const examEntry = examMap.get(examKey)
      const scheduleKey = schedule.id
      if (!examEntry.schedules.has(scheduleKey)) {
        examEntry.schedules.set(scheduleKey, {
          scheduleId: schedule.id,
          scheduleName: schedule.name,
          students: new Map(),
        })
      }

      const scheduleEntry = examEntry.schedules.get(scheduleKey)
      const enrollmentId = mark.enrollmentId
      if (!scheduleEntry.students.has(enrollmentId)) {
        scheduleEntry.students.set(enrollmentId, {
          enrollmentId,
          studentId: mark.enrollment?.student?.id,
          studentName: mark.enrollment?.student
            ? `${mark.enrollment.student.firstName} ${mark.enrollment.student.lastName}`
            : "",
          rollNumber: mark.enrollment?.rollNumber || "",
          subjects: [],
          totalMarks: 0,
          totalMaxMarks: 0,
        })
      }

      const studentEntry = scheduleEntry.students.get(enrollmentId)
      studentEntry.subjects.push({
        subjectName: mark.examPaper?.sectionSubject?.subject?.subjectName || "Unknown",
        maxMarks: mark.examPaper?.maxMarks || 100,
        passMarks: mark.examPaper?.passMarks || 35,
        marksObtained: mark.marksObtained,
        isAbsent: mark.isAbsent,
        gradeLabel: mark.gradeLabel,
      })

      if (mark.marksObtained !== null && !mark.isAbsent) {
        studentEntry.totalMarks += mark.marksObtained
        studentEntry.totalMaxMarks += mark.examPaper?.maxMarks || 0
      }
    }

    // Convert Map to clean array structure
    const result = []
    for (const [, examEntry] of examMap) {
      const examResult = {
        examId: examEntry.examId,
        examName: examEntry.examName,
        examType: examEntry.examType,
        children: [],
      }

      for (const [, scheduleEntry] of examEntry.schedules) {
        for (const [, studentEntry] of scheduleEntry.students) {
          // Find the matching parent-student link for grade/section info
          const parentStudent = parent.students.find(
            (sp) => sp.student.enrollments.some((e) => e.id === studentEntry.enrollmentId)
          )

          const percentage =
            studentEntry.totalMaxMarks > 0
              ? Math.round((studentEntry.totalMarks / studentEntry.totalMaxMarks) * 100 * 100) / 100
              : null

          // Assign grade label based on percentage
          let gradeLabel = ""
          if (percentage !== null) {
            if (percentage >= 90) gradeLabel = "A+"
            else if (percentage >= 80) gradeLabel = "A"
            else if (percentage >= 70) gradeLabel = "B+"
            else if (percentage >= 60) gradeLabel = "B"
            else if (percentage >= 50) gradeLabel = "C"
            else if (percentage >= 35) gradeLabel = "D"
            else gradeLabel = "F"
          }

          examResult.children.push({
            studentId: parentStudent?.student?.id || studentEntry.studentId,
            studentName: studentEntry.studentName,
            gradeName: parentStudent?.student?.grade?.gradeName,
            sectionName: parentStudent?.student?.section?.sectionName,
            rollNumber: studentEntry.rollNumber,
            scheduleId: scheduleEntry.scheduleId,
            scheduleName: scheduleEntry.scheduleName,
            subjects: studentEntry.subjects,
            totalMarks: studentEntry.totalMarks,
            totalMaxMarks: studentEntry.totalMaxMarks,
            percentage,
            gradeLabel,
            isPassed: percentage !== null ? percentage >= 35 : null,
          })
        }
      }

      if (examResult.children.length > 0) {
        result.push(examResult)
      }
    }

    return result
  },

  // ─── Parent: Get attendance for own children ─────────────────────────────
  async getMyChildrenAttendance(userId, tenantId, { month, year }) {
    const startDate = new Date(year, month - 1, 1)
    const endDate = new Date(year, month, 0, 23, 59, 59)

    // Get parent with their linked students (enrollments)
    const parent = await prisma.parent.findFirst({
      where: { userId, tenantId, deletedAt: null },
      include: {
        students: {
          include: {
            student: {
              include: {
                grade: { select: { gradeName: true } },
                section: { select: { sectionName: true } },
                enrollments: {
                  // StudentEnrollment has no deletedAt — use status
                  where: { tenantId, status: "active" },
                  select: { id: true },
                },
              },
            },
          },
        },
      },
    })

    if (!parent || !parent.students?.length) return []

    const enrollmentIds = parent.students.flatMap((sp) =>
      sp.student.enrollments.map((e) => e.id)
    )

    // Attendance is AttendanceMark per session (shift/period/exam) — same day can have many
    const marks =
      enrollmentIds.length === 0
        ? []
        : await prisma.attendanceMark.findMany({
            where: {
              tenantId,
              enrollmentId: { in: enrollmentIds },
              session: {
                date: { gte: startDate, lte: endDate },
              },
            },
            select: {
              id: true,
              enrollmentId: true,
              status: true,
              remarks: true,
              sessionId: true,
              session: {
                select: {
                  date: true,
                  shift: true,
                  periodId: true,
                  attendanceType: { select: { name: true, category: true } },
                  period: { select: { name: true } },
                },
              },
            },
            orderBy: [{ session: { date: "asc" } }, { createdAt: "asc" }],
          })

    // Keep every session mark (do not collapse by date)
    const sessionRecords = marks
      .map((m) => {
        const d = m.session?.date
          ? new Date(m.session.date).toISOString().split("T")[0]
          : null
        if (!d) return null
        const typeName = m.session?.attendanceType?.name || null
        const typeCategory = m.session?.attendanceType?.category || null
        const shift = m.session?.shift || null
        const periodName = m.session?.period?.name || null
        // Human label: prefer type name, then shift, then period
        const sessionLabel =
          typeName ||
          shift ||
          periodName ||
          (typeCategory ? typeCategory : "Session")

        return {
          id: m.id,
          sessionId: m.sessionId,
          enrollmentId: m.enrollmentId,
          date: d,
          status: m.status,
          remarks: m.remarks || null,
          attendanceTypeName: typeName,
          attendanceTypeCategory: typeCategory,
          shift,
          periodName,
          sessionLabel,
        }
      })
      .filter(Boolean)

    // Group by student for frontend
    return parent.students.map((sp) => {
      const enrollmentIdSet = new Set(sp.student.enrollments.map((e) => e.id))
      const records = sessionRecords
        .filter((r) => enrollmentIdSet.has(r.enrollmentId))
        .map(({ enrollmentId: _e, ...rest }) => rest)
        .sort((a, b) => {
          const byDate = a.date.localeCompare(b.date)
          if (byDate !== 0) return byDate
          return (a.sessionLabel || "").localeCompare(b.sessionLabel || "")
        })

      // Count every session entry (Morning present + Afternoon absent = 2 records)
      const summary = {
        present: 0,
        absent: 0,
        late: 0,
        half_day: 0,
        excused: 0,
        leave: 0,
        totalSessions: records.length,
        uniqueDays: new Set(records.map((r) => r.date)).size,
      }
      for (const r of records) {
        if (summary[r.status] != null) summary[r.status]++
      }

      return {
        studentId: sp.student.id,
        studentName: `${sp.student.firstName} ${sp.student.lastName}`,
        gradeName: sp.student.grade?.gradeName,
        sectionName: sp.student.section?.sectionName,
        records,
        summary,
      }
    })
  },

  // ─── Parent: Class timetable for own children (read-only) ─────────────────
  async getMyChildrenTimetable(userId, tenantId) {
    const parent = await prisma.parent.findFirst({
      where: { userId, tenantId, deletedAt: null },
      include: {
        students: {
          include: {
            student: {
              include: {
                grade: { select: { id: true, gradeName: true } },
                section: {
                  select: {
                    id: true,
                    sectionName: true,
                    structureId: true,
                  },
                },
                enrollments: {
                  where: { tenantId, status: "active" },
                  include: {
                    grade: { select: { id: true, gradeName: true } },
                    section: {
                      select: {
                        id: true,
                        sectionName: true,
                        structureId: true,
                      },
                    },
                    academicYear: {
                      select: { id: true, name: true, status: true },
                    },
                  },
                  orderBy: { joinedAt: "desc" },
                },
              },
            },
          },
        },
      },
    });

    if (!parent || !parent.students?.length) return [];

    const TimetableEntryService = (
      await import("../timetable-entries/timetableEntry.service.js")
    ).default;

    const result = [];

    for (const sp of parent.students) {
      const student = sp.student;
      const enrollments = student.enrollments || [];
      const enrollment =
        enrollments.find((e) => e.academicYear?.status === "active") ||
        enrollments[0] ||
        null;

      const sectionId =
        enrollment?.section?.id || student.section?.id || null;
      const sectionName =
        enrollment?.section?.sectionName ||
        student.section?.sectionName ||
        null;
      const structureId =
        enrollment?.section?.structureId ||
        student.section?.structureId ||
        null;
      const academicYearId = enrollment?.academicYear?.id || null;
      const academicYearName = enrollment?.academicYear?.name || null;
      const gradeName =
        enrollment?.grade?.gradeName || student.grade?.gradeName || null;

      let periods = [];
      let entries = [];
      let structureName = null;

      if (structureId) {
        const structure = await prisma.timetableStructure.findFirst({
          where: { id: structureId, tenantId },
          select: { id: true, name: true },
        });
        structureName = structure?.name || null;

        const periodRows = await prisma.timetablePeriod.findMany({
          where: { tenantId, structureId },
          orderBy: { sortOrder: "asc" },
          select: {
            id: true,
            name: true,
            type: true,
            startTime: true,
            endTime: true,
            sortOrder: true,
          },
        });
        periods = periodRows;
      }

      if (sectionId && academicYearId) {
        entries = await TimetableEntryService.getGridForSection(
          tenantId,
          sectionId,
          academicYearId
        );
      }

      result.push({
        studentId: student.id,
        studentName: `${student.firstName || ""} ${student.lastName || ""}`.trim(),
        gradeName,
        sectionName,
        sectionId,
        enrollmentId: enrollment?.id || null,
        academicYearId,
        academicYearName,
        structureId,
        structureName,
        periods,
        entries,
      });
    }

    return result;
  },

  async getMyChildrenTransport(userId, tenantId) {
    const parent = await prisma.parent.findFirst({
      where: { userId, tenantId, deletedAt: null },
      include: {
        students: {
          include: {
            student: {
              include: {
                grade: { select: { gradeName: true } },
                section: { select: { sectionName: true } },
                enrollments: {
                  where: { tenantId, status: "active" },
                  include: {
                    grade: { select: { gradeName: true } },
                    section: { select: { sectionName: true } },
                  },
                  orderBy: { joinedAt: "desc" },
                },
              },
            },
          },
        },
      },
    });

    if (!parent || !parent.students?.length) return [];

    const result = [];
    for (const link of parent.students) {
      const student = link.student;
      const enrollment = student.enrollments?.[0] || null;
      const assignment = enrollment
        ? await prisma.studentTransportAssignment.findFirst({
            where: { tenantId, enrollmentId: enrollment.id, isActive: true },
            include: {
              pickupPoint: { select: { id: true, name: true, address: true } },
              vehicle: {
                select: {
                  id: true,
                  name: true,
                  registrationNumber: true,
                  status: true,
                  driverAssignments: {
                    where: {
                      status: "active",
                      OR: [{ endDate: null }, { endDate: { gte: new Date() } }],
                    },
                    include: {
                      driver: { select: { fullName: true, phone: true, employeeCode: true } },
                    },
                    orderBy: { isPrimaryDriver: "desc" },
                  },
                },
              },
              category: { select: { id: true, name: true, type: true } },
            },
          })
        : null;

      const primaryDriver = assignment?.vehicle?.driverAssignments?.[0]?.driver || null;
      let trip = null;
      if (assignment?.vehicle?.id) {
        const active = await prisma.transportTrip.findFirst({
          where: { tenantId, vehicleId: assignment.vehicle.id, status: "in_progress" },
          select: { status: true, direction: true, startedAt: true, lastPingAt: true },
        });
        if (active) {
          const age = active.lastPingAt ? Date.now() - new Date(active.lastPingAt).getTime() : Infinity;
          trip = {
            status: "in_progress",
            direction: active.direction || "pickup",
            startedAt: active.startedAt,
            lastPingAt: active.lastPingAt,
            signal: age <= 2 * 60 * 1000 ? "live" : "lost",
          };
        }
      }

      let schedule = null;
      if (assignment?.pickupPointId) {
        const stop = await prisma.transportRouteStop.findFirst({
          where: { tenantId, pickupPointId: assignment.pickupPointId },
          select: {
            pickupArriveAt: true,
            dropArriveAt: true,
            route: { select: { pickupDepartAt: true, dropDepartAt: true } },
          },
        });
        if (stop) {
          schedule = {
            pickupDepartAt: stop.route?.pickupDepartAt ?? null,
            dropDepartAt: stop.route?.dropDepartAt ?? null,
            pickupArriveAt: stop.pickupArriveAt ?? null,
            dropArriveAt: stop.dropArriveAt ?? null,
          };
        }
      }

      result.push({
        studentId: student.id,
        studentName: `${student.firstName || ""} ${student.lastName || ""}`.trim(),
        gradeName: enrollment?.grade?.gradeName || student.grade?.gradeName || null,
        sectionName: enrollment?.section?.sectionName || student.section?.sectionName || null,
        enrollmentId: enrollment?.id || null,
        assigned: Boolean(assignment),
        pickupPoint: assignment?.pickupPoint
          ? { name: assignment.pickupPoint.name, address: assignment.pickupPoint.address }
          : null,
        vehicle: assignment?.vehicle
          ? {
              id: assignment.vehicle.id,
              name: assignment.vehicle.name,
              registrationNumber: assignment.vehicle.registrationNumber,
              status: assignment.vehicle.status,
            }
          : null,
        category: assignment?.category
          ? { name: assignment.category.name, type: assignment.category.type }
          : null,
        driver: primaryDriver
          ? {
              fullName: primaryDriver.fullName,
              phone: primaryDriver.phone,
              employeeCode: primaryDriver.employeeCode,
            }
          : null,
        schedule,
        trip,
      });
    }

    return result;
  },

  // ─── Admin: Get all parents (with registration status) ──────────────────────
  async getAllParents(tenantId) {
    const parents = await prisma.parent.findMany({
      where: { tenantId, deletedAt: null },
      include: {
        students: {
          include: {
            student: {
              include: {
                grade: { select: { id: true, gradeName: true, courseId: true } },
                section: { select: { id: true, sectionName: true } },
                enrollments: {
                  where: { tenantId, status: "active" },
                  include: {
                    grade: { select: { id: true, gradeName: true, courseId: true } },
                    section: { select: { id: true, sectionName: true } },
                    academicYear: { select: { id: true, name: true, status: true } },
                  },
                  orderBy: { joinedAt: "desc" },
                },
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return parents.map(mapParentOut);
  },

  // ─── Admin: Get single parent ───────────────────────────────────────────────
  async getParentById(parentId, tenantId) {
    const parent = await prisma.parent.findFirst({
      where: { id: parentId, tenantId, deletedAt: null },
      include: {
        students: {
          include: {
            student: {
              include: {
                grade: { select: { id: true, gradeName: true, courseId: true } },
                section: { select: { id: true, sectionName: true } },
                enrollments: {
                  where: { tenantId, status: "active" },
                  include: {
                    grade: { select: { id: true, gradeName: true, courseId: true } },
                    section: { select: { id: true, sectionName: true } },
                    academicYear: { select: { id: true, name: true, status: true } },
                  },
                  orderBy: { joinedAt: "desc" },
                },
              },
            },
          },
        },
      },
    });

    return mapParentOut(parent);
  },
};