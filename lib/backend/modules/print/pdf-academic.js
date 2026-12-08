import { rgb } from "pdf-lib";
import {
  pdfSafe,
  createPdfContext,
  addPage,
  drawTitle,
  drawKv,
  drawTable,
  finish,
  pageW,
  MARGIN,
  INK,
  MUTED,
} from "./pdf-document.js";

const DAYS = [
  { value: 0, label: "Monday", bg: rgb(0.941, 0.976, 1), ink: rgb(0.027, 0.298, 0.475) },
  { value: 1, label: "Tuesday", bg: rgb(0.961, 0.953, 1), ink: rgb(0.357, 0.129, 0.714) },
  { value: 2, label: "Wednesday", bg: rgb(0.941, 0.992, 0.98), ink: rgb(0.067, 0.369, 0.349) },
  { value: 3, label: "Thursday", bg: rgb(1, 0.984, 0.922), ink: rgb(0.573, 0.251, 0.055) },
  { value: 4, label: "Friday", bg: rgb(1, 0.945, 0.949), ink: rgb(0.624, 0.071, 0.224) },
  { value: 5, label: "Saturday", bg: rgb(0.933, 0.949, 1), ink: rgb(0.216, 0.188, 0.639) },
];

const SUBJECT_TONES = [
  { bg: rgb(0.953, 0.949, 1), border: rgb(0.847, 0.812, 0.965), bar: rgb(0.545, 0.361, 0.965), ink: rgb(0.431, 0.251, 0.722) },
  { bg: rgb(0.933, 0.949, 1), border: rgb(0.78, 0.824, 0.988), bar: rgb(0.388, 0.4, 0.945), ink: rgb(0.263, 0.22, 0.792) },
  { bg: rgb(0.941, 0.976, 1), border: rgb(0.733, 0.902, 0.992), bar: rgb(0.055, 0.647, 0.914), ink: rgb(0.027, 0.373, 0.612) },
  { bg: rgb(0.941, 0.992, 0.98), border: rgb(0.6, 0.902, 0.835), bar: rgb(0.078, 0.722, 0.651), ink: rgb(0.067, 0.369, 0.349) },
  { bg: rgb(1, 0.984, 0.922), border: rgb(0.992, 0.902, 0.541), bar: rgb(0.961, 0.62, 0.043), ink: rgb(0.573, 0.251, 0.055) },
  { bg: rgb(1, 0.945, 0.949), border: rgb(0.996, 0.796, 0.824), bar: rgb(0.957, 0.247, 0.369), ink: rgb(0.745, 0.094, 0.216) },
  { bg: rgb(0.992, 0.941, 1), border: rgb(0.965, 0.812, 0.996), bar: rgb(0.851, 0.275, 0.937), ink: rgb(0.635, 0.145, 0.596) },
  { bg: rgb(0.925, 0.992, 0.961), border: rgb(0.655, 0.953, 0.816), bar: rgb(0.063, 0.725, 0.506), ink: rgb(0.027, 0.373, 0.275) },
];

const PERIOD_ACCENT = {
  class: rgb(0.055, 0.647, 0.914),
  break: rgb(0.984, 0.749, 0.141),
  lunch: rgb(0.976, 0.451, 0.086),
  sports: rgb(0.063, 0.725, 0.506),
  leisure: rgb(0.655, 0.545, 0.98),
  study_hour: rgb(0.024, 0.714, 0.831),
};

const GAP_FILL = {
  break: { bg: rgb(1, 0.973, 0.882), border: rgb(0.984, 0.831, 0.302), ink: rgb(0.706, 0.325, 0.035) },
  lunch: { bg: rgb(1, 0.953, 0.878), border: rgb(0.992, 0.729, 0.455), ink: rgb(0.761, 0.255, 0.047) },
};

const GRID_LINE = rgb(0.886, 0.906, 0.941);
const PERIOD_BG = rgb(0.973, 0.976, 0.984);
const EMPTY_BG = rgb(0.976, 0.98, 0.988);
const WHITE = rgb(1, 1, 1);

const PERIOD_LABELS = {
  class: "Class",
  break: "Break",
  lunch: "Lunch",
  sports: "Sports",
  leisure: "Leisure",
  study_hour: "Study hour",
};

function minutesToClock(mins) {
  if (mins == null || mins === "") return "—";
  if (typeof mins === "string" && mins.includes(":")) return mins;
  const n = Number(mins);
  if (!Number.isFinite(n)) return "—";
  const h = Math.floor(n / 60);
  const m = n % 60;
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

function statusMark(status) {
  const key = String(status || "").toLowerCase();
  if (key === "present") return "P";
  if (key === "absent") return "A";
  if (key === "late") return "L";
  if (key === "half_day" || key === "half-day") return "H";
  if (key === "excused") return "E";
  if (key === "leave") return "LV";
  return status ? String(status).slice(0, 1).toUpperCase() : "";
}

function markForDay(attendance, enrollmentId, dateStr) {
  const types = attendance?.[dateStr];
  if (!types) return "";
  const marks = Object.values(types)
    .map((byEnrollment) => statusMark(byEnrollment?.[enrollmentId]))
    .filter(Boolean);
  return [...new Set(marks)].join("/");
}

export async function buildSectionResultsPdf({ school, letterhead, payload }) {
  const ctx = await createPdfContext(school, letterhead);
  const pageCtx = addPage(ctx, { landscape: payload.papers?.length > 6 });
  const examName = payload.examName || payload.schedule?.name || "Results";
  let y = drawTitle(pageCtx.page, ctx, pageCtx.y, "Results");
  y = drawKv(pageCtx.page, ctx, y, [
    { label: "Exam", value: examName },
    { label: "Section", value: payload.schedule?.sectionName || "—" },
    { label: "Students", value: String(payload.results?.length || 0) },
    { label: "Date", value: new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) },
  ]);
  y -= 6;

  const papers = payload.papers || [];
  const paperShare = papers.length ? Math.min(0.08, 0.48 / papers.length) : 0;
  const columns = [
    { key: "rank", label: "Rk", width: 0.05 },
    { key: "roll", label: "Roll", width: 0.08 },
    { key: "name", label: "Student", width: 0.22 },
    ...papers.map((p, i) => ({
      key: `p${i}`,
      label: p.subjectName,
      width: paperShare,
      align: "right",
    })),
    { key: "total", label: "Total", width: 0.08, align: "right" },
    { key: "pct", label: "%", width: 0.07, align: "right" },
    { key: "result", label: "Result", width: 0.08 },
  ];
  const nameWidth = 1 - columns.reduce((s, c) => s + (c.key === "name" ? 0 : c.width), 0);
  columns.find((c) => c.key === "name").width = Math.max(0.16, nameWidth);

  const rows = (payload.results || []).map((r) => {
    const row = {
      rank: String(r.rank ?? ""),
      roll: r.rollNumber || "—",
      name: r.studentName,
      total: `${r.totalMarks}/${r.totalMaxMarks}`,
      pct: r.percentage == null ? "—" : String(r.percentage),
      result: r.isPassed ? "Pass" : "Fail",
    };
    papers.forEach((p, i) => {
      const sm = (r.subjectMarks || []).find((s) => s.paperId === p.paperId);
      row[`p${i}`] = sm?.isAbsent ? "AB" : sm?.marksObtained == null ? "—" : String(sm.marksObtained);
    });
    return row;
  });

  drawTable(pageCtx, ctx, y, columns, rows);
  finish(ctx);
  return ctx.pdf.save();
}

export async function buildStudentReportCardPdf({ school, letterhead, examName, child }) {
  const ctx = await createPdfContext(school, letterhead);
  const pageCtx = addPage(ctx);
  let y = drawTitle(pageCtx.page, ctx, pageCtx.y, "Report card");
  y = drawKv(pageCtx.page, ctx, y, [
    { label: "Student", value: child.studentName },
    { label: "Exam", value: examName || child.scheduleName || "—" },
    { label: "Class", value: [child.gradeName, child.sectionName, child.rollNumber ? `Roll #${child.rollNumber}` : ""].filter(Boolean).join(" · ") || "—" },
    { label: "Result", value: child.isPassed == null ? "—" : child.isPassed ? "Pass" : "Fail" },
    { label: "Total", value: `${child.totalMarks}/${child.totalMaxMarks}` },
    { label: "Percentage", value: child.percentage == null ? "—" : `${child.percentage}%` },
  ]);
  y -= 8;
  drawTable(
    pageCtx,
    ctx,
    y,
    [
      { key: "subject", label: "Subject", width: 0.4 },
      { key: "max", label: "Max", width: 0.15, align: "right" },
      { key: "pass", label: "Pass", width: 0.15, align: "right" },
      { key: "got", label: "Obtained", width: 0.3, align: "right" },
    ],
    (child.subjects || child.subjectMarks || []).map((s) => ({
      subject: s.subjectName,
      max: String(s.maxMarks),
      pass: String(s.passMarks ?? "—"),
      got: s.isAbsent ? "AB" : s.marksObtained == null ? "—" : String(s.marksObtained),
    })),
  );
  finish(ctx);
  return ctx.pdf.save();
}

export async function buildExamTimetablePdf({ school, letterhead, schedule }) {
  const ctx = await createPdfContext(school, letterhead);
  const pageCtx = addPage(ctx);
  const examName = schedule.exam?.name || schedule.name || "Exam";
  let y = drawTitle(pageCtx.page, ctx, pageCtx.y, "Exam timetable");
  y = drawKv(pageCtx.page, ctx, y, [
    { label: "Exam", value: examName },
    { label: "Section", value: schedule.section?.sectionName || "—" },
    {
      label: "Dates",
      value:
        schedule.startDate && schedule.endDate
          ? `${new Date(schedule.startDate).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} - ${new Date(schedule.endDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`
          : "—",
    },
    { label: "Status", value: schedule.status || "—" },
  ]);
  y -= 8;
  drawTable(
    pageCtx,
    ctx,
    y,
    [
      { key: "date", label: "Date", width: 0.18 },
      { key: "subject", label: "Subject", width: 0.28 },
      { key: "time", label: "Time", width: 0.22 },
      { key: "room", label: "Room", width: 0.14 },
      { key: "marks", label: "Marks", width: 0.18, align: "right" },
    ],
    (schedule.papers || []).map((p) => ({
      date: p.examDate
        ? new Date(p.examDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
        : "—",
      subject: p.sectionSubject?.subject?.subjectName || "—",
      time: `${minutesToClock(p.startTime)} - ${minutesToClock(p.endTime)}`,
      room: p.room || "—",
      marks: `${p.maxMarks}`,
    })),
  );
  finish(ctx);
  return ctx.pdf.save();
}

export async function buildAttendanceRegisterPdf({
  school,
  letterhead,
  sectionName,
  month,
  year,
  enrollments,
  attendance,
}) {
  const ctx = await createPdfContext(school, letterhead);
  const pageCtx = addPage(ctx, { landscape: true });
  const monthLabel = new Date(year, month - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  let y = drawTitle(pageCtx.page, ctx, pageCtx.y, "Attendance register");
  y = drawKv(pageCtx.page, ctx, y, [
    { label: "Section", value: sectionName || "—" },
    { label: "Month", value: monthLabel },
    { label: "Students", value: String(enrollments?.length || 0) },
    { label: "Key", value: "P present  A absent  L late  H half  E excused" },
  ]);
  y -= 6;

  const days = new Date(year, month, 0).getDate();
  const dayWidth = 0.72 / days;
  const columns = [
    { key: "roll", label: "Roll", width: 0.07 },
    { key: "name", label: "Student", width: 0.21 },
    ...Array.from({ length: days }, (_, i) => ({
      key: `d${i + 1}`,
      label: String(i + 1),
      width: dayWidth,
      align: "right",
    })),
  ];
  const rows = (enrollments || []).map((e) => {
    const row = { roll: e.rollNumber || "—", name: e.studentName };
    for (let d = 1; d <= days; d++) {
      const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      row[`d${d}`] = markForDay(attendance, e.enrollmentId, dateStr);
    }
    return row;
  });
  drawTable(pageCtx, ctx, y, columns, rows);
  finish(ctx);
  return ctx.pdf.save();
}

export async function buildStudentAttendancePdf({ school, letterhead, student, marks, month, year, stats }) {
  const ctx = await createPdfContext(school, letterhead);
  const pageCtx = addPage(ctx);
  const monthLabel = new Date(year, month - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  const name = student
    ? [student.firstName, student.middleName, student.lastName].filter(Boolean).join(" ")
    : "Student";
  const classLabel = [
    student?.gradeName,
    student?.sectionName,
    student?.rollNumber ? `Roll #${student.rollNumber}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const summary = stats
    ? `P ${stats.present ?? 0}  A ${stats.absent ?? 0}  L ${stats.late ?? 0}  ${stats.percentage ?? 0}%`
    : "—";
  let y = drawTitle(pageCtx.page, ctx, pageCtx.y, "Attendance sheet");
  y = drawKv(pageCtx.page, ctx, y, [
    { label: "Student", value: name },
    { label: "Month", value: monthLabel },
    { label: "Class", value: classLabel || "—" },
    { label: "Admission", value: student?.admissionNumber || "—" },
    { label: "Summary", value: summary },
  ]);
  y -= 8;
  drawTable(
    pageCtx,
    ctx,
    y,
    [
      { key: "date", label: "Date", width: 0.25 },
      { key: "session", label: "Session", width: 0.35 },
      { key: "status", label: "Status", width: 0.4 },
    ],
    (marks || []).map((m) => ({
      date: m.date ? new Date(m.date).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "—",
      session: m.attendanceType || m.sessionLabel || "—",
      status: String(m.status || "—").replaceAll("_", " "),
    })),
  );
  finish(ctx);
  return ctx.pdf.save();
}

function resolvePeriods(periods, entries) {
  if (periods?.length) {
    return [...periods].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  }
  const map = new Map();
  for (const entry of entries || []) {
    const period = entry.period;
    const id = entry.periodId || period?.id;
    if (!id || map.has(id)) continue;
    map.set(id, {
      id,
      name: period?.name || "Period",
      type: period?.type || "class",
      startTime: period?.startTime,
      endTime: period?.endTime,
      sortOrder: period?.sortOrder ?? 0,
    });
  }
  return [...map.values()].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
}

function toneForSubject(name) {
  let hash = 0;
  const label = String(name || "");
  for (let i = 0; i < label.length; i += 1) hash = (hash * 31 + label.charCodeAt(i)) >>> 0;
  return SUBJECT_TONES[hash % SUBJECT_TONES.length];
}

function fitLine(font, text, size, maxWidth) {
  let drawn = pdfSafe(text);
  if (!drawn) return "";
  if (font.widthOfTextAtSize(drawn, size) <= maxWidth) return drawn;
  while (drawn.length > 1 && font.widthOfTextAtSize(`${drawn}...`, size) > maxWidth) {
    drawn = drawn.slice(0, -1);
  }
  return drawn.length > 1 ? `${drawn}...` : drawn;
}

function drawCentered(page, font, text, size, color, x, baseline, width) {
  const line = fitLine(font, text, size, width - 8);
  if (!line) return;
  const textWidth = font.widthOfTextAtSize(line, size);
  page.drawText(line, { x: x + (width - textWidth) / 2, y: baseline, size, font, color });
}

function roundedPath(x, y, w, h, r) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  return [
    `M ${x + radius} ${y}`,
    `L ${x + w - radius} ${y}`,
    `Q ${x + w} ${y} ${x + w} ${y + radius}`,
    `L ${x + w} ${y + h - radius}`,
    `Q ${x + w} ${y + h} ${x + w - radius} ${y + h}`,
    `L ${x + radius} ${y + h}`,
    `Q ${x} ${y + h} ${x} ${y + h - radius}`,
    `L ${x} ${y + radius}`,
    `Q ${x} ${y} ${x + radius} ${y}`,
    "Z",
  ].join(" ");
}

function fillRoundRect(page, x, y, w, h, radius, color, border) {
  if (w <= 0 || h <= 0) return;
  page.drawSvgPath(roundedPath(x, y, w, h, radius), {
    color,
    borderColor: border || color,
    borderWidth: border ? 0.8 : 0,
  });
}

function entryOn(entries, periodId, day) {
  return (entries || []).find(
    (entry) => (entry.periodId || entry.period?.id) === periodId && Number(entry.dayOfWeek) === day,
  );
}

function isGap(type) {
  return type === "break" || type === "lunch";
}

function rowSizes(period, cells) {
  if (isGap(period.type)) return { min: 24, ideal: 32 };
  if (cells.some((entry) => entry?.room)) return { min: 48, ideal: 56 };
  if (cells.some(Boolean)) return { min: 40, ideal: 50 };
  return { min: 32, ideal: 40 };
}

function gridBottom(ctx) {
  return MARGIN + (ctx.letterhead?.showSignatures ? 56 : 12);
}

function drawMetaLine(page, ctx, y, sectionName, academicYearName) {
  const text = [sectionName, academicYearName].filter(Boolean).join("   |   ") || "Weekly grid";
  const size = 11;
  const width = ctx.bold.widthOfTextAtSize(pdfSafe(text), size);
  page.drawText(pdfSafe(text), {
    x: (pageW(ctx) - width) / 2,
    y,
    size,
    font: ctx.bold,
    color: INK,
  });
  return y - 16;
}

function drawDayHeader(page, ctx, top, tableX, periodW, dayW) {
  const height = 26;
  const bottom = top - height;
  page.drawRectangle({
    x: tableX,
    y: bottom,
    width: periodW,
    height,
    color: rgb(0.945, 0.961, 0.976),
    borderColor: GRID_LINE,
    borderWidth: 0.6,
  });
  drawCentered(page, ctx.bold, "Period / Day", 8, rgb(0.2, 0.255, 0.333), tableX, bottom + 10, periodW);
  DAYS.forEach((day, index) => {
    const x = tableX + periodW + index * dayW;
    page.drawRectangle({
      x,
      y: bottom,
      width: dayW,
      height,
      color: day.bg,
      borderColor: GRID_LINE,
      borderWidth: 0.6,
    });
    drawCentered(page, ctx.bold, day.label, 9, day.ink, x, bottom + 10, dayW);
  });
  return bottom;
}

function drawPeriodLabel(page, ctx, x, bottom, width, height, period) {
  const accent = PERIOD_ACCENT[period.type] || PERIOD_ACCENT.class;
  const gap = GAP_FILL[period.type];
  page.drawRectangle({
    x,
    y: bottom,
    width,
    height,
    color: gap?.bg || PERIOD_BG,
    borderColor: GRID_LINE,
    borderWidth: 0.6,
  });
  page.drawRectangle({ x, y: bottom, width: 4, height, color: accent });
  const textX = x + 10;
  const maxW = width - 16;
  page.drawText(fitLine(ctx.bold, period.name || "Period", 9, maxW), {
    x: textX,
    y: bottom + height - 15,
    size: 9,
    font: ctx.bold,
    color: INK,
  });
  if (height >= 34) {
    page.drawText(fitLine(ctx.regular, `${minutesToClock(period.startTime)} - ${minutesToClock(period.endTime)}`, 7, maxW), {
      x: textX,
      y: bottom + (height >= 46 ? height - 27 : 6),
      size: 7,
      font: ctx.regular,
      color: MUTED,
    });
  }
  if (period.type && period.type !== "class" && height >= 46) {
    page.drawText(fitLine(ctx.bold, PERIOD_LABELS[period.type] || period.type, 6.5, maxW), {
      x: textX,
      y: bottom + 6,
      size: 6.5,
      font: ctx.bold,
      color: gap?.ink || accent,
    });
  }
}

function drawClassCard(page, ctx, x, bottom, width, height, entry) {
  const subject = entry?.sectionSubject?.subject?.subjectName || "Class";
  const teacher = entry?.teacherAssignment?.teacher?.fullName || "";
  const room = entry?.room || "";
  const tone = toneForSubject(subject);
  const inset = 3;
  const cardX = x + inset;
  const cardY = bottom + inset;
  const cardW = width - inset * 2;
  const cardH = height - inset * 2;
  fillRoundRect(page, cardX, cardY, cardW, cardH, 5, tone.bg, tone.border);
  page.drawRectangle({
    x: cardX + 5,
    y: cardY + cardH - 4,
    width: Math.max(8, cardW - 10),
    height: 3,
    color: tone.bar,
  });
  const textX = cardX + 6;
  const maxW = cardW - 12;
  page.drawText(fitLine(ctx.bold, subject, 8, maxW), {
    x: textX,
    y: cardY + cardH - 16,
    size: 8,
    font: ctx.bold,
    color: tone.ink,
  });
  if (teacher && cardH >= 34) {
    page.drawText(fitLine(ctx.regular, teacher, 7, maxW), {
      x: textX,
      y: cardY + cardH - 27,
      size: 7,
      font: ctx.regular,
      color: MUTED,
    });
  }
  if (room && cardH >= 44) {
    page.drawText(fitLine(ctx.italic, room, 7, maxW), {
      x: textX,
      y: cardY + 6,
      size: 7,
      font: ctx.italic,
      color: MUTED,
    });
  }
}

function drawGapCell(page, ctx, x, bottom, width, height, period) {
  const gap = GAP_FILL[period.type] || GAP_FILL.break;
  const inset = 3;
  fillRoundRect(page, x + inset, bottom + inset, width - inset * 2, height - inset * 2, 5, gap.bg, gap.border);
  drawCentered(
    page,
    ctx.bold,
    PERIOD_LABELS[period.type] || period.name || "Break",
    8,
    gap.ink,
    x,
    bottom + height / 2 - 3,
    width,
  );
}

function drawEmptyCell(page, x, bottom, width, height) {
  page.drawRectangle({
    x,
    y: bottom,
    width,
    height,
    color: EMPTY_BG,
    borderColor: GRID_LINE,
    borderWidth: 0.6,
  });
  const inset = 4;
  page.drawRectangle({
    x: x + inset,
    y: bottom + inset,
    width: width - inset * 2,
    height: height - inset * 2,
    borderColor: rgb(0.886, 0.91, 0.941),
    borderWidth: 0.6,
    color: WHITE,
  });
}

function drawVisualGrid(pageCtx, ctx, startY, periods, entries) {
  const tableX = MARGIN;
  const tableW = pageW(ctx) - MARGIN * 2;
  const periodW = 118;
  const dayW = (tableW - periodW) / DAYS.length;
  const bottomLimit = gridBottom(ctx);
  const prepared = periods.map((period) => {
    const cells = DAYS.map((day) => entryOn(entries, period.id, day.value));
    return { period, cells, ...rowSizes(period, cells) };
  });
  const headerH = 26;
  const firstAvailable = startY - bottomLimit;
  const minTotal = headerH + prepared.reduce((sum, row) => sum + row.min, 0);
  const idealTotal = headerH + prepared.reduce((sum, row) => sum + row.ideal, 0);
  if (minTotal <= firstAvailable) {
    const target = Math.min(idealTotal, firstAvailable - 1);
    const flex = idealTotal - minTotal || 1;
    const extra = target - minTotal;
    for (const row of prepared) row.height = row.min + ((row.ideal - row.min) * extra) / flex;
  } else {
    for (const row of prepared) row.height = row.min;
  }

  let page = pageCtx.page;
  let y = startY;

  const nextPage = () => {
    const added = addPage(ctx, { landscape: true });
    page = added.page;
    y = added.y;
  };

  const paintHeader = () => {
    if (y - headerH < bottomLimit) nextPage();
    y = drawDayHeader(page, ctx, y, tableX, periodW, dayW);
  };

  paintHeader();
  for (const row of prepared) {
    if (y - row.height < bottomLimit) {
      nextPage();
      paintHeader();
    }
    const bottom = y - row.height;
    drawPeriodLabel(page, ctx, tableX, bottom, periodW, row.height, row.period);
    row.cells.forEach((entry, index) => {
      const x = tableX + periodW + index * dayW;
      if (isGap(row.period.type) && !entry) {
        drawGapCell(page, ctx, x, bottom, dayW, row.height, row.period);
        return;
      }
      if (!entry) {
        drawEmptyCell(page, x, bottom, dayW, row.height);
        return;
      }
      page.drawRectangle({
        x,
        y: bottom,
        width: dayW,
        height: row.height,
        color: WHITE,
        borderColor: GRID_LINE,
        borderWidth: 0.6,
      });
      drawClassCard(page, ctx, x, bottom, dayW, row.height, entry);
    });
    y = bottom;
  }
}

export async function buildClassTimetablePdf({
  school,
  letterhead,
  sectionName,
  academicYearName,
  periods,
  entries,
}) {
  const ctx = await createPdfContext(school, letterhead);
  const pageCtx = addPage(ctx, { landscape: true });
  const sorted = resolvePeriods(periods, entries);
  let y = drawTitle(pageCtx.page, ctx, pageCtx.y, "Class timetable");
  y = drawMetaLine(pageCtx.page, ctx, y, sectionName, academicYearName);

  if (!sorted.length) {
    pageCtx.page.drawText("No periods found for the selected structure.", {
      x: MARGIN,
      y: y - 8,
      size: 10,
      font: ctx.regular,
      color: MUTED,
    });
    finish(ctx);
    return ctx.pdf.save();
  }

  drawVisualGrid(pageCtx, ctx, y - 6, sorted, entries);
  finish(ctx);
  return ctx.pdf.save();
}
