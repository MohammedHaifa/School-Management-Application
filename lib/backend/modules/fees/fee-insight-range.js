import { money } from "./fee-totals.js";

const STANDARD_MODES = ["cash", "upi", "bank_transfer", "card", "cheque", "online"];

export function pctChange(current, previous) {
  if (previous === 0) return current === 0 ? 0 : 100;
  return money(((current - previous) / Math.abs(previous)) * 100);
}

/** Calendar date from `yyyy-MM-dd` (or an ISO string's date part), in local time. */
export function parseInsightDate(value, end) {
  if (!value) return null;
  const match = String(value).slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    return end
      ? new Date(year, month - 1, day, 23, 59, 59, 999)
      : new Date(year, month - 1, day, 0, 0, 0, 0);
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  if (end) parsed.setHours(23, 59, 59, 999);
  else parsed.setHours(0, 0, 0, 0);
  return parsed;
}

export function customRange(fromValue, toValue) {
  const start = parseInsightDate(fromValue, false);
  const end = parseInsightDate(toValue, true);
  if (!start || !end) return null;
  if (start <= end) return { from: start, to: end };
  return {
    from: parseInsightDate(toValue, false),
    to: parseInsightDate(fromValue, true),
  };
}

function emptyMode() {
  return { count: 0, gross: 0, refunded: 0 };
}

function methodOfPayment(payment) {
  return payment?.paymentMethod || "other";
}

function methodOfRefund(refund) {
  return refund?.payment?.paymentMethod || refund?.paymentMethod || "other";
}

function accumulateModes(payments, refunds) {
  const map = new Map();
  const ensure = (method) => {
    const key = method || "other";
    if (!map.has(key)) map.set(key, emptyMode());
    return map.get(key);
  };
  for (const payment of payments || []) {
    const row = ensure(methodOfPayment(payment));
    row.count += 1;
    row.gross = money(row.gross + money(payment.amountPaid));
  }
  for (const refund of refunds || []) {
    const row = ensure(methodOfRefund(refund));
    row.refunded = money(row.refunded + money(refund.amount));
  }
  return map;
}

/**
 * Net collected per payment mode for this window, with the previous window
 * and each mode's share of positive collections.
 */
export function buildPaymentMix({ payments, refunds, previousPayments, previousRefunds }) {
  const current = accumulateModes(payments, refunds);
  const previous = accumulateModes(previousPayments, previousRefunds);
  const methods = new Set([...STANDARD_MODES, ...current.keys(), ...previous.keys()]);
  const rows = [...methods].map((method) => {
    const now = current.get(method) || emptyMode();
    const prev = previous.get(method) || emptyMode();
    const amount = money(now.gross - now.refunded);
    const previousAmount = money(prev.gross - prev.refunded);
    return {
      method,
      count: now.count,
      amount,
      gross: now.gross,
      refunded: now.refunded,
      previous: previousAmount,
      change: pctChange(amount, previousAmount),
      percent: 0,
    };
  });
  const base = rows.reduce((sum, row) => sum + Math.max(0, row.amount), 0);
  for (const row of rows) {
    row.percent = base > 0 ? money((Math.max(0, row.amount) / base) * 100) : 0;
  }
  rows.sort((a, b) => b.amount - a.amount || b.count - a.count || a.method.localeCompare(b.method));
  return rows.filter(
    (row) =>
      STANDARD_MODES.includes(row.method) ||
      row.amount !== 0 ||
      row.count !== 0 ||
      row.refunded !== 0 ||
      row.previous !== 0,
  );
}

function dueTime(value) {
  if (!value) return Number.POSITIVE_INFINITY;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? Number.POSITIVE_INFINITY : time;
}

function termLabel(name) {
  const label = String(name || "").trim().replace(/\s+/g, " ");
  return label || "Term";
}

/**
 * Fee terms belong to a section, so "Term 1" is a different row in every class.
 * The insights card is school-wide, so rows that share a name are one term.
 */
export function rollupTermsByName(termRows) {
  const ordered = [...(termRows || [])].sort(
    (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || dueTime(a.dueDate) - dueTime(b.dueDate),
  );
  const groups = new Map();
  for (const term of ordered) {
    const name = termLabel(term?.name);
    const key = name.toLowerCase();
    let group = groups.get(key);
    if (!group) {
      group = {
        id: key,
        name,
        dueDate: term?.dueDate || null,
        sortOrder: term?.sortOrder ?? 0,
        expected: 0,
        collected: 0,
      };
      groups.set(key, group);
    }
    group.expected = money(group.expected + money(term?.expected));
    group.collected = money(group.collected + money(term?.collected));
    if ((term?.sortOrder ?? 0) < group.sortOrder) group.sortOrder = term.sortOrder ?? 0;
    if (dueTime(term?.dueDate) < dueTime(group.dueDate)) group.dueDate = term.dueDate;
  }
  return [...groups.values()]
    .sort((a, b) => a.sortOrder - b.sortOrder || dueTime(a.dueDate) - dueTime(b.dueDate) || a.name.localeCompare(b.name))
    .map((row) => ({
      id: row.id,
      name: row.name,
      dueDate: row.dueDate,
      expected: row.expected,
      collected: row.collected,
      percent: row.expected > 0 ? money((row.collected / row.expected) * 100) : 0,
    }));
}
