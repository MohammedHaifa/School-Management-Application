import { prisma } from "../../lib/prisma.js";

function money(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.round(v * 100) / 100;
}

function resolvePeriod(filters = {}) {
  const now = new Date();
  let year = Number(filters.year) || now.getFullYear();
  let month = Number(filters.month) || now.getMonth() + 1;
  const preset = filters.preset || "month";

  if (!filters.month && preset === "last_month") {
    month = now.getMonth();
    if (month === 0) {
      month = 12;
      year = now.getFullYear() - 1;
    } else {
      year = now.getFullYear();
    }
  }
  if (!filters.month && preset === "month") {
    month = now.getMonth() + 1;
    year = now.getFullYear();
  }

  return { preset, month, year, isYear: preset === "year" && !filters.month };
}

function monthLabel(month, year) {
  const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${names[(month || 1) - 1]} ${year}`;
}

function summarizeRecords(records = []) {
  let actual = 0;
  let cuts = 0;
  let bonuses = 0;
  let payable = 0;
  let posted = 0;
  let pending = 0;
  let pendingCount = 0;
  let completedCount = 0;
  let zeroPackage = 0;

  for (const row of records) {
    actual = money(actual + money(row.actualSalary));
    const payableAmt = money(row.payableAmount ?? row.paidAmount ?? row.actualSalary);
    payable = money(payable + payableAmt);
    if (money(row.actualSalary) <= 0) zeroPackage += 1;
    const status = String(row.status || "").toLowerCase();
    if (status === "completed") {
      completedCount += 1;
      posted = money(posted + money(row.paidAmount ?? payableAmt));
    } else if (status !== "cancelled") {
      pendingCount += 1;
      pending = money(pending + payableAmt);
    }
    for (const adj of row.adjustments || []) {
      if (adj.type === "cut") cuts = money(cuts + money(adj.amount));
      if (adj.type === "bonus") bonuses = money(bonuses + money(adj.amount));
    }
  }

  return {
    actual,
    cuts,
    bonuses,
    payable,
    posted,
    pending,
    pendingCount,
    completedCount,
    zeroPackage,
    staffCount: records.length,
  };
}

export async function getPayrollInsights(tenantId, filters = {}) {
  const period = resolvePeriod(filters);

  const batchWhere = { tenantId };
  if (period.isYear) {
    batchWhere.year = period.year;
  } else {
    batchWhere.year = period.year;
    batchWhere.month = period.month;
  }

  const [batches, compensations, ledger] = await Promise.all([
    prisma.payrollBatch.findMany({
      where: { tenantId },
      include: {
        records: {
          include: {
            employee: { select: { id: true, fullName: true, employeeCode: true } },
            adjustments: { orderBy: { createdAt: "asc" } },
          },
        },
      },
      orderBy: [{ year: "asc" }, { month: "asc" }],
    }),
    prisma.employeeCompensation.findMany({
      where: { tenantId },
      include: {
        components: { include: { salaryComponent: { select: { id: true, name: true, type: true } } } },
      },
    }),
    prisma.accountTransaction.findMany({
      where: { tenantId, referenceType: "salary", isVoided: false },
      orderBy: { transactionDate: "desc" },
      take: 12,
      select: {
        id: true,
        amount: true,
        description: true,
        transactionDate: true,
        referenceId: true,
      },
    }),
  ]);

  const currentBatches = batches.filter((batch) =>
    period.isYear ? batch.year === period.year : batch.year === period.year && batch.month === period.month,
  );
  const currentRecords = currentBatches.flatMap((batch) => batch.records || []);
  const kpis = summarizeRecords(currentRecords);

  const postedToLedger = currentBatches.some((batch) => String(batch.status).toLowerCase() === "completed")
    ? kpis.posted
    : 0;
  const pendingAmount = currentBatches.every((batch) => String(batch.status).toLowerCase() === "completed")
    ? 0
    : kpis.pending;

  const prevMonth = period.month === 1 ? 12 : period.month - 1;
  const prevYear = period.month === 1 ? period.year - 1 : period.year;
  const prevBatch = batches.find((batch) => batch.month === prevMonth && batch.year === prevYear);
  const prevSummary = summarizeRecords(prevBatch?.records || []);
  const prevPosted =
    prevBatch && String(prevBatch.status).toLowerCase() === "completed" ? prevSummary.posted : 0;

  const batchStatus = currentBatches.length
    ? currentBatches.every((batch) => String(batch.status).toLowerCase() === "completed")
      ? "completed"
      : "draft"
    : "none";

  const trend = [];
  for (let i = 5; i >= 0; i -= 1) {
    const date = new Date(period.year, period.month - 1 - i, 1);
    const m = date.getMonth() + 1;
    const y = date.getFullYear();
    const batch = batches.find((row) => row.month === m && row.year === y);
    const summary = summarizeRecords(batch?.records || []);
    trend.push({
      label: monthLabel(m, y),
      month: m,
      year: y,
      actual: summary.actual,
      payable: summary.payable,
      posted: batch && String(batch.status).toLowerCase() === "completed" ? summary.posted : 0,
    });
  }

  const mixMap = new Map();
  for (const record of currentRecords) {
    for (const adj of record.adjustments || []) {
      const key = `${adj.type}:${adj.category || "other"}`;
      if (!mixMap.has(key)) {
        mixMap.set(key, {
          type: adj.type,
          category: adj.category || "other",
          amount: 0,
          count: 0,
        });
      }
      const row = mixMap.get(key);
      row.amount = money(row.amount + money(adj.amount));
      row.count += 1;
    }
  }
  const adjustmentMix = [...mixMap.values()].sort((a, b) => b.amount - a.amount);

  const adjustments = currentRecords
    .flatMap((record) =>
      (record.adjustments || []).map((adj) => ({
        id: adj.id,
        type: adj.type,
        category: adj.category,
        amount: money(adj.amount),
        reason: adj.reason,
        employeeName: record.employee?.fullName || "Staff",
        employeeCode: record.employee?.employeeCode || null,
      })),
    )
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 10);

  const pendingStaff = currentRecords
    .filter((row) => String(row.status || "").toLowerCase() !== "completed" && String(row.status || "").toLowerCase() !== "cancelled")
    .map((row) => ({
      id: row.id,
      employeeName: row.employee?.fullName || "Staff",
      employeeCode: row.employee?.employeeCode || null,
      payable: money(row.payableAmount ?? row.paidAmount ?? row.actualSalary),
      actual: money(row.actualSalary),
      status: row.status,
    }))
    .slice(0, 10);

  const headMap = new Map();
  for (const packageRow of compensations) {
    for (const line of packageRow.components || []) {
      const id = line.salaryComponentId || line.salaryComponent?.id || "other";
      if (!headMap.has(id)) {
        headMap.set(id, {
          id,
          name: line.salaryComponent?.name || "Head",
          type: line.salaryComponent?.type || "EARNING",
          amount: 0,
        });
      }
      const row = headMap.get(id);
      row.amount = money(row.amount + money(line.value));
    }
  }
  const salaryHeads = [...headMap.values()].sort((a, b) => b.amount - a.amount).slice(0, 8);

  const staffWithPackage = new Set(compensations.map((row) => row.employeeId));
  const noPackageCount = currentRecords.filter((row) => !staffWithPackage.has(row.employeeId) || money(row.actualSalary) <= 0).length;

  return {
    period: {
      preset: period.preset,
      month: period.month,
      year: period.year,
      label: period.isYear ? `Year ${period.year}` : monthLabel(period.month, period.year),
      isYear: period.isYear,
    },
    kpis: {
      actual: kpis.actual,
      cuts: kpis.cuts,
      bonuses: kpis.bonuses,
      payable: kpis.payable,
      posted: postedToLedger,
      pending: pendingAmount,
      staffCount: kpis.staffCount,
    },
    openWork: {
      pendingCount: kpis.pendingCount,
      completedCount: kpis.completedCount,
      zeroPackage: kpis.zeroPackage,
      noPackageCount,
      batchStatus,
      prevPosted,
      prevLabel: monthLabel(prevMonth, prevYear),
    },
    trend,
    adjustmentMix,
    adjustments,
    pendingStaff,
    salaryHeads,
    recentLedger: ledger.map((row) => ({
      id: row.id,
      amount: money(row.amount),
      description: row.description,
      date: row.transactionDate,
    })),
  };
}
