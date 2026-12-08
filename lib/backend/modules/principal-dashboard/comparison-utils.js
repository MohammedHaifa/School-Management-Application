/** Comparable calendar-month windows, clamped for shorter months. */
export function monthComparisonWindow(now = new Date()) {
  const currentStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const previousStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const previousLastDay = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
  const previousEnd = now.getDate() > previousLastDay
    ? currentStart
    : new Date(now.getFullYear(), now.getMonth() - 1, now.getDate(), now.getHours(), now.getMinutes(), now.getSeconds(), now.getMilliseconds());
  return { currentStart, currentEnd: now, previousStart, previousEnd };
}
export function comparison(current, previous, { label, description, unit = '%', positiveIsGood = true } = {}) {
  if (current == null || previous == null) return { value: null, unit, label, description, positiveIsGood };
  const value = unit === '%' ? (previous > 0 ? (current - previous) / previous * 100 : null) : current - previous;
  return { value: value == null ? null : Math.round(value * 10) / 10, unit, label, description, positiveIsGood };
}
