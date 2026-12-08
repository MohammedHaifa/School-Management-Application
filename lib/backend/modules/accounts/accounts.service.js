import { randomUUID } from "node:crypto";
import { buildStatements, statementRange } from "../../../accounts/statements.js";
import { prisma } from "../../lib/prisma.js";
import { ensureStandardCategories, isAccountGroup, postPair } from "./ledger-posting.js";

// ─── Account Categories ───────────────────────────────────────────────────────

function mapCategoryIn(data = {}, tenantId) {
  const out = { tenantId };
  if (data.name !== undefined) out.name = data.name;
  if (data.description !== undefined) out.description = data.description || null;
  if (data.group !== undefined) out.group = data.group || null;
  if (data.sortOrder !== undefined) out.sortOrder = data.sortOrder ?? 0;
  if (data.isActive !== undefined) out.isActive = data.isActive ?? true;
  return out;
}

function mapCategoryOut(row) {
  if (!row) return null;
  return {
    id: row.id,
    tenantId: row.tenantId,
    name: row.name,
    description: row.description,
    group: row.group || null,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    _count: row._count
      ? { transactions: row._count.transactions }
      : null,
  };
}

function assertGroup(group, required) {
  if (!group && !required) return;
  if (!isAccountGroup(group)) {
    throw new Error("Choose a place in the books: Asset, Liability, Income, or Expense.");
  }
}

async function createCategory(data, tenantId) {
  assertGroup(data.group, true);
  const payload = mapCategoryIn(data, tenantId);
  const category = await prisma.accountCategory.create({ data: payload });
  return mapCategoryOut(category);
}

async function getCategoryById(id, tenantId) {
  const category = await prisma.accountCategory.findFirst({
    where: { id, tenantId },
    include: { _count: { select: { transactions: true } } },
  });
  return mapCategoryOut(category);
}

async function getAllCategories(tenantId, filters = {}) {
  await ensureStandardCategories(prisma, tenantId);
  const where = { tenantId };
  if (filters.search) {
    where.name = { contains: filters.search, mode: "insensitive" };
  }
  if (filters.isActive !== undefined) {
    where.isActive = filters.isActive === "true";
  }
  const categories = await prisma.accountCategory.findMany({
    where,
    orderBy: { sortOrder: "asc" },
    include: { _count: { select: { transactions: true } } },
  });
  return categories.map(mapCategoryOut);
}

async function updateCategory(id, data, tenantId) {
  if (data.group !== undefined && data.group !== null && data.group !== "") assertGroup(data.group, true);
  const payload = mapCategoryIn(data, tenantId);
  if (payload.group === null) delete payload.group;
  const category = await prisma.accountCategory.update({
    where: { id, tenantId },
    data: payload,
  });
  return mapCategoryOut(category);
}

async function deleteCategory(id, tenantId) {
  const txCount = await prisma.accountTransaction.count({
    where: { categoryId: id, tenantId },
  });
  if (txCount > 0) {
    throw new Error(`Cannot delete category with ${txCount} transaction(s). Remove transactions first.`);
  }
  await prisma.accountCategory.delete({ where: { id, tenantId } });
  return { id };
}

// ─── Account Transactions ──────────────────────────────────────────────────────

function mapTransactionIn(data = {}, tenantId) {
  const out = { tenantId };
  if (data.categoryId !== undefined) out.categoryId = data.categoryId;
  if (data.type !== undefined) out.type = data.type; // "debit" | "credit"
  if (data.amount !== undefined) out.amount = data.amount;
  if (data.description !== undefined) out.description = data.description || null;
  if (data.transactionDate !== undefined) out.transactionDate = new Date(data.transactionDate);
  if (data.partyType !== undefined) out.partyType = data.partyType || null;
  if (data.partyId !== undefined) out.partyId = data.partyId || null;
  if (data.partyName !== undefined) out.partyName = data.partyName || null;
  if (data.referenceType !== undefined) out.referenceType = data.referenceType || null;
  if (data.referenceId !== undefined) out.referenceId = data.referenceId || null;
  return out;
}

function mapTransactionOut(row) {
  if (!row) return null;
  return {
    id: row.id,
    tenantId: row.tenantId,
    categoryId: row.categoryId,
    type: row.type,
    amount: Number(row.amount),
    description: row.description,
    transactionDate: row.transactionDate,
    partyType: row.partyType,
    partyId: row.partyId,
    partyName: row.partyName,
    referenceType: row.referenceType,
    referenceId: row.referenceId,
    isVoided: row.isVoided,
    voidReason: row.voidReason,
    voidedAt: row.voidedAt,
    voidedById: row.voidedById,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    category: row.category
      ? { id: row.category.id, name: row.category.name }
      : null,
  };
}

async function createTransaction(data, tenantId, userId = null) {
  if (data.debitCategoryId || data.creditCategoryId) {
    if (!data.debitCategoryId || !data.creditCategoryId) {
      throw new Error("Choose the account to debit and the account to credit.");
    }
    const amount = Number(data.amount);
    if (!(amount > 0) || !Number.isFinite(amount)) throw new Error("Amount must be greater than 0.");
    if (data.debitCategoryId === data.creditCategoryId) throw new Error("Choose two different categories.");
    const [debitCategory, creditCategory] = await Promise.all([
      prisma.accountCategory.findFirst({ where: { id: data.debitCategoryId, tenantId }, select: { id: true } }),
      prisma.accountCategory.findFirst({ where: { id: data.creditCategoryId, tenantId }, select: { id: true } }),
    ]);
    if (!debitCategory || !creditCategory) throw new Error("Choose categories from this school.");
    const referenceId = randomUUID();
    const pair = await prisma.$transaction((tx) => postPair(tx, {
      tenantId,
      amount,
      description: data.description || null,
      transactionDate: data.transactionDate ? new Date(data.transactionDate) : new Date(),
      debitCategoryId: data.debitCategoryId,
      creditCategoryId: data.creditCategoryId,
      referenceType: "manual",
      referenceId,
      partyType: data.partyType || null,
      partyId: data.partyId || null,
      partyName: data.partyName || null,
      createdById: userId || null,
    }));
    return { debit: mapTransactionOut(pair.debit), credit: mapTransactionOut(pair.credit) };
  }
  const payload = mapTransactionIn(data, tenantId);
  const transaction = await prisma.accountTransaction.create({
    data: payload,
    include: { category: true },
  });
  return mapTransactionOut(transaction);
}

async function getTransactionById(id, tenantId) {
  const transaction = await prisma.accountTransaction.findFirst({
    where: { id, tenantId },
    include: { category: true },
  });
  return mapTransactionOut(transaction);
}

async function getAllTransactions(tenantId, filters = {}) {
  const where = { tenantId };
  if (filters.search) {
    where.description = { contains: filters.search, mode: "insensitive" };
  }
  if (filters.categoryId) {
    where.categoryId = filters.categoryId;
  }
  if (filters.type) {
    where.type = filters.type;
  }
  if (filters.startDate) {
    where.transactionDate = {
      ...(where.transactionDate || {}),
      gte: new Date(filters.startDate),
    };
  }
  if (filters.endDate) {
    where.transactionDate = {
      ...(where.transactionDate || {}),
      lte: new Date(filters.endDate),
    };
  }
  if (filters.isVoided !== undefined) {
    where.isVoided = filters.isVoided === "true";
  }

  const transactions = await prisma.accountTransaction.findMany({
    where,
    orderBy: { transactionDate: "desc" },
    include: { category: true },
  });
  return transactions.map(mapTransactionOut);
}

async function updateTransaction(id, data, tenantId) {
  // Only allow updating non-voided transactions
  const existing = await prisma.accountTransaction.findFirst({
    where: { id, tenantId },
  });
  if (!existing) throw new Error("Transaction not found");
  if (existing.isVoided) throw new Error("Cannot update a voided transaction");

  const payload = {};
  if (data.categoryId !== undefined) payload.categoryId = data.categoryId;
  if (data.type !== undefined) payload.type = data.type;
  if (data.amount !== undefined) payload.amount = data.amount;
  if (data.description !== undefined) payload.description = data.description || null;
  if (data.transactionDate !== undefined) payload.transactionDate = new Date(data.transactionDate);
  if (data.partyType !== undefined) payload.partyType = data.partyType || null;
  if (data.partyId !== undefined) payload.partyId = data.partyId || null;
  if (data.partyName !== undefined) payload.partyName = data.partyName || null;

  const transaction = await prisma.accountTransaction.update({
    where: { id, tenantId },
    data: payload,
    include: { category: true },
  });
  return mapTransactionOut(transaction);
}

async function voidTransaction(id, data, tenantId) {
  const existing = await prisma.accountTransaction.findFirst({
    where: { id, tenantId },
  });
  if (!existing) throw new Error("Transaction not found");
  if (existing.isVoided) throw new Error("Transaction is already voided");

  const voidData = {
    isVoided: true,
    voidReason: data.voidReason || null,
    voidedAt: new Date(),
    voidedById: data.voidedById || null,
  };
  if (existing.referenceType && existing.referenceId) {
    await prisma.accountTransaction.updateMany({
      where: {
        tenantId,
        referenceType: existing.referenceType,
        referenceId: existing.referenceId,
        isVoided: false,
      },
      data: voidData,
    });
  } else {
    await prisma.accountTransaction.update({ where: { id }, data: voidData });
  }
  const transaction = await prisma.accountTransaction.findFirst({
    where: { id, tenantId },
    include: { category: true },
  });
  return mapTransactionOut(transaction);
}

async function deleteTransaction(id, tenantId) {
  const existing = await prisma.accountTransaction.findFirst({
    where: { id, tenantId },
  });
  if (!existing) throw new Error("Transaction not found");
  if (existing.isVoided) throw new Error("Cannot delete a voided transaction. Unvoid it first.");

  await prisma.accountTransaction.delete({ where: { id, tenantId } });
  return { id };
}

// ─── Ledger Summary ────────────────────────────────────────────────────────────

async function getLedgerSummary(tenantId, filters = {}) {
  const where = { tenantId, isVoided: false };
  if (filters.startDate) {
    where.transactionDate = {
      ...(where.transactionDate || {}),
      gte: new Date(filters.startDate),
    };
  }
  if (filters.endDate) {
    where.transactionDate = {
      ...(where.transactionDate || {}),
      lte: new Date(filters.endDate),
    };
  }

  const transactions = await prisma.accountTransaction.findMany({
    where,
    include: { category: true },
  });

  // Group by category
  const categoryMap = {};
  let totalDebit = 0;
  let totalCredit = 0;

  for (const tx of transactions) {
    const catId = tx.categoryId;
    if (!categoryMap[catId]) {
      categoryMap[catId] = {
        categoryId: catId,
        categoryName: tx.category?.name || "Unknown",
        debit: 0,
        credit: 0,
        balance: 0,
      };
    }
    const amount = Number(tx.amount);
    if (tx.type === "debit") {
      categoryMap[catId].debit += amount;
      totalDebit += amount;
    } else {
      categoryMap[catId].credit += amount;
      totalCredit += amount;
    }
  }

  const categorySummaries = Object.values(categoryMap).map((c) => ({
    ...c,
    balance: c.credit - c.debit,
  }));

  return {
    totalDebit,
    totalCredit,
    balance: totalCredit - totalDebit,
    categories: categorySummaries,
  };
}

async function getStatements(tenantId, filters = {}) {
  const range = statementRange(filters.from, filters.to);
  if (!range) return buildStatements([], []);
  const [lines, categories] = await Promise.all([
    prisma.accountTransaction.findMany({
      where: {
        tenantId,
        isVoided: false,
        transactionDate: { gte: range.from, lte: range.to },
      },
      select: {
        categoryId: true,
        type: true,
        amount: true,
        referenceType: true,
        referenceId: true,
        isVoided: true,
      },
    }),
    prisma.accountCategory.findMany({
      where: { tenantId },
      select: { id: true, name: true, group: true },
    }),
  ]);
  return buildStatements(
    lines.map((line) => ({
      categoryId: line.categoryId,
      type: line.type,
      amount: Number(line.amount),
      referenceType: line.referenceType,
      referenceId: line.referenceId,
      isVoided: line.isVoided,
    })),
    categories,
  );
}

export default {
  // Categories
  createCategory,
  getCategoryById,
  getAllCategories,
  updateCategory,
  deleteCategory,
  // Transactions
  createTransaction,
  getTransactionById,
  getAllTransactions,
  updateTransaction,
  voidTransaction,
  deleteTransaction,
  // Summary
  getLedgerSummary,
  getStatements,
};
