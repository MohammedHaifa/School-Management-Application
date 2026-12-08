/**
 * One-page student certificate PDF. Header/footer come from the school letterhead;
 * title, body tokens, and signature labels come from the certificate type.
 */
import { loadPrintContext, createPdfContext, addPage, drawTitle, finish, MARGIN, INK, MUTED, pdfSafe } from "./pdf-document.js";
import { prisma } from "../../lib/prisma.js";

export const CERTIFICATE_TOKEN_KEYS = [
  "studentName",
  "admissionNumber",
  "grade",
  "section",
  "dateOfBirth",
  "gender",
  "fatherName",
  "motherName",
  "guardianName",
  "academicYear",
  "issueDate",
  "schoolName",
];

export const SAMPLE_CERTIFICATE_PERSON = {
  studentName: "Aanya Sharma",
  admissionNumber: "EDZ-2024-0142",
  grade: "8",
  section: "A",
  dateOfBirth: "12 Apr 2012",
  gender: "Female",
  fatherName: "Rohit Sharma",
  motherName: "Neha Sharma",
  guardianName: "Rohit Sharma",
  academicYear: "2025-26",
  issueDate: formatDate(new Date()),
  schoolName: "EduX Public School",
};

export function normalizeSignatures(raw) {
  const list = Array.isArray(raw) ? raw : [];
  return list
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean)
    .slice(0, 6)
    .map((item) => item.slice(0, 40));
}

export function fillCertificateTemplate(template, tokens) {
  const data = tokens && typeof tokens === "object" ? tokens : {};
  return String(template || "").replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key) => {
    if (!Object.prototype.hasOwnProperty.call(data, key)) return match;
    const value = data[key];
    if (value == null || String(value).trim() === "") return "—";
    return String(value);
  });
}

export function formatDate(value) {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function fullName(person) {
  return [person?.firstName, person?.middleName, person?.lastName].filter(Boolean).join(" ").trim();
}

export function tokensFromStudent(student, extras = {}) {
  return {
    studentName: fullName(student) || "—",
    admissionNumber: student?.admissionNumber || "—",
    grade: extras.grade || student?.grade?.gradeName || "—",
    section: extras.section || student?.section?.sectionName || "—",
    dateOfBirth: formatDate(student?.dateOfBirth),
    gender: student?.gender || "—",
    fatherName: student?.fatherName || "—",
    motherName: student?.motherName || "—",
    guardianName: student?.guardianName || "—",
    academicYear: extras.academicYear || "—",
    issueDate: extras.issueDate || formatDate(new Date()),
    schoolName: extras.schoolName || "—",
  };
}

function wrapText(font, text, size, maxWidth) {
  const paragraphs = pdfSafe(text).split(/\n/);
  const lines = [];
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) {
      lines.push("");
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const trial = `${current} ${words[i]}`;
      if (font.widthOfTextAtSize(trial, size) <= maxWidth) current = trial;
      else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

export async function loadCertificatePrintContext(tenantId) {
  return loadPrintContext(tenantId);
}

export async function loadCertificateType(tenantId, typeId) {
  if (!typeId) return null;
  return prisma.certificateType.findFirst({
    where: { id: typeId, tenantId },
  });
}

export async function loadCertificateStudent(tenantId, studentId) {
  if (!studentId) return null;
  const [student, activeYear] = await Promise.all([
    prisma.student.findFirst({
      where: { id: studentId, tenantId, deletedAt: null },
      include: {
        grade: { select: { gradeName: true } },
        section: { select: { sectionName: true } },
        enrollments: {
          where: { status: "active" },
          select: {
            academicYear: { select: { name: true, status: true } },
          },
          orderBy: { joinedAt: "desc" },
          take: 3,
        },
      },
    }),
    prisma.academicYear.findFirst({
      where: { tenantId, status: "active" },
      select: { name: true },
    }),
  ]);
  if (!student) return null;

  const enrollmentYear =
    student.enrollments?.find((row) => row.academicYear?.status === "active")?.academicYear?.name ||
    student.enrollments?.[0]?.academicYear?.name ||
    null;

  return {
    student,
    academicYear: enrollmentYear || activeYear?.name || null,
  };
}

export async function buildCertificatePdf({ school, letterhead, type, tokens }) {
  const ctx = await createPdfContext(school, {
    ...letterhead,
    // Certificate types own their signature labels.
    showSignatures: false,
  });
  let { page, y } = addPage(ctx);
  const width = ctx.pageW;
  const contentW = width - MARGIN * 2;
  const title = type.title || type.name || "Certificate";
  y = drawTitle(page, ctx, y, title);

  const filled = fillCertificateTemplate(type.content, tokens);
  const size = 11;
  const lineGap = 6;
  const lines = wrapText(ctx.regular, filled, size, contentW);

  const ensureSpace = (needed) => {
    if (y - needed > MARGIN + 28) return;
    ({ page, y } = addPage(ctx));
    y = drawTitle(page, ctx, y, `${title} (cont.)`);
  };

  for (const line of lines) {
    ensureSpace(size + lineGap);
    if (line) {
      page.drawText(line, { x: MARGIN, y, size, font: ctx.regular, color: INK });
    }
    y -= size + lineGap;
  }

  const signatures = normalizeSignatures(type.signatures);
  if (signatures.length) {
    const sigH = 56;
    ensureSpace(sigH + 8);
    y -= 28;
    const slotW = Math.min(150, contentW / signatures.length - 8);
    const gap = signatures.length > 1 ? (contentW - slotW * signatures.length) / (signatures.length - 1) : 0;
    signatures.forEach((label, index) => {
      let x = MARGIN + index * (slotW + gap);
      if (signatures.length === 1) x = width - MARGIN - slotW;
      if (signatures.length === 2) x = index === 0 ? MARGIN : width - MARGIN - slotW;
      const lineY = y;
      page.drawLine({
        start: { x, y: lineY },
        end: { x: x + slotW, y: lineY },
        thickness: 0.7,
        color: INK,
      });
      const text = pdfSafe(label);
      const tw = ctx.regular.widthOfTextAtSize(text, 8);
      page.drawText(text, {
        x: x + Math.max(0, (slotW - tw) / 2),
        y: lineY - 12,
        size: 8,
        font: ctx.regular,
        color: MUTED,
      });
    });
  }

  finish(ctx);
  return ctx.pdf.save();
}

export function certificateFilename(typeName, studentName) {
  const slug = (value) =>
    String(value || "certificate")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "certificate";
  return `${slug(typeName)}-${slug(studentName)}.pdf`;
}
