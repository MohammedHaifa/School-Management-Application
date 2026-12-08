import {
  PDFDocument,
  StandardFonts,
  clip,
  endPath,
  popGraphicsState,
  pushGraphicsState,
  rectangle,
  rgb,
} from "pdf-lib";
import {
  idCardFieldRows,
  normalizeIdCardTemplate,
  SAMPLE_ID_CARD_PERSON,
} from "../../../print/id-card-model.js";
import { idCardImageKind } from "../../../print/id-card-batch.js";
import { schoolIdentityFromTenant } from "./letterhead.js";
import { pdfSafe } from "./pdf-document.js";

export { normalizeIdCardTemplate, SAMPLE_ID_CARD_PERSON };

function hexRgb(hex) {
  const h = String(hex || "").replace("#", "");
  if (h.length !== 6) return rgb(0.12, 0.23, 0.54);
  return rgb(
    parseInt(h.slice(0, 2), 16) / 255,
    parseInt(h.slice(2, 4), 16) / 255,
    parseInt(h.slice(4, 6), 16) / 255,
  );
}

const CARD_W = 242.65;
const CARD_H = 153.07;
const PAGE_W = 595.28;
const PAGE_H = 841.89;
const INK = rgb(0.08, 0.1, 0.16);
const MUTED = rgb(0.35, 0.38, 0.45);
const WHITE = rgb(1, 1, 1);
const PHOTO_BG = rgb(0.92, 0.93, 0.96);
const LINE = rgb(0.82, 0.84, 0.88);
const CROP = rgb(0.22, 0.24, 0.28);

function initialsFromName(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return "ST";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ""}${parts[parts.length - 1][0] || ""}`.toUpperCase();
}

export function mapEnrollmentToCardPerson(enrollment, photoUrl = null) {
  const student = enrollment?.student || {};
  const first = student.firstName || "";
  const last = student.lastName || "";
  const fullName = [first, student.middleName, last].filter(Boolean).join(" ");
  const dob = student.dateOfBirth
    ? new Date(student.dateOfBirth).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : null;
  return {
    fullName: fullName || "Student",
    admissionNumber: student.admissionNumber || null,
    classSection: [enrollment?.grade?.gradeName, enrollment?.section?.sectionName]
      .filter(Boolean)
      .join(" - ") || null,
    rollNumber: enrollment?.rollNumber || null,
    bloodGroup: student.bloodGroup || null,
    dateOfBirth: dob,
    guardianName: student.guardianName || student.fatherName || student.motherName || null,
    emergencyPhone: student.guardianContact || student.fatherPhone || student.motherPhone || null,
    academicYear: enrollment?.academicYear?.name || null,
    initials: initialsFromName(fullName || first),
    enrollmentId: enrollment?.id || null,
    studentId: student.id || null,
    courseId: enrollment?.grade?.courseId || null,
    gradeId: enrollment?.grade?.id || enrollment?.gradeId || null,
    gradeName: enrollment?.grade?.gradeName || null,
    sectionId: enrollment?.section?.id || enrollment?.sectionId || null,
    sectionName: enrollment?.section?.sectionName || null,
    photoUrl: photoUrl || null,
  };
}

function fitText(text, font, size, maxWidth) {
  const safe = pdfSafe(text || "");
  if (!safe) return "";
  if (!maxWidth || font.widthOfTextAtSize(safe, size) <= maxWidth) return safe;
  let shown = safe;
  while (shown.length > 1 && font.widthOfTextAtSize(`${shown}...`, size) > maxWidth) {
    shown = shown.slice(0, -1);
  }
  return shown.length ? `${shown}...` : "";
}

function drawFit(page, text, opts) {
  const shown = fitText(text, opts.font, opts.size, opts.maxWidth);
  if (!shown) return;
  page.drawText(shown, {
    x: opts.x,
    y: opts.y,
    size: opts.size,
    font: opts.font,
    color: opts.color,
  });
}

function drawShell(page, x, y) {
  page.drawRectangle({
    x,
    y,
    width: CARD_W,
    height: CARD_H,
    color: WHITE,
    borderColor: LINE,
    borderWidth: 0.8,
  });
}

function drawCoverImage(page, image, x, y, w, h) {
  const sourceW = image.width || 1;
  const sourceH = image.height || 1;
  const scale = Math.max(w / sourceW, h / sourceH);
  const drawnW = sourceW * scale;
  const drawnH = sourceH * scale;
  page.pushOperators(pushGraphicsState(), rectangle(x, y, w, h), clip(), endPath());
  page.drawImage(image, {
    x: x + (w - drawnW) / 2,
    y: y + (h - drawnH) / 2,
    width: drawnW,
    height: drawnH,
  });
  page.pushOperators(popGraphicsState());
}

function drawInitials(page, fonts, person, color, x, y, w, h) {
  page.drawRectangle({ x, y, width: w, height: h, color: PHOTO_BG });
  const text = pdfSafe(person.initials || "ST").slice(0, 3) || "ST";
  const size = Math.min(14, Math.max(8, h * 0.28));
  const tw = fonts.bold.widthOfTextAtSize(text, size);
  page.drawText(text, {
    x: x + Math.max(0, (w - tw) / 2),
    y: y + (h - size) / 2 + 1,
    size,
    font: fonts.bold,
    color,
  });
}

function drawPhotoOrInitials(page, fonts, person, color, x, y, w, h) {
  if (person?.photoImage) {
    page.drawRectangle({ x, y, width: w, height: h, color: PHOTO_BG });
    drawCoverImage(page, person.photoImage, x, y, w, h);
    return;
  }
  drawInitials(page, fonts, person, color, x, y, w, h);
}

function drawFieldRows(page, fonts, rows, x, topY, bottomY, width, columns) {
  const list = Array.isArray(rows) ? rows.filter((row) => row?.value) : [];
  if (!list.length || topY - bottomY < 8 || width < 24) return;
  const cols = columns === 2 ? 2 : 1;
  const available = topY - bottomY;
  const maxPerCol = Math.max(1, Math.floor(available / 8));
  const shown = list.slice(0, maxPerCol * cols);
  const perCol = Math.ceil(shown.length / cols);
  const step = Math.min(11, available / perCol);
  const colW = cols === 2 ? (width - 8) / 2 : width;
  const gap = cols === 2 ? 8 : 0;

  for (let col = 0; col < cols; col += 1) {
    const slice = shown.slice(col * perCol, (col + 1) * perCol);
    let rowY = topY;
    for (const row of slice) {
      const label = fitText(row.label, fonts.regular, 6.5, Math.min(62, colW * 0.46));
      const lw = label ? fonts.regular.widthOfTextAtSize(label, 6.5) : 0;
      if (label) {
        page.drawText(label, {
          x: x + col * (colW + gap),
          y: rowY,
          size: 6.5,
          font: fonts.regular,
          color: MUTED,
        });
      }
      drawFit(page, row.value, {
        x: x + col * (colW + gap) + lw + 3,
        y: rowY,
        size: 7,
        font: fonts.bold,
        color: INK,
        maxWidth: Math.max(12, colW - lw - 3),
      });
      rowY -= step;
    }
  }
}

function validityLine(template) {
  if (template.validThrough) return `Valid through ${template.validThrough}`;
  return template.extraLine || "";
}

function contentBox(template, x, photoW) {
  const photoLeft = template.layout !== "photo-right";
  const showPhoto = Boolean(template.showPhoto);
  const contentX = showPhoto && photoLeft ? x + photoW + 8 : x + 8;
  const contentRight = showPhoto && !photoLeft ? x + CARD_W - photoW - 6 : x + CARD_W - 8;
  return { photoLeft, showPhoto, contentX, contentW: Math.max(70, contentRight - contentX) };
}

function drawClassic(page, fonts, school, template, person, x, y) {
  const accent = hexRgb(template.accent);
  const photoW = 78;
  const { photoLeft, showPhoto, contentX, contentW } = contentBox(template, x, photoW);
  drawShell(page, x, y);

  if (showPhoto) {
    const px = photoLeft ? x : x + CARD_W - photoW;
    page.drawRectangle({ x: px, y, width: photoW, height: CARD_H, color: accent });
    drawPhotoOrInitials(page, fonts, person, accent, px + 10, y + 38, 58, 70);
    if (person.academicYear) {
      drawFit(page, person.academicYear, {
        x: px + 8,
        y: y + 16,
        size: 7,
        font: fonts.regular,
        color: WHITE,
        maxWidth: photoW - 16,
      });
    }
  }

  drawFit(page, school.schoolName || "School", {
    x: contentX,
    y: y + CARD_H - 18,
    size: 8,
    font: fonts.bold,
    color: accent,
    maxWidth: contentW,
  });
  if (template.headerText) {
    drawFit(page, template.headerText, {
      x: contentX,
      y: y + CARD_H - 29,
      size: 7,
      font: fonts.regular,
      color: MUTED,
      maxWidth: contentW,
    });
  }
  drawFit(page, person.fullName, {
    x: contentX,
    y: y + CARD_H - 48,
    size: 11,
    font: fonts.bold,
    color: INK,
    maxWidth: contentW,
  });
  drawFieldRows(page, fonts, idCardFieldRows(template, person), contentX, y + CARD_H - 64, y + 18, contentW, 1);
  const foot = validityLine(template);
  if (foot) {
    drawFit(page, foot, {
      x: contentX,
      y: y + 8,
      size: 6.5,
      font: fonts.regular,
      color: MUTED,
      maxWidth: contentW,
    });
  }
}

function drawBanner(page, fonts, school, template, person, x, y) {
  const accent = hexRgb(template.accent);
  const photoLeft = template.layout !== "photo-right";
  const showPhoto = Boolean(template.showPhoto);
  drawShell(page, x, y);
  const bandH = 34;
  page.drawRectangle({
    x: x + 0.8,
    y: y + CARD_H - bandH,
    width: CARD_W - 1.6,
    height: bandH - 0.8,
    color: accent,
  });
  drawFit(page, school.schoolName || "School", {
    x: x + 10,
    y: y + CARD_H - 15,
    size: 9,
    font: fonts.bold,
    color: WHITE,
    maxWidth: CARD_W - 20,
  });
  if (template.headerText) {
    drawFit(page, template.headerText, {
      x: x + 10,
      y: y + CARD_H - 27,
      size: 7,
      font: fonts.regular,
      color: WHITE,
      maxWidth: CARD_W - 20,
    });
  }

  const nameY = y + CARD_H - bandH - 14;
  drawFit(page, person.fullName, {
    x: x + 10,
    y: nameY,
    size: 11,
    font: fonts.bold,
    color: INK,
    maxWidth: CARD_W - 20,
  });

  const photoW = 54;
  const photoH = 62;
  const photoX = photoLeft ? x + 10 : x + CARD_W - 10 - photoW;
  const photoY = y + 20;
  if (showPhoto) {
    drawPhotoOrInitials(page, fonts, person, accent, photoX, photoY, photoW, photoH);
  }

  const contentX = showPhoto && photoLeft ? photoX + photoW + 8 : x + 10;
  const contentRight = showPhoto && !photoLeft ? photoX - 8 : x + CARD_W - 10;
  drawFieldRows(
    page,
    fonts,
    idCardFieldRows(template, person),
    contentX,
    nameY - 14,
    y + 18,
    Math.max(70, contentRight - contentX),
    1,
  );
  const foot = validityLine(template);
  if (foot) {
    drawFit(page, foot, {
      x: x + 10,
      y: y + 8,
      size: 6.5,
      font: fonts.regular,
      color: MUTED,
      maxWidth: CARD_W - 20,
    });
  }
}

function drawSplit(page, fonts, school, template, person, x, y) {
  const accent = hexRgb(template.accent);
  const photoLeft = template.layout !== "photo-right";
  const showPhoto = Boolean(template.showPhoto);
  drawShell(page, x, y);
  const panelH = 62;
  page.drawRectangle({
    x: x + 0.8,
    y: y + CARD_H - panelH,
    width: CARD_W - 1.6,
    height: panelH - 0.8,
    color: accent,
  });

  const photoW = 48;
  const photoX = photoLeft ? x + 8 : x + CARD_W - 8 - photoW;
  const photoY = y + CARD_H - panelH + 7;
  if (showPhoto) {
    page.drawRectangle({
      x: photoX - 2,
      y: photoY - 2,
      width: photoW + 4,
      height: 52,
      color: WHITE,
    });
    drawPhotoOrInitials(page, fonts, person, accent, photoX, photoY, photoW, 48);
  }

  const textX = showPhoto && photoLeft ? photoX + photoW + 8 : x + 10;
  const textRight = showPhoto && !photoLeft ? photoX - 6 : x + CARD_W - 8;
  const textW = Math.max(60, textRight - textX);
  drawFit(page, school.schoolName || "School", {
    x: textX,
    y: y + CARD_H - 20,
    size: 9,
    font: fonts.bold,
    color: WHITE,
    maxWidth: textW,
  });
  if (template.headerText) {
    drawFit(page, template.headerText, {
      x: textX,
      y: y + CARD_H - 34,
      size: 7,
      font: fonts.regular,
      color: WHITE,
      maxWidth: textW,
    });
  }

  const nameY = y + CARD_H - panelH - 16;
  drawFit(page, person.fullName, {
    x: x + 10,
    y: nameY,
    size: 11,
    font: fonts.bold,
    color: INK,
    maxWidth: CARD_W - 20,
  });
  drawFieldRows(
    page,
    fonts,
    idCardFieldRows(template, person),
    x + 10,
    nameY - 13,
    y + 16,
    CARD_W - 20,
    2,
  );
  const foot = validityLine(template);
  if (foot) {
    drawFit(page, foot, {
      x: x + 10,
      y: y + 6,
      size: 6,
      font: fonts.regular,
      color: MUTED,
      maxWidth: CARD_W - 20,
    });
  }
}

function drawQuiet(page, fonts, school, template, person, x, y) {
  const accent = hexRgb(template.accent);
  const photoW = 50;
  const showPhoto = Boolean(template.showPhoto);
  const photoLeft = template.layout !== "photo-right";
  drawShell(page, x, y);
  page.drawRectangle({ x: x + 0.8, y: y + 0.8, width: 6, height: CARD_H - 1.6, color: accent });

  if (showPhoto) {
    const photoX = photoLeft ? x + 16 : x + CARD_W - 12 - photoW;
    drawPhotoOrInitials(page, fonts, person, accent, photoX, y + CARD_H - 74, photoW, 60);
  }

  const contentX = showPhoto && photoLeft ? x + 16 + photoW + 8 : x + 16;
  const contentRight = showPhoto && !photoLeft ? x + CARD_W - 12 - photoW - 8 : x + CARD_W - 12;
  const contentW = Math.max(70, contentRight - contentX);

  drawFit(page, school.schoolName || "School", {
    x: contentX,
    y: y + CARD_H - 16,
    size: 8,
    font: fonts.bold,
    color: accent,
    maxWidth: contentW,
  });
  if (template.headerText) {
    drawFit(page, template.headerText, {
      x: contentX,
      y: y + CARD_H - 28,
      size: 7,
      font: fonts.regular,
      color: MUTED,
      maxWidth: contentW,
    });
  }
  const nameY = y + CARD_H - 46;
  drawFit(page, person.fullName, {
    x: contentX,
    y: nameY,
    size: 12,
    font: fonts.bold,
    color: INK,
    maxWidth: contentW,
  });
  page.drawRectangle({
    x: contentX,
    y: nameY - 5,
    width: Math.min(42, contentW),
    height: 1.6,
    color: accent,
  });
  drawFieldRows(
    page,
    fonts,
    idCardFieldRows(template, person),
    contentX,
    nameY - 16,
    y + 16,
    contentW,
    1,
  );
  const foot = validityLine(template);
  if (foot) {
    drawFit(page, foot, {
      x: contentX,
      y: y + 7,
      size: 6.5,
      font: fonts.regular,
      color: MUTED,
      maxWidth: contentW,
    });
  }
}

function addressLine(address) {
  if (!address || typeof address !== "object") return "";
  return [address.street, address.city, address.state, address.zip].filter(Boolean).join(", ");
}

function backLines(school, template) {
  return [template.extraLine, template.footerText, addressLine(school.contactAddress), school.contactPhone, school.contactEmail]
    .map((line) => (line == null ? "" : String(line).trim()))
    .filter(Boolean);
}

function drawQrBox(page, fonts, person, x, y) {
  page.drawRectangle({
    x,
    y,
    width: 46,
    height: 46,
    borderColor: INK,
    borderWidth: 0.8,
  });
  drawFit(page, person.admissionNumber || "ID", {
    x,
    y: y - 11,
    size: 6,
    font: fonts.regular,
    color: MUTED,
    maxWidth: 46,
  });
}

function drawBackLines(page, fonts, lines, x, startY, width) {
  let cursor = startY;
  for (const line of lines.slice(0, 5)) {
    drawFit(page, line, {
      x,
      y: cursor,
      size: 7,
      font: fonts.regular,
      color: INK,
      maxWidth: width,
    });
    cursor -= 12;
  }
}

function drawCardBack(page, fonts, school, template, person, x, y) {
  const accent = hexRgb(template.accent);
  const format = template.format;
  drawShell(page, x, y);
  const lines = backLines(school, template);

  if (format === "quiet") {
    page.drawRectangle({ x: x + 0.8, y: y + 0.8, width: 6, height: CARD_H - 1.6, color: accent });
    drawFit(page, school.schoolName || "School", {
      x: x + 16,
      y: y + CARD_H - 18,
      size: 8,
      font: fonts.bold,
      color: accent,
      maxWidth: CARD_W - 28,
    });
    const textX = template.showQr ? x + 70 : x + 16;
    if (template.showQr) drawQrBox(page, fonts, person, x + 16, y + 42);
    drawBackLines(page, fonts, lines, textX, y + CARD_H - 36, CARD_W - (textX - x) - 12);
    return;
  }

  if (format === "split") {
    page.drawRectangle({ x: x + 0.8, y: y + 0.8, width: CARD_W - 1.6, height: 24, color: accent });
    drawFit(page, school.schoolName || "School", {
      x: x + 10,
      y: y + 9,
      size: 8,
      font: fonts.bold,
      color: WHITE,
      maxWidth: CARD_W - 20,
    });
    const textX = template.showQr ? x + 68 : x + 12;
    if (template.showQr) drawQrBox(page, fonts, person, x + 12, y + 48);
    drawBackLines(page, fonts, lines, textX, y + CARD_H - 20, CARD_W - (textX - x) - 12);
    return;
  }

  const bandH = format === "banner" ? 36 : 28;
  page.drawRectangle({
    x: x + 0.8,
    y: y + CARD_H - bandH,
    width: CARD_W - 1.6,
    height: bandH - 0.8,
    color: accent,
  });
  drawFit(page, school.schoolName || "School", {
    x: x + 10,
    y: y + CARD_H - (format === "banner" ? 16 : 18),
    size: 8,
    font: fonts.bold,
    color: WHITE,
    maxWidth: CARD_W - 20,
  });
  if (format === "banner" && template.headerText) {
    drawFit(page, template.headerText, {
      x: x + 10,
      y: y + CARD_H - 28,
      size: 7,
      font: fonts.regular,
      color: WHITE,
      maxWidth: CARD_W - 20,
    });
  }
  const textX = template.showQr ? x + 70 : x + 12;
  if (template.showQr) drawQrBox(page, fonts, person, x + 12, y + 36);
  drawBackLines(page, fonts, lines, textX, y + CARD_H - bandH - 16, CARD_W - (textX - x) - 12);
}

function drawCard(page, fonts, school, template, person, x, y) {
  if (template.format === "banner") {
    drawBanner(page, fonts, school, template, person, x, y);
    return;
  }
  if (template.format === "split") {
    drawSplit(page, fonts, school, template, person, x, y);
    return;
  }
  if (template.format === "quiet") {
    drawQuiet(page, fonts, school, template, person, x, y);
    return;
  }
  drawClassic(page, fonts, school, template, person, x, y);
}

async function embedFonts(pdf) {
  return {
    regular: await pdf.embedFont(StandardFonts.Helvetica),
    bold: await pdf.embedFont(StandardFonts.HelveticaBold),
  };
}

function drawCropMarks(page, x, y) {
  const len = 7;
  const gap = 1.75;
  const right = x + CARD_W;
  const top = y + CARD_H;
  const tick = (x1, y1, x2, y2) => {
    page.drawLine({
      start: { x: x1, y: y1 },
      end: { x: x2, y: y2 },
      thickness: 0.45,
      color: CROP,
    });
  };
  tick(x - gap - len, top, x - gap, top);
  tick(x, top + gap, x, top + gap + len);
  tick(right + gap, top, right + gap + len, top);
  tick(right, top + gap, right, top + gap + len);
  tick(x - gap - len, y, x - gap, y);
  tick(x, y - gap - len, x, y - gap);
  tick(right + gap, y, right + gap + len, y);
  tick(right, y - gap - len, right, y - gap);
}

async function embedPersonPhoto(pdf, person, cache) {
  if (!person?.photoBytes || cache.has(person)) return cache.get(person) || null;
  let image = null;
  try {
    const kind = idCardImageKind(person.photoBytes);
    if (kind === "png") image = await pdf.embedPng(person.photoBytes);
    else if (kind === "jpg") image = await pdf.embedJpg(person.photoBytes);
  } catch {
    image = null;
  }
  cache.set(person, image);
  return image;
}

export async function buildIdCardSheetPdf({ school, template, people }) {
  const card = normalizeIdCardTemplate(template);
  const identity = school || { schoolName: "School" };
  const list = Array.isArray(people) && people.length ? people : [SAMPLE_ID_CARD_PERSON];
  const pdf = await PDFDocument.create();
  const fonts = await embedFonts(pdf);
  const photoCache = new Map();
  const cols = 2;
  const rows = 4;
  const perPage = cols * rows;
  const gapX = 28;
  const gapY = 22;
  const marginX = (PAGE_W - cols * CARD_W - (cols - 1) * gapX) / 2;
  const marginY = (PAGE_H - rows * CARD_H - (rows - 1) * gapY) / 2;

  const place = async (page, person, indexOnPage, draw) => {
    const col = indexOnPage % cols;
    const row = Math.floor(indexOnPage / cols);
    const px = marginX + col * (CARD_W + gapX);
    const py = PAGE_H - marginY - (row + 1) * CARD_H - row * gapY;
    const photoImage = card.showPhoto ? await embedPersonPhoto(pdf, person, photoCache) : null;
    const drawnPerson = photoImage ? { ...person, photoImage } : person;
    draw(page, fonts, identity, card, drawnPerson, px, py);
    drawCropMarks(page, px, py);
  };

  for (let i = 0; i < list.length; i += perPage) {
    const page = pdf.addPage([PAGE_W, PAGE_H]);
    const chunk = list.slice(i, i + perPage);
    for (let idx = 0; idx < chunk.length; idx += 1) {
      await place(page, chunk[idx], idx, drawCard);
    }
  }

  if (card.sides === "front-back") {
    for (let i = 0; i < list.length; i += perPage) {
      const page = pdf.addPage([PAGE_W, PAGE_H]);
      const chunk = list.slice(i, i + perPage);
      for (let idx = 0; idx < chunk.length; idx += 1) {
        await place(page, chunk[idx], indexOnBack(idx, cols), drawCardBack);
      }
    }
  }

  return pdf.save();
}

function indexOnBack(indexOnPage, cols) {
  const row = Math.floor(indexOnPage / cols);
  const col = indexOnPage % cols;
  return row * cols + (cols - 1 - col);
}

export async function loadIdCardContext(tenantId) {
  const { prisma } = await import("../../lib/prisma.js");
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: {
      schoolName: true,
      logo: true,
      caption: true,
      contactPhone: true,
      contactEmail: true,
      contactAddress: true,
      idCardTemplate: true,
    },
  });
  if (!tenant) return null;
  return {
    school: schoolIdentityFromTenant(tenant),
    template: normalizeIdCardTemplate(tenant.idCardTemplate),
  };
}


