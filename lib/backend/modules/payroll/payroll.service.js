import { PrismaClient } from '@prisma/client';
import { BOOKS, ensureCategory, postPair, settlementBook } from '../accounts/ledger-posting.js';
const prisma = new PrismaClient();

// ─── Salary Components (Module 1: CRUD) ─────────────────────────────────────

async function listSalaryComponents(tenantId) {
  return prisma.salaryComponent.findMany({
    where: { tenantId },
    orderBy: { sortOrder: 'asc' },
  });
}

async function getSalaryComponent(tenantId, id) {
  return prisma.salaryComponent.findUnique({
    where: { salary_component_tenant_identity: { id, tenantId } },
  });
}

function friendlyPayrollError(error, fallback) {
  const msg = error?.message || "";
  if (error?.code === "P2002" && /salaryComponentId|uniqueCompComponent/i.test(JSON.stringify(error.meta || {}))) {
    return "This component is already on the package.";
  }
  if (error?.code === "P2002") {
    return "This salary head already exists.";
  }
  if (error?.code === "P2020" || /numeric field overflow/i.test(msg) || /precision 12/i.test(msg)) {
    return "Amount is too large.";
  }
  if (/Invalid `prisma/i.test(msg) || /Unique constraint/i.test(msg)) {
    return fallback;
  }
  return msg || fallback;
}

const MAX_MONEY = 9999999999.99;

function assertMoney(value, label = "Amount") {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) {
    throw new Error(`${label} must be a valid number.`);
  }
  if (n > MAX_MONEY) {
    throw new Error("Amount is too large.");
  }
  return Math.round(n * 100) / 100;
}

async function createSalaryComponent(tenantId, data, userId) {
  try {
    return await prisma.salaryComponent.create({
      data: {
        tenantId,
        name: data.name,
        description: data.description,
        type: data.type || 'earning',
        isActive: data.isActive ?? true,
        sortOrder: data.sortOrder ?? 0,
        createdById: userId,
      },
    });
  } catch (error) {
    throw new Error(friendlyPayrollError(error, "Could not create salary head."));
  }
}

async function updateSalaryComponent(tenantId, id, data, userId) {
  return prisma.salaryComponent.update({
    where: { salary_component_tenant_identity: { id, tenantId } },
    data: {
      name: data.name,
      description: data.description,
      type: data.type,
      isActive: data.isActive,
      sortOrder: data.sortOrder,
      updatedById: userId,
    },
  });
}

async function deleteSalaryComponent(tenantId, id) {
  return prisma.salaryComponent.delete({
    where: { salary_component_tenant_identity: { id, tenantId } },
  });
}

// ─── Employee Compensation (Module 2) ────────────────────────────────────────

function moneyValue(value) {
  if (value == null || value === "") return 0;
  if (typeof value === "object" && typeof value.toNumber === "function") {
    const n = value.toNumber();
    return Number.isFinite(n) ? n : 0;
  }
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function mapCompensationOut(row) {
  if (!row) return null;
  const components = (row.components || []).map((comp) => ({
    id: comp.id,
    salaryComponentId: comp.salaryComponentId,
    value: moneyValue(comp.value),
    type: comp.salaryComponent?.type || comp.type || null,
    salaryComponent: comp.salaryComponent
      ? {
          id: comp.salaryComponent.id,
          name: comp.salaryComponent.name,
          type: comp.salaryComponent.type,
        }
      : null,
  }));
  const totals = splitCompensationTotals(components);
  const storedTotal = moneyValue(row.totalAmount);
  // A package saved before component rows existed still has totalAmount.
  const earnings =
    totals.earnings > 0 || totals.deductions > 0
      ? totals.earnings
      : storedTotal > 0
        ? storedTotal
        : totals.earnings;
  return {
    id: row.id,
    tenantId: row.tenantId,
    employeeId: row.employeeId,
    effectiveFrom: row.effectiveFrom,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    employee: row.employee
      ? {
          id: row.employee.id,
          fullName: row.employee.fullName,
          employeeCode: row.employee.employeeCode,
        }
      : undefined,
    components,
    totalAmount: earnings,
    earningsTotal: earnings,
    deductionsTotal: totals.deductions,
    netAmount: money(earnings - totals.deductions),
  };
}

async function listEmployeeCompensations(tenantId) {
  const compensations = await prisma.employeeCompensation.findMany({
    where: { tenantId },
    include: {
      employee: {
        select: { id: true, fullName: true, employeeCode: true },
      },
      components: {
        include: {
          salaryComponent: {
            select: { id: true, name: true, type: true },
          },
        },
      },
    },
    orderBy: { updatedAt: 'desc' },
  });
  return compensations.map(mapCompensationOut);
}

async function getEmployeeCompensation(tenantId, employeeId) {
  const row = await prisma.employeeCompensation.findUnique({
    where: { oneCompensationPerEmployee: { employeeId, tenantId } },
    include: {
      components: {
        include: {
          salaryComponent: {
            select: { id: true, name: true, type: true },
          },
        },
      },
    },
  });
  return mapCompensationOut(row);
}

function isDeductionType(type) {
  return String(type || "").toUpperCase().includes("DEDUCT");
}

function isPfHead(name) {
  return /\bpf\b|provident/i.test(String(name || ""));
}

function splitCompensationTotals(rows) {
  let earnings = 0;
  let deductions = 0;
  for (const row of rows) {
    const value = Number(row.value || 0);
    if (isDeductionType(row.type)) deductions += value;
    else earnings += value;
  }
  return {
    earnings: money(earnings),
    deductions: money(deductions),
    net: money(earnings - deductions),
  };
}

async function upsertEmployeeCompensation(tenantId, employeeId, data, userId) {
  const { effectiveFrom, components } = data;

  // Filter out components with empty salaryComponentId
  const validComponents = (components || []).filter(
    (c) => c.salaryComponentId && String(c.salaryComponentId).trim() !== ""
  );

  const seenHeads = new Set();
  for (const comp of validComponents) {
    if (seenHeads.has(comp.salaryComponentId)) {
      throw new Error("This component is already on the package.");
    }
    seenHeads.add(comp.salaryComponentId);
    assertMoney(comp.value);
  }

  const heads = await prisma.salaryComponent.findMany({
    where: { tenantId, id: { in: validComponents.map((row) => row.salaryComponentId) } },
    select: { id: true, name: true, type: true },
  });
  const headById = new Map(heads.map((head) => [head.id, head]));
  const typedRows = validComponents.map((row) => {
    const head = headById.get(row.salaryComponentId);
    if (!head) throw new Error("One of the salary heads is no longer available.");
    return {
      ...row,
      type: head.type,
      name: head.name,
    };
  });

  const { earnings, deductions } = splitCompensationTotals(typedRows);
  if (deductions > earnings) {
    throw new Error("Deductions cannot be more than earnings.");
  }
  for (const row of typedRows) {
    if (isDeductionType(row.type) && isPfHead(row.name) && Number(row.value) > earnings) {
      throw new Error("PF cannot be more than the earnings total.");
    }
  }

  // Salary shown on the roster is earnings (Basic + LTA + ...), not earnings + deductions.
  const totalAmount = assertMoney(earnings, "Package total");

  // Use a transaction to upsert compensation + components + history
  try {
  return await prisma.$transaction(async (tx) => {
    // Upsert the compensation record
    const compensation = await tx.employeeCompensation.upsert({
      where: { oneCompensationPerEmployee: { employeeId, tenantId } },
      create: {
        tenantId,
        employeeId,
        effectiveFrom: new Date(effectiveFrom),
        totalAmount,
        createdById: userId,
      },
      update: {
        effectiveFrom: new Date(effectiveFrom),
        totalAmount,
        updatedById: userId,
      },
    });

    // Delete existing components and recreate
    await tx.compensationComponent.deleteMany({
      where: { compensationId: compensation.id, tenantId },
    });

    for (const comp of validComponents) {
      await tx.compensationComponent.create({
        data: {
          tenantId,
          compensationId: compensation.id,
          salaryComponentId: comp.salaryComponentId,
          value: parseFloat(comp.value),
        },
      });
    }

    // Append to history (never overwrite)
    await tx.compensationHistory.create({
      data: {
        tenantId,
        employeeId,
        compensationId: compensation.id,
        effectiveFrom: new Date(effectiveFrom),
        totalAmount,
        components: components, // full snapshot as JSON
        changedById: userId,
      },
    });

    // Return the updated compensation with components
    const saved = await tx.employeeCompensation.findUnique({
      where: { employee_compensation_tenant_identity: { id: compensation.id, tenantId } },
      include: {
        components: {
          include: {
            salaryComponent: {
              select: { id: true, name: true, type: true },
            },
          },
        },
      },
    });
    return mapCompensationOut(saved);
  });
  } catch (error) {
    if (error instanceof Error && (
      error.message === "This component is already on the package." ||
      error.message === "Amount is too large." ||
      error.message === "Deductions cannot be more than earnings." ||
      error.message === "PF cannot be more than the earnings total." ||
      error.message === "One of the salary heads is no longer available." ||
      error.message.startsWith("Amount must") ||
      error.message.startsWith("Package total")
    )) {
      throw error;
    }
    throw new Error(friendlyPayrollError(error, "Could not save staff salary."));
  }
}

// ─── Compensation History ────────────────────────────────────────────────────

async function getCompensationHistory(tenantId, employeeId) {
  return prisma.compensationHistory.findMany({
    where: { tenantId, employeeId },
    orderBy: { changedAt: 'desc' },
  });
}

// ─── Payroll Processing (Module 3) ───────────────────────────────────────────

async function listPayrollBatches(tenantId) {
  return prisma.payrollBatch.findMany({
    where: { tenantId },
    orderBy: [{ year: 'desc' }, { month: 'desc' }],
    include: {
      _count: { select: { records: true } },
    },
  });
}

function money(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.round(v * 100) / 100;
}

function computePayable(actualSalary, adjustments = []) {
  let cuts = 0;
  let bonuses = 0;
  for (const row of adjustments) {
    const amount = money(row.amount);
    if (String(row.type).toLowerCase() === "cut") cuts = money(cuts + amount);
    if (String(row.type).toLowerCase() === "bonus") bonuses = money(bonuses + amount);
  }
  return money(Math.max(0, money(actualSalary) - cuts + bonuses));
}

function mapAdjustment(row) {
  if (!row) return null;
  return {
    id: row.id,
    type: row.type,
    category: row.category,
    amount: money(row.amount),
    reason: row.reason,
    createdAt: row.createdAt,
    createdById: row.createdById,
  };
}

function mapPayrollRecord(row) {
  if (!row) return null;
  const adjustments = (row.adjustments || []).map(mapAdjustment);
  const cutTotal = money(adjustments.filter((a) => a.type === "cut").reduce((sum, a) => sum + a.amount, 0));
  const bonusTotal = money(adjustments.filter((a) => a.type === "bonus").reduce((sum, a) => sum + a.amount, 0));
  return {
    ...row,
    actualSalary: money(row.actualSalary),
    payableAmount: money(row.payableAmount ?? computePayable(row.actualSalary, adjustments)),
    paidAmount: money(row.paidAmount),
    cutTotal,
    bonusTotal,
    adjustments,
    employeeName: row.employee?.fullName || row.employeeName,
    employeeCode: row.employee?.employeeCode || row.employeeCode,
  };
}

const payrollRecordInclude = {
  employee: {
    select: { id: true, fullName: true, employeeCode: true },
  },
  adjustments: { orderBy: { createdAt: "asc" } },
};

async function getPayrollBatch(tenantId, batchId) {
  const batch = await prisma.payrollBatch.findUnique({
    where: { payroll_batch_tenant_identity: { id: batchId, tenantId } },
    include: {
      records: {
        include: payrollRecordInclude,
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!batch) return null;
  return {
    ...batch,
    records: (batch.records || []).map(mapPayrollRecord),
  };
}

async function createOrGetPayrollBatch(tenantId, month, year, userId) {
  return prisma.payrollBatch.upsert({
    where: { uniqueBatchPerMonth: { tenantId, month, year } },
    create: {
      tenantId,
      month,
      year,
      status: 'draft',
      createdById: userId,
    },
    update: {},
  });
}

async function populatePayrollBatch(tenantId, batchId, userId) {
  // Get all active teachers with their compensations
  const teachers = await prisma.teacher.findMany({
    where: { tenantId, status: 'active' },
    include: {
      compensations: {
        include: {
          components: {
            include: {
              salaryComponent: { select: { name: true } },
            },
          },
        },
        orderBy: { updatedAt: 'desc' },
      },
    },
  });

  const batch = await prisma.payrollBatch.findUnique({
    where: { payroll_batch_tenant_identity: { id: batchId, tenantId } },
  });

  if (!batch) throw new Error('Batch not found');
  if (String(batch.status).toLowerCase() === "completed") {
    throw new Error("This month is locked.");
  }

  // Create payroll records for each teacher
  for (const teacher of teachers) {
    // compensations is an array (one-to-many), get the most recent one
    const activeComp = teacher.compensations.length > 0 ? teacher.compensations[0] : null;
    const actualSalary = activeComp ? parseFloat(activeComp.totalAmount) : 0;

    const record = await prisma.payrollRecord.upsert({
      where: {
        uniqueRecordPerBatchEmployee: {
          tenantId,
          batchId,
          employeeId: teacher.id,
        },
      },
      create: {
        tenantId,
        batchId,
        employeeId: teacher.id,
        actualSalary,
        payableAmount: actualSalary,
        paidAmount: actualSalary,
        status: 'pending',
        paymentMethod: 'cash',
        createdById: userId,
      },
      update: {
        actualSalary,
      },
    });

    const monthStart = new Date(Date.UTC(batch.year, batch.month - 1, 1));
    const monthEnd = new Date(Date.UTC(batch.year, batch.month, 0, 23, 59, 59));
    const pendingLop = await prisma.employeeLeaveLossOfPay.findMany({
      where: {
        tenantId,
        employeeId: teacher.id,
        status: "pending",
        leaveRequest: {
          startDate: { lte: monthEnd },
          endDate: { gte: monthStart },
        },
      },
      include: { leaveRequest: { select: { id: true, calculatedDays: true } } },
    });
    const dailyRate = actualSalary > 0 ? actualSalary / 30 : 0;
    for (const lop of pendingLop) {
      const days = Number(lop.days || lop.leaveRequest?.calculatedDays || 0);
      const amount = Math.round(dailyRate * days * 100) / 100;
      if (amount <= 0) continue;
      const already = await prisma.payrollAdjustment.findFirst({
        where: {
          tenantId,
          recordId: record.id,
          category: "lop",
          reason: { contains: lop.leaveRequestId },
        },
      });
      if (already) continue;
      await prisma.payrollAdjustment.create({
        data: {
          tenantId,
          recordId: record.id,
          type: "cut",
          category: "lop",
          amount,
          reason: `Loss of pay (${days} day(s)) for leave ${lop.leaveRequestId}`,
          createdById: userId,
        },
      });
      await prisma.employeeLeaveLossOfPay.update({
        where: { id: lop.id },
        data: {
          status: "consumed",
          payrollBatchId: batchId,
          consumedAt: new Date(),
        },
      });
    }
  }

  const records = await prisma.payrollRecord.findMany({
    where: { tenantId, batchId },
    include: { adjustments: true },
  });
  for (const record of records) {
    const payable = computePayable(record.actualSalary, record.adjustments);
    await prisma.payrollRecord.update({
      where: { payroll_record_tenant_identity: { id: record.id, tenantId } },
      data: { payableAmount: payable, paidAmount: payable },
    });
  }

  return getPayrollBatch(tenantId, batchId);
}

async function assertBatchEditable(tenantId, batchId) {
  const batch = await prisma.payrollBatch.findUnique({
    where: { payroll_batch_tenant_identity: { id: batchId, tenantId } },
    select: { id: true, status: true },
  });
  if (!batch) throw new Error("Payroll batch not found.");
  if (String(batch.status).toLowerCase() === "completed") {
    throw new Error("This month is locked. Cuts and bonuses cannot be changed after submit.");
  }
  return batch;
}

async function updatePayrollRecord(tenantId, recordId, data) {
  const existing = await prisma.payrollRecord.findUnique({
    where: { payroll_record_tenant_identity: { id: recordId, tenantId } },
    include: { adjustments: true, batch: { select: { status: true } } },
  });
  if (!existing) throw new Error("Payroll record not found.");
  if (String(existing.batch?.status).toLowerCase() === "completed") {
    throw new Error("This month is locked.");
  }

  const payable = computePayable(existing.actualSalary, existing.adjustments);
  const updated = await prisma.payrollRecord.update({
    where: { payroll_record_tenant_identity: { id: recordId, tenantId } },
    data: {
      payableAmount: payable,
      paidAmount: payable,
      status: data.status,
      paymentMethod: data.paymentMethod,
    },
    include: payrollRecordInclude,
  });
  return mapPayrollRecord(updated);
}

async function setPayrollAdjustments(tenantId, recordId, adjustments, userId) {
  const existing = await prisma.payrollRecord.findUnique({
    where: { payroll_record_tenant_identity: { id: recordId, tenantId } },
    include: { batch: { select: { id: true, status: true } } },
  });
  if (!existing) throw new Error("Payroll record not found.");
  await assertBatchEditable(tenantId, existing.batchId);

  const rows = Array.isArray(adjustments) ? adjustments : [];
  const normalized = rows.map((row) => {
    const type = String(row.type || "").toLowerCase();
    if (type !== "cut" && type !== "bonus") {
      throw new Error("Adjustment type must be cut or bonus.");
    }
    const amount = money(row.amount);
    if (amount <= 0) throw new Error("Adjustment amount must be greater than zero.");
    const reason = String(row.reason || "").trim();
    if (!reason) throw new Error("Please add a reason for the cut or bonus.");
    return {
      type,
      category: String(row.category || "other").trim() || "other",
      amount,
      reason,
    };
  });

  const payable = computePayable(existing.actualSalary, normalized);

  return prisma.$transaction(async (tx) => {
    await tx.payrollAdjustment.deleteMany({ where: { recordId, tenantId } });
    for (const row of normalized) {
      await tx.payrollAdjustment.create({
        data: {
          tenantId,
          recordId,
          type: row.type,
          category: row.category,
          amount: row.amount,
          reason: row.reason,
          createdById: userId || null,
        },
      });
    }
    const updated = await tx.payrollRecord.update({
      where: { payroll_record_tenant_identity: { id: recordId, tenantId } },
      data: { payableAmount: payable, paidAmount: payable },
      include: payrollRecordInclude,
    });
    return mapPayrollRecord(updated);
  });
}

async function bulkUpdatePayrollRecords(tenantId, batchId, records) {
  await assertBatchEditable(tenantId, batchId);
  return prisma.$transaction(
    records.map((r) =>
      prisma.payrollRecord.update({
        where: {
          payroll_record_tenant_identity: { id: r.id, tenantId },
        },
        data: {
          status: r.status,
          paymentMethod: r.paymentMethod,
        },
      })
    )
  );
}

async function ensureSalaryCategory(tx, tenantId, userId) {
  return ensureCategory(tx, tenantId, BOOKS.salary, userId);
}

async function postSalaryLedger(tx, { tenantId, userId, batch, record, salaryCategory }) {
  const existing = await tx.accountTransaction.findFirst({
    where: {
      tenantId,
      referenceType: "salary",
      referenceId: record.id,
      isVoided: false,
    },
    select: { id: true },
  });
  if (existing) return existing;

  const amount = money(record.paidAmount ?? record.payableAmount ?? 0);
  if (amount <= 0) return null;

  const settlement = await ensureCategory(tx, tenantId, settlementBook(record.paymentMethod), userId);
  return postPair(tx, {
    tenantId,
    amount,
    description: `Salary payment for ${batch.month}/${batch.year}`,
    transactionDate: new Date(),
    debitCategoryId: salaryCategory.id,
    creditCategoryId: settlement.id,
    referenceType: "salary",
    referenceId: record.id,
    createdById: userId,
  });
}

async function submitPayrollBatch(tenantId, batchId, userId) {
  return prisma.$transaction(async (tx) => {
    const batch = await tx.payrollBatch.update({
      where: { payroll_batch_tenant_identity: { id: batchId, tenantId } },
      data: {
        status: 'completed',
        processedAt: new Date(),
        processedById: userId,
      },
    });

    const records = await tx.payrollRecord.findMany({
      where: { tenantId, batchId, status: 'completed' },
    });

    const salaryCategory = await ensureSalaryCategory(tx, tenantId, userId);
    for (const record of records) {
      await postSalaryLedger(tx, { tenantId, userId, batch, record, salaryCategory });
    }

    return batch;
  });
}

/**
 * After a month is submitted, pending staff can be marked paid later.
 * Posts the salary ledger debit (same as submit) and does not reopen cuts/bonuses.
 */
async function markPayrollRecordPaid(tenantId, recordId, userId, data = {}) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.payrollRecord.findUnique({
      where: { payroll_record_tenant_identity: { id: recordId, tenantId } },
      include: {
        adjustments: true,
        batch: { select: { id: true, month: true, year: true, status: true } },
      },
    });
    if (!existing) throw new Error("Payroll record not found.");
    if (String(existing.status).toLowerCase() === "completed") {
      throw new Error("This salary is already marked paid.");
    }
    if (String(existing.status).toLowerCase() === "cancelled") {
      throw new Error("Cancelled salary cannot be marked paid.");
    }

    const payable = computePayable(existing.actualSalary, existing.adjustments);
    const updated = await tx.payrollRecord.update({
      where: { payroll_record_tenant_identity: { id: recordId, tenantId } },
      data: {
        payableAmount: payable,
        paidAmount: payable,
        status: "completed",
        paymentMethod: data.paymentMethod || existing.paymentMethod || "cash",
      },
      include: payrollRecordInclude,
    });

    if (String(existing.batch?.status).toLowerCase() === "completed") {
      const salaryCategory = await ensureSalaryCategory(tx, tenantId, userId);
      await postSalaryLedger(tx, {
        tenantId,
        userId,
        batch: existing.batch,
        record: updated,
        salaryCategory,
      });
    }

    return mapPayrollRecord(updated);
  });
}

export {
  listSalaryComponents,
  getSalaryComponent,
  createSalaryComponent,
  updateSalaryComponent,
  deleteSalaryComponent,
  listEmployeeCompensations,
  getEmployeeCompensation,
  upsertEmployeeCompensation,
  getCompensationHistory,
  listPayrollBatches,
  getPayrollBatch,
  createOrGetPayrollBatch,
  populatePayrollBatch,
  updatePayrollRecord,
  bulkUpdatePayrollRecords,
  setPayrollAdjustments,
  submitPayrollBatch,
  markPayrollRecordPaid,
};
