const LIBRARY_TZ = "Asia/Kolkata";

/**
 * Civil calendar date in Asia/Kolkata as YYYY-MM-DD.
 * Never use Date#toISOString().slice(0, 10) (that is UTC).
 */
export function libraryCalendarDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: LIBRARY_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;
  return `${year}-${month}-${day}`;
}

/**
 * Parse a YYYY-MM-DD string. Rejects anything else.
 * @returns {{ year: number, month: number, day: number }}
 */
export function parseLibraryDate(value) {
  const raw = String(value || "").trim();
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) throw new Error("Date must be YYYY-MM-DD.");
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    throw new Error("Date must be YYYY-MM-DD.");
  }
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    throw new Error("Date must be a real calendar day (YYYY-MM-DD).");
  }
  return { year, month, day };
}

/**
 * Add N civil days to a YYYY-MM-DD string. String arithmetic, not Date math.
 */
export function addDays(isoDate, n) {
  const { year, month, day } = parseLibraryDate(isoDate);
  const utc = new Date(Date.UTC(year, month - 1, day + Number(n || 0)));
  const y = utc.getUTCFullYear();
  const m = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const d = String(utc.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Compare two YYYY-MM-DD strings: -1 / 0 / 1 */
export function compareLibraryDates(a, b) {
  const left = parseLibraryDate(a);
  const right = parseLibraryDate(b);
  const leftKey = left.year * 10000 + left.month * 100 + left.day;
  const rightKey = right.year * 10000 + right.month * 100 + right.day;
  if (leftKey < rightKey) return -1;
  if (leftKey > rightKey) return 1;
  return 0;
}

export function toDateOnly(isoDate) {
  const { year, month, day } = parseLibraryDate(isoDate);
  return new Date(Date.UTC(year, month - 1, day));
}

/** Instant → YYYY-MM-DD in Asia/Kolkata (for issuedAt). */
export function issuedOnDate(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return libraryCalendarDate(date);
}

export function formatDateOnly(value) {
  if (!value) return null;
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
