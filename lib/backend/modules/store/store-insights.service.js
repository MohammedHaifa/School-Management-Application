import { prisma } from "../../lib/prisma.js";

function money(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.round(v * 100) / 100;
}

function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function endOfDay(d) {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

function resolveRange(filters = {}) {
  const now = new Date();
  const preset = filters.preset || "month";
  let from;
  let to = endOfDay(now);

  if (filters.from && filters.to) {
    from = startOfDay(new Date(filters.from));
    to = endOfDay(new Date(filters.to));
  } else if (preset === "today") {
    from = startOfDay(now);
  } else if (preset === "week") {
    from = startOfDay(now);
    from.setDate(from.getDate() - 6);
  } else if (preset === "year") {
    from = startOfDay(new Date(now.getFullYear(), 0, 1));
  } else {
    from = startOfDay(new Date(now.getFullYear(), now.getMonth(), 1));
  }

  const span = to.getTime() - from.getTime();
  const prevTo = new Date(from.getTime() - 1);
  const prevFrom = new Date(prevTo.getTime() - span);
  return { from, to, prevFrom, prevTo, preset: filters.from ? "custom" : preset };
}

function pctChange(current, previous) {
  if (previous === 0) return current === 0 ? 0 : 100;
  return money(((current - previous) / Math.abs(previous)) * 100);
}

function bucketKey(date, daily) {
  const d = new Date(date);
  if (daily) {
    return d.toISOString().slice(0, 10);
  }
  const jan1 = new Date(d.getFullYear(), 0, 1);
  const week = Math.ceil(((d - jan1) / 86400000 + jan1.getDay() + 1) / 7);
  return `${d.getFullYear()}-W${String(week).padStart(2, "0")}`;
}

function summarizeOrders(orders) {
  let billed = 0;
  let outstanding = 0;
  let cancelledCount = 0;
  let cancelledBilled = 0;
  const active = [];

  for (const order of orders) {
    const total = money(order.totalAmount);
    if (String(order.status).toLowerCase() === "cancelled") {
      cancelledCount += 1;
      cancelledBilled = money(cancelledBilled + total);
      continue;
    }
    billed = money(billed + total);
    const dueLeft = (order.dues || []).reduce((sum, due) => {
      if (due.status === "written_off") return sum;
      return money(sum + money(due.totalDueAmount) - money(due.paidAmount));
    }, 0);
    outstanding = money(outstanding + Math.max(0, dueLeft));
    active.push(order);
  }

  const collected = money(Math.max(0, billed - outstanding));
  return {
    billed,
    collected,
    outstanding,
    salesCount: active.length,
    avgTicket: active.length ? money(billed / active.length) : 0,
    cancelledCount,
    cancelledBilled,
  };
}

export async function getStoreInsights(tenantId, filters = {}) {
  const range = resolveRange(filters);
  const orderWhere = {
    tenantId,
    orderDate: { gte: range.from, lte: range.to },
  };
  if (filters.academicYearId) orderWhere.academicYearId = filters.academicYearId;
  if (filters.customerType) orderWhere.customerType = filters.customerType;
  if (filters.categoryId) {
    orderWhere.items = { some: { product: { categoryId: filters.categoryId } } };
  }

  const prevOrderWhere = {
    tenantId,
    orderDate: { gte: range.prevFrom, lte: range.prevTo },
  };
  if (filters.academicYearId) prevOrderWhere.academicYearId = filters.academicYearId;
  if (filters.customerType) prevOrderWhere.customerType = filters.customerType;
  if (filters.categoryId) {
    prevOrderWhere.items = { some: { product: { categoryId: filters.categoryId } } };
  }

  const [orders, prevOrders, returns, openDues, pendingItems, confirmedOpen, products] = await Promise.all([
    prisma.storeOrder.findMany({
      where: orderWhere,
      include: {
        items: { include: { product: { select: { id: true, categoryId: true, name: true } } } },
        dues: true,
        enrollment: { include: { student: true, section: true } },
      },
      orderBy: { orderDate: "desc" },
    }),
    prisma.storeOrder.findMany({
      where: prevOrderWhere,
      include: { dues: true },
    }),
    prisma.storeReturn.findMany({
      where: { tenantId, returnedAt: { gte: range.from, lte: range.to } },
      select: { refundAmount: true },
    }),
    prisma.storeDue.findMany({
      where: { tenantId, status: { in: ["pending", "partially_paid"] } },
      include: { order: { select: { id: true, orderDate: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.storePendingItem.count({
      where: { tenantId, status: "pending" },
    }),
    prisma.storeOrder.count({
      where: { tenantId, status: { in: ["confirmed", "CONFIRMED"] } },
    }),
    prisma.storeProduct.findMany({
      where: {
        tenantId,
        isActive: true,
        ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
      },
      include: { category: { select: { id: true, name: true } } },
      orderBy: { stockQuantity: "asc" },
    }),
  ]);

  const kpis = summarizeOrders(orders);
  const prev = summarizeOrders(prevOrders);
  const refunded = money(returns.reduce((sum, row) => sum + money(row.refundAmount), 0));

  const daily = range.to.getTime() - range.from.getTime() <= 45 * 86400000;
  const trendMap = new Map();
  for (const order of orders) {
    if (String(order.status).toLowerCase() === "cancelled") continue;
    const key = bucketKey(order.orderDate, daily);
    if (!trendMap.has(key)) trendMap.set(key, { label: key, billed: 0, collected: 0, sales: 0 });
    const bucket = trendMap.get(key);
    const total = money(order.totalAmount);
    const dueLeft = (order.dues || []).reduce((sum, due) => {
      if (due.status === "written_off") return sum;
      return money(sum + money(due.totalDueAmount) - money(due.paidAmount));
    }, 0);
    bucket.billed = money(bucket.billed + total);
    bucket.collected = money(bucket.collected + Math.max(0, total - dueLeft));
    bucket.sales += 1;
  }
  const trend = [...trendMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, value]) => value);

  const methodMap = new Map();
  for (const order of orders) {
    if (String(order.status).toLowerCase() === "cancelled") continue;
    const method = order.paymentMethod || "unpaid";
    if (!methodMap.has(method)) methodMap.set(method, { method, count: 0, amount: 0 });
    const row = methodMap.get(method);
    row.count += 1;
    row.amount = money(row.amount + money(order.totalAmount));
  }
  const paymentMix = [...methodMap.values()].sort((a, b) => b.amount - a.amount);

  const productMap = new Map();
  for (const order of orders) {
    if (String(order.status).toLowerCase() === "cancelled") continue;
    for (const item of order.items || []) {
      if (filters.categoryId && item.product?.categoryId !== filters.categoryId) continue;
      const key = item.productId || item.productName;
      if (!productMap.has(key)) {
        productMap.set(key, {
          productId: item.productId,
          productName: item.productName,
          quantity: 0,
          revenue: 0,
        });
      }
      const row = productMap.get(key);
      const qty = item.isReturned ? 0 : Number(item.quantity || 0);
      row.quantity += qty;
      row.revenue = money(row.revenue + (item.isReturned ? 0 : money(item.totalPrice)));
    }
  }
  const topProducts = [...productMap.values()]
    .filter((row) => row.quantity > 0 || row.revenue > 0)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 10);

  const owedNow = money(
    openDues.reduce((sum, due) => sum + money(due.totalDueAmount) - money(due.paidAmount), 0),
  );
  const topDues = openDues
    .map((due) => ({
      id: due.id,
      orderId: due.orderId,
      name: due.customerName,
      type: due.customerType === "external" ? "Walk-in" : "Student",
      outstanding: money(money(due.totalDueAmount) - money(due.paidAmount)),
      status: due.status,
    }))
    .filter((due) => due.outstanding > 0)
    .sort((a, b) => b.outstanding - a.outstanding)
    .slice(0, 5);

  const outOfStock = products.filter((p) => Number(p.stockQuantity) <= 0).slice(0, 8);
  const lowStock = products.filter((p) => Number(p.stockQuantity) > 0 && Number(p.stockQuantity) <= 5).slice(0, 8);

  const recentSales = orders
    .filter((order) => String(order.status).toLowerCase() !== "cancelled")
    .slice(0, 8)
    .map((order) => ({
      id: order.id,
      date: order.orderDate,
      status: order.status,
      totalAmount: money(order.totalAmount),
      party: order.enrollment?.student
        ? `${order.enrollment.student.firstName} ${order.enrollment.student.lastName}`
        : order.customerName || "Walk-in",
      type: order.customerType === "external" ? "Walk-in" : "Student",
    }));

  return {
    range: {
      preset: range.preset,
      from: range.from.toISOString(),
      to: range.to.toISOString(),
    },
    kpis: {
      billed: kpis.billed,
      collected: kpis.collected,
      outstandingOnSales: kpis.outstanding,
      refunded,
      salesCount: kpis.salesCount,
      avgTicket: kpis.avgTicket,
      change: {
        billed: pctChange(kpis.billed, prev.billed),
        collected: pctChange(kpis.collected, prev.collected),
        salesCount: pctChange(kpis.salesCount, prev.salesCount),
      },
    },
    openWork: {
      duesCount: openDues.length,
      duesAmount: owedNow,
      topDues,
      pendingItems,
      confirmedUncollected: confirmedOpen,
      cancelledCount: kpis.cancelledCount,
      cancelledBilled: kpis.cancelledBilled,
    },
    trend,
    paymentMix,
    topProducts,
    stock: {
      outOfStock: outOfStock.map((p) => ({
        id: p.id,
        name: p.name,
        stockQuantity: p.stockQuantity,
        category: p.category?.name || null,
      })),
      lowStock: lowStock.map((p) => ({
        id: p.id,
        name: p.name,
        stockQuantity: p.stockQuantity,
        category: p.category?.name || null,
      })),
    },
    recentSales,
  };
}
