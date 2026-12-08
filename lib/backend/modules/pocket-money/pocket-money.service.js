import { prisma } from "../../lib/prisma.js";
import { money } from "../fees/fee-totals.js";
import { BOOKS, ensureCategory, postPair, settlementBook } from "../accounts/ledger-posting.js";

const LEDGER_REFERENCE = "pocket_money";
const METHODS = new Set(["cash", "upi", "bank_transfer", "cheque", "card", "online"]);

function studentName(enrollment) {
  const student = enrollment?.student;
  if (!student) return "Student";
  return [student.firstName, student.lastName].filter(Boolean).join(" ").trim() || "Student";
}

function mapRoom(allocation) {
  const room = allocation?.room;
  if (!room) return null;
  return {
    id: room.id,
    roomNumber: room.roomNumber || null,
    typeName: room.roomType?.name || null,
    blockId: room.floor?.block?.id || null,
    blockName: room.floor?.block?.name || null,
  };
}

function summarize(entries = []) {
  let deposited = 0;
  let disbursed = 0;
  let lastDisbursement = null;
  for (const entry of entries) {
    if (entry.isVoided) continue;
    const amount = money(entry.amount);
    if (entry.type === "deposit") deposited = money(deposited + amount);
    if (entry.type === "disbursement") {
      disbursed = money(disbursed + amount);
      if (!lastDisbursement) lastDisbursement = entry;
    }
  }
  return {
    deposited,
    disbursed,
    balance: money(deposited - disbursed),
    lastDisbursement,
  };
}

function mapEntry(row) {
  if (!row) return null;
  return {
    id: row.id,
    enrollmentId: row.enrollmentId,
    academicYearId: row.academicYearId,
    type: row.type,
    amount: money(row.amount),
    method: row.method,
    entryDate: row.entryDate,
    notes: row.notes,
    partyName: row.partyName,
    slipNumber: row.slipNumber,
    isVoided: row.isVoided,
    voidReason: row.voidReason,
    voidedAt: row.voidedAt,
    createdAt: row.createdAt,
    createdBy: row.createdBy ? { id: row.createdBy.id, fullName: row.createdBy.fullName } : null,
  };
}

function mapWallet(enrollment, entries = [], academicYearId) {
  const live = entries.filter((entry) => !entry.isVoided);
  const totals = summarize(live);
  const allocation = enrollment.hostelAllocations?.[0] || null;
  return {
    enrollmentId: enrollment.id,
    academicYearId: academicYearId || enrollment.academicYearId,
    academicYear: enrollment.academicYear ? { id: enrollment.academicYear.id, name: enrollment.academicYear.name } : null,
    student: enrollment.student
      ? {
          id: enrollment.student.id,
          firstName: enrollment.student.firstName,
          lastName: enrollment.student.lastName,
          name: studentName(enrollment),
        }
      : null,
    rollNumber: enrollment.rollNumber || null,
    grade: enrollment.grade ? { id: enrollment.grade.id, name: enrollment.grade.gradeName } : null,
    section: enrollment.section ? { id: enrollment.section.id, name: enrollment.section.sectionName } : null,
    hostelOptedIn: !!enrollment.hostelOptedIn,
    room: mapRoom(allocation),
    balance: totals.balance,
    deposited: totals.deposited,
    disbursed: totals.disbursed,
    lastDisbursedAt: totals.lastDisbursement?.entryDate || null,
    lastDisbursedAmount: totals.lastDisbursement ? money(totals.lastDisbursement.amount) : null,
    entries: entries.map(mapEntry),
  };
}

async function activeYearId(tenantId) {
  const year = await prisma.academicYear.findFirst({
    where: { tenantId, status: "active" },
    select: { id: true },
  });
  return year?.id || null;
}

async function resolveYearId(tenantId, academicYearId) {
  if (academicYearId) return academicYearId;
  return activeYearId(tenantId);
}

const enrollmentInclude = {
  student: { select: { id: true, firstName: true, lastName: true } },
  grade: { select: { id: true, gradeName: true } },
  section: { select: { id: true, sectionName: true } },
  academicYear: { select: { id: true, name: true } },
  hostelAllocations: {
    where: { status: "active" },
    orderBy: { createdAt: "desc" },
    take: 1,
    include: {
      room: {
        select: {
          id: true,
          roomNumber: true,
          roomType: { select: { name: true } },
          floor: { select: { block: { select: { id: true, name: true } } } },
        },
      },
    },
  },
};

async function ensurePocketCategory(tx, tenantId) {
  return ensureCategory(tx, tenantId, BOOKS.pocketMoney);
}

async function nextSlipNumber(tx, tenantId) {
  const last = await tx.pocketMoneyEntry.findFirst({
    where: { tenantId, type: "disbursement", slipNumber: { not: null } },
    orderBy: { createdAt: "desc" },
    select: { slipNumber: true },
  });
  const match = String(last?.slipNumber || "").match(/(\d+)\s*$/);
  const next = (match ? Number(match[1]) : 0) + 1;
  return `PM-${String(next).padStart(3, "0")}`;
}

async function postLedger(tx, { tenantId, userId, entry, enrollment }) {
  const category = await ensurePocketCategory(tx, tenantId);
  const settlement = await ensureCategory(tx, tenantId, settlementBook(entry.method), userId);
  const description = entry.type === "deposit"
    ? `Parent deposit${entry.partyName ? ` · ${entry.partyName}` : ""}`
    : `Pocket money disbursement${entry.slipNumber ? ` · slip #${entry.slipNumber}` : ""}`;
  const pocketIsCredit = entry.type === "deposit";
  return postPair(tx, {
    tenantId,
    amount: money(entry.amount),
    description,
    transactionDate: entry.entryDate,
    debitCategoryId: pocketIsCredit ? settlement.id : category.id,
    creditCategoryId: pocketIsCredit ? category.id : settlement.id,
    referenceType: LEDGER_REFERENCE,
    referenceId: entry.id,
    partyType: "student",
    partyId: enrollment.id,
    partyName: studentName(enrollment),
    createdById: userId || null,
  });
}

async function voidLedger(tx, tenantId, entryId, reason, userId) {
  await tx.accountTransaction.updateMany({
    where: { tenantId, referenceType: LEDGER_REFERENCE, referenceId: entryId, isVoided: false },
    data: {
      isVoided: true,
      voidReason: reason || "Pocket money entry voided",
      voidedAt: new Date(),
      voidedById: userId || null,
    },
  });
}

function parseMethod(value) {
  const method = String(value || "cash").toLowerCase();
  if (!METHODS.has(method)) throw new Error("Invalid payment method.");
  return method;
}

function parseAmount(value) {
  const amount = money(value);
  if (amount <= 0) throw new Error("Amount must be greater than 0.");
  return amount;
}

async function loadEnrollment(tenantId, enrollmentId, academicYearId) {
  const enrollment = await prisma.studentEnrollment.findFirst({
    where: { id: enrollmentId, tenantId },
    include: enrollmentInclude,
  });
  if (!enrollment) throw new Error("Student enrollment not found.");
  if (academicYearId && enrollment.academicYearId !== academicYearId) {
    throw new Error("Enrollment does not belong to this academic year.");
  }
  return enrollment;
}

export async function balancesForEnrollments(tenantId, enrollmentIds = [], academicYearId) {
  const ids = [...new Set((enrollmentIds || []).filter(Boolean))];
  const out = new Map();
  if (!ids.length) return out;

  const where = { tenantId, enrollmentId: { in: ids }, isVoided: false };
  if (academicYearId) where.academicYearId = academicYearId;

  const entries = await prisma.pocketMoneyEntry.findMany({
    where,
    orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }],
  });

  const grouped = new Map();
  for (const entry of entries) {
    if (!grouped.has(entry.enrollmentId)) grouped.set(entry.enrollmentId, []);
    grouped.get(entry.enrollmentId).push(entry);
  }

  for (const id of ids) {
    const totals = summarize(grouped.get(id) || []);
    out.set(id, {
      balance: totals.balance,
      lastDisbursedAt: totals.lastDisbursement?.entryDate || null,
      lastDisbursedAmount: totals.lastDisbursement ? money(totals.lastDisbursement.amount) : null,
    });
  }
  return out;
}

export async function listWallets(tenantId, filters = {}) {
  const yearId = await resolveYearId(tenantId, filters.academicYearId);
  const audience = filters.audience || "hostelers";
  const search = String(filters.search || "").trim();

  const enrollmentWhere = {
    tenantId,
    status: "active",
    ...(yearId ? { academicYearId: yearId } : {}),
  };
  if (audience === "hostelers") enrollmentWhere.hostelOptedIn = true;
  if (audience === "day_scholars") enrollmentWhere.hostelOptedIn = false;
  if (search) {
    enrollmentWhere.OR = [
      { rollNumber: { contains: search, mode: "insensitive" } },
      { student: { firstName: { contains: search, mode: "insensitive" } } },
      { student: { lastName: { contains: search, mode: "insensitive" } } },
    ];
  }

  const enrollments = await prisma.studentEnrollment.findMany({
    where: enrollmentWhere,
    include: enrollmentInclude,
    orderBy: [{ rollNumber: "asc" }, { createdAt: "desc" }],
  });

  let rows = enrollments;
  if (filters.blockId) {
    rows = rows.filter((row) => row.hostelAllocations?.[0]?.room?.floor?.block?.id === filters.blockId);
  }

  const ids = rows.map((row) => row.id);
  const entries = ids.length
    ? await prisma.pocketMoneyEntry.findMany({
        where: {
          tenantId,
          enrollmentId: { in: ids },
          isVoided: false,
          ...(yearId ? { academicYearId: yearId } : {}),
        },
        orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }],
      })
    : [];

  const grouped = new Map();
  for (const entry of entries) {
    if (!grouped.has(entry.enrollmentId)) grouped.set(entry.enrollmentId, []);
    grouped.get(entry.enrollmentId).push(entry);
  }

  let wallets = rows.map((enrollment) => mapWallet(enrollment, grouped.get(enrollment.id) || [], yearId));
  if (filters.balance === "zero") wallets = wallets.filter((row) => row.balance === 0);
  if (filters.balance === "nonzero") wallets = wallets.filter((row) => row.balance > 0);
  return wallets;
}

export async function getSummary(tenantId, filters = {}) {
  const yearId = await resolveYearId(tenantId, filters.academicYearId);
  const wallets = await listWallets(tenantId, { ...filters, balance: undefined });
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const ids = wallets.map((row) => row.enrollmentId);
  const monthEntries = ids.length
    ? await prisma.pocketMoneyEntry.findMany({
        where: {
          tenantId,
          enrollmentId: { in: ids },
          isVoided: false,
          entryDate: { gte: monthStart },
          ...(yearId ? { academicYearId: yearId } : {}),
        },
        select: { type: true, amount: true },
      })
    : [];

  const month = summarize(monthEntries);
  const allocationBlocks = await prisma.studentHostelAllocation.findMany({
    where: {
      tenantId,
      status: "active",
      ...(yearId ? { academicYearId: yearId } : {}),
    },
    select: {
      room: { select: { floor: { select: { block: { select: { id: true, name: true } } } } } },
    },
  });
  const blocks = [];
  const seen = new Set();
  for (const allocation of allocationBlocks) {
    const block = allocation.room?.floor?.block;
    if (!block?.id || seen.has(block.id)) continue;
    seen.add(block.id);
    blocks.push({ id: block.id, name: block.name });
  }
  blocks.sort((a, b) => a.name.localeCompare(b.name));
  return {
    held: money(wallets.reduce((sum, row) => sum + row.balance, 0)),
    walletCount: wallets.length,
    depositedThisMonth: month.deposited,
    disbursedThisMonth: month.disbursed,
    zeroBalanceCount: wallets.filter((row) => row.balance === 0).length,
    blocks,
  };
}

export async function getWallet(tenantId, enrollmentId, filters = {}) {
  const yearId = await resolveYearId(tenantId, filters.academicYearId);
  const enrollment = await loadEnrollment(tenantId, enrollmentId, yearId);
  const entries = await prisma.pocketMoneyEntry.findMany({
    where: {
      tenantId,
      enrollmentId,
      ...(yearId ? { academicYearId: yearId } : {}),
    },
    include: { createdBy: { select: { id: true, fullName: true } } },
    orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }],
  });
  return mapWallet(enrollment, entries, yearId);
}

export async function createDeposit(data, tenantId, userId) {
  const amount = parseAmount(data.amount);
  const method = parseMethod(data.method);
  if (!data.enrollmentId) throw new Error("Student is required.");
  const yearId = await resolveYearId(tenantId, data.academicYearId);
  if (!yearId) throw new Error("No academic year found.");
  const enrollment = await loadEnrollment(tenantId, data.enrollmentId, yearId);
  const entryDate = data.entryDate ? new Date(data.entryDate) : new Date();

  const result = await prisma.$transaction(async (tx) => {
    const entry = await tx.pocketMoneyEntry.create({
      data: {
        tenantId,
        enrollmentId: enrollment.id,
        academicYearId: yearId,
        type: "deposit",
        amount,
        method,
        entryDate,
        notes: data.notes || null,
        partyName: data.partyName || null,
        createdById: userId || null,
      },
    });
    await postLedger(tx, { tenantId, userId, entry, enrollment });
    return entry;
  });

  return getWallet(tenantId, enrollment.id, { academicYearId: yearId });
}

export async function createDisbursement(data, tenantId, userId) {
  const amount = parseAmount(data.amount);
  const method = parseMethod(data.method || "cash");
  if (!data.enrollmentId) throw new Error("Student is required.");
  const yearId = await resolveYearId(tenantId, data.academicYearId);
  if (!yearId) throw new Error("No academic year found.");
  const enrollment = await loadEnrollment(tenantId, data.enrollmentId, yearId);
  const current = await getWallet(tenantId, enrollment.id, { academicYearId: yearId });
  if (amount > current.balance) {
    throw new Error(`Amount exceeds available balance of ₹${current.balance.toLocaleString("en-IN")}.`);
  }
  const entryDate = data.entryDate ? new Date(data.entryDate) : new Date();

  await prisma.$transaction(async (tx) => {
    const slipNumber = await nextSlipNumber(tx, tenantId);
    const entry = await tx.pocketMoneyEntry.create({
      data: {
        tenantId,
        enrollmentId: enrollment.id,
        academicYearId: yearId,
        type: "disbursement",
        amount,
        method,
        entryDate,
        notes: data.notes || null,
        partyName: data.partyName || "Student",
        slipNumber,
        createdById: userId || null,
      },
    });
    await postLedger(tx, { tenantId, userId, entry, enrollment });
    return entry;
  });

  return getWallet(tenantId, enrollment.id, { academicYearId: yearId });
}

export async function voidEntry(entryId, data, tenantId, userId) {
  const entry = await prisma.pocketMoneyEntry.findFirst({
    where: { id: entryId, tenantId },
  });
  if (!entry) throw new Error("Entry not found.");
  if (entry.isVoided) throw new Error("Entry is already voided.");
  const reason = String(data?.reason || "").trim();
  if (!reason) throw new Error("A void reason is required.");

  if (entry.type === "deposit") {
    const wallet = await getWallet(tenantId, entry.enrollmentId, { academicYearId: entry.academicYearId });
    if (money(entry.amount) > wallet.balance) {
      throw new Error("Cannot void this deposit because later disbursements have already used the money.");
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.pocketMoneyEntry.update({
      where: { id: entry.id },
      data: {
        isVoided: true,
        voidReason: reason,
        voidedAt: new Date(),
        voidedById: userId || null,
      },
    });
    await voidLedger(tx, tenantId, entry.id, reason, userId);
  });

  return getWallet(tenantId, entry.enrollmentId, { academicYearId: entry.academicYearId });
}

export async function getMyChildren(userId, tenantId) {
  const parent = await prisma.parent.findFirst({
    where: { userId, tenantId, deletedAt: null },
    include: {
      students: {
        include: {
          student: {
            include: {
              enrollments: {
                where: { tenantId, status: "active" },
                include: enrollmentInclude,
              },
            },
          },
        },
      },
    },
  });
  if (!parent?.students?.length) return [];

  const wallets = [];
  for (const link of parent.students) {
    for (const enrollment of link.student?.enrollments || []) {
      const wallet = await getWallet(tenantId, enrollment.id, {
        academicYearId: enrollment.academicYearId,
      });
      wallets.push({
        ...wallet,
        studentId: link.student?.id || enrollment.student?.id || null,
      });
    }
  }
  return wallets;
}

const PocketMoneyService = {
  listWallets,
  getSummary,
  getWallet,
  createDeposit,
  createDisbursement,
  voidEntry,
  getMyChildren,
  balancesForEnrollments,
};

export default PocketMoneyService;
