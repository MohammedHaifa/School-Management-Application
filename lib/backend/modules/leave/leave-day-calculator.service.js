import { prisma } from "../../lib/prisma.js";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAY_LOOKUP = Object.fromEntries(
  ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((day) => [
    day.toLowerCase(),
    day,
  ]),
);

function normalizeWorkingDays(days) {
  if (!Array.isArray(days)) return ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
  const seen = new Set();
  const out = [];
  for (const raw of days) {
    const mapped = DAY_LOOKUP[String(raw || "").trim().toLowerCase()];
    if (!mapped || seen.has(mapped)) continue;
    seen.add(mapped);
    out.push(mapped);
  }
  return out;
}

function toDateKey(value) {
  if (!value) return null;
  if (typeof value === "string") return value.slice(0, 10);
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

function utcWeekdayName(dateKey) {
  const [y, m, day] = dateKey.split("-").map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, day)).getUTCDay()];
}

function addUtcDays(dateKey, n) {
  const [y, m, day] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day + n)).toISOString().slice(0, 10);
}

function compareKeys(a, b) {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/**
 * Working-day fraction for one calendar date, using UTC date keys only.
 */
export function fractionForCalendarDay({
  dateKey,
  startKey,
  endKey,
  startFraction = "full_day",
  endFraction = "full_day",
  workingDays,
  allowSaturdayHalfDay,
  holiday,
}) {
  const dayOfWeek = utcWeekdayName(dateKey);
  const isHoliday = !!(holiday && holiday.fullDay !== false);
  if (isHoliday) {
    return { dayFraction: 0, isWorkingDay: workingDays.includes(dayOfWeek), isHoliday: true };
  }

  const isWorkingDay = workingDays.includes(dayOfWeek);
  let dayFraction = 0;
  if (isWorkingDay) {
    dayFraction = dayOfWeek === "Saturday" && allowSaturdayHalfDay ? 0.5 : 1.0;
  } else if (dayOfWeek === "Saturday" && allowSaturdayHalfDay) {
    dayFraction = 0.5;
  }

  // Same start and end date is one day of leave, even on a weekend.
  if (dayFraction === 0 && dateKey === startKey && dateKey === endKey) {
    dayFraction = 1.0;
  }

  const isFirstDay = dateKey === startKey;
  const isLastDay = dateKey === endKey;
  if (isFirstDay && isLastDay) {
    if (startFraction === "first_half" && endFraction === "second_half") {
      dayFraction = Math.min(dayFraction, 1.0);
    } else if (startFraction === "first_half" || startFraction === "second_half") {
      dayFraction = Math.min(dayFraction, 0.5);
    }
  } else if (isFirstDay && startFraction === "second_half") {
    dayFraction = Math.min(dayFraction, 0.5);
  } else if (isLastDay && endFraction === "first_half") {
    dayFraction = Math.min(dayFraction, 0.5);
  }

  return { dayFraction, isWorkingDay, isHoliday: false };
}

/** Which half of the day a request occupies on dateKey. */
export function occupiedHalf(startKey, endKey, startFraction, endFraction, dateKey) {
  if (!dateKey || dateKey < startKey || dateKey > endKey) return null;
  if (dateKey === startKey && dateKey === endKey) {
    if (startFraction === "first_half" && endFraction === "second_half") return "full_day";
    if (startFraction === "first_half" || startFraction === "second_half") return startFraction;
    return "full_day";
  }
  if (dateKey === startKey) return startFraction || "full_day";
  if (dateKey === endKey) return endFraction || "full_day";
  return "full_day";
}

export function halvesClash(a, b) {
  if (!a || !b) return false;
  if (a === "full_day" || b === "full_day") return true;
  return a === b;
}

class LeaveDayCalculator {
  async calculateDays(params) {
    const {
      tenantId,
      startDate,
      endDate,
      startFraction = "full_day",
      endFraction = "full_day",
      academicYearId,
    } = params;

    const startKey = toDateKey(startDate);
    const endKey = toDateKey(endDate);
    if (!startKey || !endKey) throw new Error("Start and end dates are required.");
    if (compareKeys(endKey, startKey) < 0) {
      throw new Error("End date cannot be before start date.");
    }

    let rangeStart = startKey;
    let rangeEnd = endKey;

    if (academicYearId) {
      const ay = await prisma.academicYear.findFirst({
        where: { id: academicYearId, tenantId },
        select: { startDate: true, endDate: true },
      });
      if (ay?.startDate) {
        const ayStart = toDateKey(ay.startDate);
        if (ayStart && rangeStart < ayStart) rangeStart = ayStart;
      }
      if (ay?.endDate) {
        const ayEnd = toDateKey(ay.endDate);
        if (ayEnd && rangeEnd > ayEnd) rangeEnd = ayEnd;
      }
      if (compareKeys(rangeEnd, rangeStart) < 0) {
        return { calculatedDays: 0, breakdown: [] };
      }
    }

    const config = await prisma.tenantLeaveConfiguration.findUnique({
      where: { tenantId },
    });

    const workingDays = normalizeWorkingDays(config?.workingDays);
    const allowSaturdayHalfDay = !!config?.allowSaturdayHalfDay;

    const holidays = await prisma.holiday.findMany({
      where: {
        tenantId,
        date: {
          gte: new Date(`${rangeStart}T00:00:00.000Z`),
          lte: new Date(`${rangeEnd}T00:00:00.000Z`),
        },
        type: { not: "optional" },
        ...(academicYearId ? { OR: [{ academicYearId }, { academicYearId: null }] } : {}),
      },
      select: { date: true, name: true, type: true, fullDay: true },
    });

    const holidayMap = new Map();
    for (const h of holidays) {
      holidayMap.set(toDateKey(h.date), h);
    }

    const breakdown = [];
    let totalDays = 0;
    let current = rangeStart;
    while (compareKeys(current, rangeEnd) <= 0) {
      const holiday = holidayMap.get(current);
      const { dayFraction, isWorkingDay, isHoliday } = fractionForCalendarDay({
        dateKey: current,
        startKey,
        endKey,
        startFraction,
        endFraction,
        workingDays,
        allowSaturdayHalfDay,
        holiday,
      });

      if (dayFraction > 0) totalDays += dayFraction;
      breakdown.push({
        date: current,
        fraction: dayFraction,
        isWorkingDay,
        isHoliday,
        holidayName: holiday?.name || null,
      });
      current = addUtcDays(current, 1);
    }

    totalDays = Math.round(totalDays * 10) / 10;
    return { calculatedDays: totalDays, breakdown };
  }
}

export default new LeaveDayCalculator();
