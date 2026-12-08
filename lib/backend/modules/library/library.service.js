import { prisma } from "../../lib/prisma.js";
import {
  addDays,
  compareLibraryDates,
  formatDateOnly,
  issuedOnDate,
  libraryCalendarDate,
  parseLibraryDate,
  toDateOnly,
} from "./library-dates.js";

const COPY_STATUSES = new Set(["available", "issued", "lost", "withdrawn", "damaged"]);

const PUT_COPY_TRANSITIONS = {
  available: new Set(["damaged", "withdrawn", "lost"]),
  damaged: new Set(["available", "withdrawn"]),
  lost: new Set(["available", "withdrawn"]),
  withdrawn: new Set(),
  issued: new Set(),
};

const titleInclude = {
  category: { select: { id: true, name: true } },
  _count: { select: { copies: true } },
};

const copyInclude = {
  title: {
    select: {
      id: true,
      title: true,
      author: true,
      isbn: true,
      category: { select: { id: true, name: true } },
    },
  },
};

function mapCopy(row, openIssue = null) {
  if (!row) return row;
  return {
    ...row,
    acquiredOn: formatDateOnly(row.acquiredOn),
    price: row.price != null ? String(row.price) : null,
    openIssue: openIssue
      ? {
          id: openIssue.id,
          status: openIssue.status,
          borrowerName: openIssue.borrowerName,
          dueAt: formatDateOnly(openIssue.dueAt),
          borrowerStudentId: openIssue.borrowerStudentId,
          borrowerTeacherId: openIssue.borrowerTeacherId,
        }
      : null,
  };
}

async function loadOpenIssue(copyId, tenantId, db = prisma) {
  return db.libraryIssue.findFirst({
    where: { tenantId, copyId, status: "issued" },
    select: {
      id: true,
      status: true,
      borrowerName: true,
      dueAt: true,
      borrowerStudentId: true,
      borrowerTeacherId: true,
    },
  });
}

async function getOrCreateSettings(tenantId, db = prisma) {
  const existing = await db.tenantLibrarySettings.findUnique({ where: { tenantId } });
  if (existing) return existing;
  return db.tenantLibrarySettings.create({
    data: { tenantId },
  });
}

class LibraryService {
  async getSettings(tenantId) {
    const settings = await getOrCreateSettings(tenantId);
    return {
      ...settings,
      today: libraryCalendarDate(),
    };
  }

  async updateSettings(data, tenantId) {
    await getOrCreateSettings(tenantId);
    const payload = {};
    for (const key of [
      "defaultLoanDays",
      "maxOpenIssuesPerStudent",
      "maxOpenIssuesPerStaff",
      "maxRenewals",
      "renewalDays",
    ]) {
      if (data?.[key] != null) {
        const n = Number(data[key]);
        if (!Number.isInteger(n) || n < 0) throw new Error(`${key} must be a non-negative integer.`);
        payload[key] = n;
      }
    }
    const updated = await prisma.tenantLibrarySettings.update({
      where: { tenantId },
      data: payload,
    });
    return { ...updated, today: libraryCalendarDate() };
  }

  // ----------------------- CATEGORIES -----------------------
  async getCategories(tenantId) {
    return prisma.libraryCategory.findMany({
      where: { tenantId },
      include: { _count: { select: { titles: true } } },
      orderBy: { name: "asc" },
    });
  }

  async createCategory(data, tenantId) {
    const name = String(data?.name || "").trim();
    if (!name) throw new Error("Category name is required.");
    const duplicate = await prisma.libraryCategory.findFirst({
      where: { tenantId, name },
      select: { id: true },
    });
    if (duplicate) throw new Error(`Category '${name}' already exists.`);
    return prisma.libraryCategory.create({
      data: { tenantId, name, description: data.description || null },
      include: { _count: { select: { titles: true } } },
    });
  }

  async updateCategory(id, data, tenantId) {
    const existing = await prisma.libraryCategory.findFirst({ where: { id, tenantId } });
    if (!existing) throw new Error("Category not found.");
    const name = data?.name != null ? String(data.name).trim() : existing.name;
    if (!name) throw new Error("Category name is required.");
    if (name !== existing.name) {
      const duplicate = await prisma.libraryCategory.findFirst({
        where: { tenantId, name, NOT: { id } },
        select: { id: true },
      });
      if (duplicate) throw new Error(`Category '${name}' already exists.`);
    }
    return prisma.libraryCategory.update({
      where: { id },
      data: {
        name,
        description: data?.description !== undefined ? data.description || null : existing.description,
      },
      include: { _count: { select: { titles: true } } },
    });
  }

  async deleteCategory(id, tenantId) {
    const existing = await prisma.libraryCategory.findFirst({
      where: { id, tenantId },
      include: { _count: { select: { titles: true } } },
    });
    if (!existing) throw new Error("Category not found.");
    if (existing._count.titles > 0) {
      throw new Error("Cannot delete category while titles reference it.");
    }
    await prisma.libraryCategory.delete({ where: { id } });
  }

  // ----------------------- TITLES -----------------------
  async getTitles(tenantId, filters = {}) {
    const where = { tenantId };
    if (filters.categoryId) where.categoryId = filters.categoryId;
    const q = String(filters.q || "").trim();
    if (q) {
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { author: { contains: q, mode: "insensitive" } },
        { isbn: { contains: q, mode: "insensitive" } },
        { copies: { some: { accessionNumber: { contains: q, mode: "insensitive" } } } },
      ];
    }
    return prisma.libraryTitle.findMany({
      where,
      include: titleInclude,
      orderBy: { title: "asc" },
      take: q ? 40 : undefined,
    });
  }

  async getTitleById(id, tenantId) {
    const title = await prisma.libraryTitle.findFirst({
      where: { id, tenantId },
      include: {
        ...titleInclude,
        copies: { orderBy: { accessionNumber: "asc" } },
      },
    });
    if (!title) throw new Error("Title not found.");
    const openIssues = await prisma.libraryIssue.findMany({
      where: {
        tenantId,
        copyId: { in: title.copies.map((c) => c.id) },
        status: "issued",
      },
    });
    const openByCopy = new Map(openIssues.map((issue) => [issue.copyId, issue]));
    return {
      ...title,
      copies: title.copies.map((copy) => mapCopy(copy, openByCopy.get(copy.id) || null)),
    };
  }

  async createTitle(data, tenantId) {
    const title = String(data?.title || "").trim();
    if (!title) throw new Error("Title is required.");
    let categoryId = data?.categoryId || null;
    if (categoryId) {
      const category = await prisma.libraryCategory.findFirst({
        where: { id: categoryId, tenantId },
        select: { id: true },
      });
      if (!category) throw new Error("Category not found.");
    }
    const created = await prisma.libraryTitle.create({
      data: {
        tenantId,
        title,
        author: data.author?.trim() || null,
        publisher: data.publisher?.trim() || null,
        year: data.year != null && data.year !== "" ? Number(data.year) : null,
        isbn: data.isbn?.trim() || null,
        language: data.language?.trim() || null,
        callNumber: data.callNumber?.trim() || null,
        categoryId,
        notes: data.notes?.trim() || null,
      },
    });
    return prisma.libraryTitle.findFirst({
      where: { id: created.id, tenantId },
      include: titleInclude,
    });
  }

  async updateTitle(id, data, tenantId) {
    const existing = await prisma.libraryTitle.findFirst({ where: { id, tenantId } });
    if (!existing) throw new Error("Title not found.");
    const title = data?.title != null ? String(data.title).trim() : existing.title;
    if (!title) throw new Error("Title is required.");
    let categoryId = existing.categoryId;
    if (data?.categoryId !== undefined) {
      categoryId = data.categoryId || null;
      if (categoryId) {
        const category = await prisma.libraryCategory.findFirst({
          where: { id: categoryId, tenantId },
          select: { id: true },
        });
        if (!category) throw new Error("Category not found.");
      }
    }
    await prisma.libraryTitle.update({
      where: { id },
      data: {
        title,
        author: data?.author !== undefined ? data.author?.trim() || null : existing.author,
        publisher: data?.publisher !== undefined ? data.publisher?.trim() || null : existing.publisher,
        year:
          data?.year !== undefined
            ? data.year != null && data.year !== ""
              ? Number(data.year)
              : null
            : existing.year,
        isbn: data?.isbn !== undefined ? data.isbn?.trim() || null : existing.isbn,
        language: data?.language !== undefined ? data.language?.trim() || null : existing.language,
        callNumber: data?.callNumber !== undefined ? data.callNumber?.trim() || null : existing.callNumber,
        categoryId,
        notes: data?.notes !== undefined ? data.notes?.trim() || null : existing.notes,
      },
    });
    return prisma.libraryTitle.findFirst({
      where: { id, tenantId },
      include: titleInclude,
    });
  }

  async deleteTitle(id, tenantId) {
    const existing = await prisma.libraryTitle.findFirst({
      where: { id, tenantId },
      include: { _count: { select: { copies: true } } },
    });
    if (!existing) throw new Error("Title not found.");
    if (existing._count.copies > 0) {
      throw new Error("Cannot delete title while copies exist.");
    }
    await prisma.libraryTitle.delete({ where: { id } });
  }

  // ----------------------- COPIES -----------------------
  async getCopies(tenantId, filters = {}) {
    const where = { tenantId };
    if (filters.titleId) where.titleId = filters.titleId;
    if (filters.status && COPY_STATUSES.has(filters.status)) where.status = filters.status;
    const accession = String(filters.accession || "").trim();
    const q = String(filters.q || "").trim();
    if (accession) {
      where.accessionNumber = { contains: accession, mode: "insensitive" };
    } else if (q) {
      where.OR = [
        { accessionNumber: { contains: q, mode: "insensitive" } },
        { title: { title: { contains: q, mode: "insensitive" } } },
        { title: { author: { contains: q, mode: "insensitive" } } },
        { title: { isbn: { contains: q, mode: "insensitive" } } },
      ];
    }
    const rows = await prisma.libraryCopy.findMany({
      where,
      include: copyInclude,
      orderBy: { accessionNumber: "asc" },
      take: accession || q ? 40 : undefined,
    });
    const openIssues = rows.length
      ? await prisma.libraryIssue.findMany({
          where: {
            tenantId,
            copyId: { in: rows.map((row) => row.id) },
            status: "issued",
          },
        })
      : [];
    const openByCopy = new Map(openIssues.map((issue) => [issue.copyId, issue]));
    return rows.map((row) => mapCopy(row, openByCopy.get(row.id) || null));
  }

  async getCopiesForTitle(titleId, tenantId) {
    const title = await prisma.libraryTitle.findFirst({ where: { id: titleId, tenantId }, select: { id: true } });
    if (!title) throw new Error("Title not found.");
    return this.getCopies(tenantId, { titleId });
  }

  async getCopyById(id, tenantId) {
    const copy = await prisma.libraryCopy.findFirst({
      where: { id, tenantId },
      include: copyInclude,
    });
    if (!copy) throw new Error("Copy not found.");
    const openIssue = await loadOpenIssue(id, tenantId);
    return mapCopy(copy, openIssue);
  }

  async createCopy(data, tenantId) {
    const titleId = data?.titleId;
    const accessionNumber = String(data?.accessionNumber || "").trim();
    if (!titleId) throw new Error("Title is required.");
    if (!accessionNumber) throw new Error("Accession number is required.");
    const title = await prisma.libraryTitle.findFirst({ where: { id: titleId, tenantId }, select: { id: true } });
    if (!title) throw new Error("Title not found.");
    const duplicate = await prisma.libraryCopy.findFirst({
      where: { tenantId, accessionNumber },
      select: { id: true },
    });
    if (duplicate) throw new Error(`Accession '${accessionNumber}' already exists.`);
    let acquiredOn = null;
    if (data?.acquiredOn) {
      parseLibraryDate(data.acquiredOn);
      acquiredOn = toDateOnly(data.acquiredOn);
    }
    const created = await prisma.libraryCopy.create({
      data: {
        tenantId,
        titleId,
        accessionNumber,
        price: data.price != null && data.price !== "" ? data.price : null,
        source: data.source?.trim() || null,
        acquiredOn,
        notes: data.notes?.trim() || null,
      },
    });
    return this.getCopyById(created.id, tenantId);
  }

  async updateCopy(id, data, tenantId) {
    const existing = await prisma.libraryCopy.findFirst({ where: { id, tenantId } });
    if (!existing) throw new Error("Copy not found.");

    const payload = {};
    if (data?.accessionNumber != null) {
      const accessionNumber = String(data.accessionNumber).trim();
      if (!accessionNumber) throw new Error("Accession number is required.");
      if (accessionNumber !== existing.accessionNumber) {
        const duplicate = await prisma.libraryCopy.findFirst({
          where: { tenantId, accessionNumber, NOT: { id } },
          select: { id: true },
        });
        if (duplicate) throw new Error(`Accession '${accessionNumber}' already exists.`);
      }
      payload.accessionNumber = accessionNumber;
    }
    if (data?.price !== undefined) payload.price = data.price != null && data.price !== "" ? data.price : null;
    if (data?.source !== undefined) payload.source = data.source?.trim() || null;
    if (data?.notes !== undefined) payload.notes = data.notes?.trim() || null;
    if (data?.acquiredOn !== undefined) {
      payload.acquiredOn = data.acquiredOn ? toDateOnly(data.acquiredOn) : null;
    }

    if (data?.status != null && data.status !== existing.status) {
      const next = String(data.status);
      if (next === "issued") throw new Error("Copy status 'issued' can only be set by circulation.");
      if (existing.status === "issued") {
        throw new Error("Return or mark the copy lost before changing catalog status.");
      }
      const allowed = PUT_COPY_TRANSITIONS[existing.status] || new Set();
      if (!allowed.has(next)) {
        throw new Error(`Cannot change copy status from ${existing.status} to ${next}.`);
      }
      if (next === "available") {
        const openIssue = await loadOpenIssue(id, tenantId);
        if (openIssue) throw new Error("Cannot mark available while an open issue exists.");
      }
      payload.status = next;
    }

    await prisma.libraryCopy.update({ where: { id }, data: payload });
    return this.getCopyById(id, tenantId);
  }

  async deleteCopy(id, tenantId) {
    const existing = await prisma.libraryCopy.findFirst({
      where: { id, tenantId },
      include: { _count: { select: { issues: true } } },
    });
    if (!existing) throw new Error("Copy not found.");
    if (existing._count.issues > 0) {
      throw new Error("Cannot delete a copy that has issue history. Withdraw it instead.");
    }
    await prisma.libraryCopy.delete({ where: { id } });
  }

  mapIssue(row) {
    if (!row) return row;
    return {
      ...row,
      dueAt: formatDateOnly(row.dueAt),
      issuedOn: issuedOnDate(row.issuedAt),
      returnedAt: row.returnedAt || null,
    };
  }

  async issueCopy(data, tenantId) {
    const { copyId, enrollmentId, teacherId, dueAt } = data || {};
    if (!copyId) throw new Error("Copy is required.");
    const hasEnrollment = Boolean(enrollmentId);
    const hasTeacher = Boolean(teacherId);
    if (hasEnrollment === hasTeacher) {
      throw new Error("Provide exactly one of enrollmentId or teacherId.");
    }

    const settings = await getOrCreateSettings(tenantId);
    const due = dueAt
      ? parseLibraryDate(dueAt) && toDateOnly(dueAt)
      : toDateOnly(addDays(libraryCalendarDate(), settings.defaultLoanDays));

    return prisma.$transaction(async (tx) => {
      let borrowerStudentId = null;
      let borrowerTeacherId = null;
      let snapshot = {};

      if (hasEnrollment) {
        const enrollment = await tx.studentEnrollment.findFirst({
          where: { id: enrollmentId, tenantId, status: "active" },
          include: {
            student: { select: { id: true, firstName: true, lastName: true, admissionNumber: true } },
            grade: { select: { gradeName: true } },
            section: { select: { sectionName: true } },
            academicYear: { select: { name: true } },
          },
        });
        if (!enrollment) throw new Error("Active enrollment not found.");
        borrowerStudentId = enrollment.studentId;
        snapshot = {
          borrowerName: `${enrollment.student.firstName} ${enrollment.student.lastName}`.trim(),
          admissionNumber: enrollment.student.admissionNumber ?? null,
          employeeCode: null,
          gradeName: enrollment.grade?.gradeName ?? null,
          sectionName: enrollment.section?.sectionName ?? null,
          academicYearName: enrollment.academicYear?.name ?? null,
        };
        const openCount = await tx.libraryIssue.count({
          where: { tenantId, borrowerStudentId, status: "issued" },
        });
        if (openCount >= settings.maxOpenIssuesPerStudent) {
          throw new Error(`Limit of ${settings.maxOpenIssuesPerStudent} open books reached.`);
        }
      } else {
        const teacher = await tx.teacher.findFirst({
          where: { id: teacherId, tenantId, status: "active" },
        });
        if (!teacher) throw new Error("Staff member not found or not active.");
        borrowerTeacherId = teacher.id;
        snapshot = {
          borrowerName: teacher.fullName,
          admissionNumber: null,
          employeeCode: teacher.employeeCode ?? null,
          gradeName: null,
          sectionName: null,
          academicYearName: null,
        };
        const openCount = await tx.libraryIssue.count({
          where: { tenantId, borrowerTeacherId, status: "issued" },
        });
        if (openCount >= settings.maxOpenIssuesPerStaff) {
          throw new Error(`Limit of ${settings.maxOpenIssuesPerStaff} open books reached.`);
        }
      }

      const flipped = await tx.libraryCopy.updateMany({
        where: { id: copyId, tenantId, status: "available" },
        data: { status: "issued" },
      });
      if (flipped.count !== 1) throw new Error("Copy is not available.");

      const created = await tx.libraryIssue.create({
        data: {
          tenantId,
          copyId,
          status: "issued",
          borrowerStudentId,
          enrollmentId: hasEnrollment ? enrollmentId : null,
          borrowerTeacherId,
          dueAt: due,
          ...snapshot,
        },
      });
      return this.mapIssue(created);
    });
  }

  async returnCopy(id, tenantId) {
    const issue = await prisma.libraryIssue.findFirst({ where: { id, tenantId } });
    if (!issue) throw new Error("Issue not found.");
    if (issue.status !== "issued") throw new Error("Only an open issue can be returned.");

    return prisma.$transaction(async (tx) => {
      const flipped = await tx.libraryCopy.updateMany({
        where: { id: issue.copyId, tenantId, status: "issued" },
        data: { status: "available" },
      });
      if (flipped.count !== 1) throw new Error("Copy is not currently issued.");
      const updated = await tx.libraryIssue.update({
        where: { id },
        data: { status: "returned", returnedAt: new Date() },
      });
      return this.mapIssue(updated);
    });
  }

  async renewCopy(id, tenantId) {
    const settings = await getOrCreateSettings(tenantId);
    const issue = await prisma.libraryIssue.findFirst({ where: { id, tenantId } });
    if (!issue) throw new Error("Issue not found.");
    if (issue.status !== "issued") throw new Error("Only an open issue can be renewed.");
    const today = libraryCalendarDate();
    const due = formatDateOnly(issue.dueAt);
    if (due && compareLibraryDates(due, today) < 0) {
      throw new Error("Overdue books cannot be renewed. Return or mark lost.");
    }
    if (issue.renewCount >= settings.maxRenewals) {
      throw new Error(`Renewal limit of ${settings.maxRenewals} reached.`);
    }
    const nextDue = toDateOnly(addDays(due || today, settings.renewalDays));
    const updated = await prisma.libraryIssue.update({
      where: { id },
      data: { dueAt: nextDue, renewCount: issue.renewCount + 1 },
    });
    return this.mapIssue(updated);
  }

  async markLost(id, tenantId) {
    const issue = await prisma.libraryIssue.findFirst({ where: { id, tenantId } });
    if (!issue) throw new Error("Issue not found.");
    if (issue.status !== "issued") throw new Error("Only an open issue can be marked lost.");

    return prisma.$transaction(async (tx) => {
      const flipped = await tx.libraryCopy.updateMany({
        where: { id: issue.copyId, tenantId, status: "issued" },
        data: { status: "lost" },
      });
      if (flipped.count !== 1) throw new Error("Copy is not currently issued.");
      const updated = await tx.libraryIssue.update({
        where: { id },
        data: { status: "lost", returnedAt: new Date() },
      });
      return this.mapIssue(updated);
    });
  }

  async getIssues(tenantId, filters = {}) {
    const where = { tenantId };
    const today = libraryCalendarDate();
    if (filters.studentId) where.borrowerStudentId = filters.studentId;
    if (filters.teacherId) where.borrowerTeacherId = filters.teacherId;
    if (filters.copyId) where.copyId = filters.copyId;
    if (filters.status === "issued") where.status = "issued";
    else if (filters.status === "returned") where.status = "returned";
    else if (filters.status === "lost") where.status = "lost";
    else if (filters.status === "overdue") {
      where.status = "issued";
      where.dueAt = { lt: toDateOnly(filters.asOf || today) };
    }

    const rows = await prisma.libraryIssue.findMany({
      where,
      include: {
        copy: {
          include: {
            title: { select: { id: true, title: true, author: true } },
          },
        },
      },
      orderBy: { issuedAt: "desc" },
      take: 200,
    });

    let mapped = rows.map((row) => this.mapIssue(row));
    if (filters.issuedOn) {
      parseLibraryDate(filters.issuedOn);
      mapped = mapped.filter((row) => row.issuedOn === filters.issuedOn);
    }
    if (filters.from) {
      parseLibraryDate(filters.from);
      mapped = mapped.filter((row) => row.issuedOn && compareLibraryDates(row.issuedOn, filters.from) >= 0);
    }
    if (filters.to) {
      parseLibraryDate(filters.to);
      mapped = mapped.filter((row) => row.issuedOn && compareLibraryDates(row.issuedOn, filters.to) <= 0);
    }
    return mapped;
  }

  async getIssueById(id, tenantId) {
    const row = await prisma.libraryIssue.findFirst({
      where: { id, tenantId },
      include: {
        copy: { include: { title: { select: { id: true, title: true, author: true } } } },
      },
    });
    if (!row) throw new Error("Issue not found.");
    return this.mapIssue(row);
  }

  async getStudentBorrower(studentId, tenantId) {
    const student = await prisma.student.findFirst({
      where: { id: studentId, tenantId },
      select: { id: true, firstName: true, lastName: true, admissionNumber: true },
    });
    if (!student) throw new Error("Student not found.");
    const open = await this.getIssues(tenantId, { studentId, status: "issued" });
    const recent = await this.getIssues(tenantId, { studentId });
    return {
      kind: "student",
      studentId: student.id,
      name: `${student.firstName} ${student.lastName}`.trim(),
      admissionNumber: student.admissionNumber,
      openIssues: open,
      recentIssues: recent.slice(0, 20),
    };
  }

  async getStaffBorrower(teacherId, tenantId) {
    const teacher = await prisma.teacher.findFirst({
      where: { id: teacherId, tenantId },
      select: { id: true, fullName: true, employeeCode: true },
    });
    if (!teacher) throw new Error("Staff member not found.");
    const open = await this.getIssues(tenantId, { teacherId, status: "issued" });
    const recent = await this.getIssues(tenantId, { teacherId });
    return {
      kind: "staff",
      teacherId: teacher.id,
      name: teacher.fullName,
      employeeCode: teacher.employeeCode,
      openIssues: open,
      recentIssues: recent.slice(0, 20),
    };
  }

  async reportAccession(tenantId) {
    const copies = await prisma.libraryCopy.findMany({
      where: { tenantId },
      include: {
        title: { select: { title: true, author: true, isbn: true, category: { select: { name: true } } } },
      },
      orderBy: { accessionNumber: "asc" },
    });
    return copies.map((copy) => ({
      accessionNumber: copy.accessionNumber,
      title: copy.title?.title,
      author: copy.title?.author,
      isbn: copy.title?.isbn,
      category: copy.title?.category?.name || null,
      status: copy.status,
      source: copy.source,
      acquiredOn: formatDateOnly(copy.acquiredOn),
    }));
  }

  async reportIssued(tenantId) {
    return this.getIssues(tenantId, { status: "issued" });
  }

  async reportOverdue(tenantId, asOf) {
    return this.getIssues(tenantId, { status: "overdue", asOf: asOf || libraryCalendarDate() });
  }

  async suggestAccession(tenantId) {
    const latest = await prisma.libraryCopy.findMany({
      where: { tenantId },
      select: { accessionNumber: true },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    let max = 0;
    for (const row of latest) {
      const match = String(row.accessionNumber).match(/(\d+)\s*$/);
      if (match) max = Math.max(max, Number(match[1]));
    }
    if (max === 0) return "A-001";
    return `A-${String(max + 1).padStart(3, "0")}`;
  }
}

export { getOrCreateSettings, loadOpenIssue, mapCopy };
export default new LibraryService();
