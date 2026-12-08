/**
 * Server-side A4 PDF builder. Streams in memory — nothing is stored.
 */
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { normalizeLetterhead, schoolIdentityFromTenant } from "./letterhead.js";

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 48;
const INK = rgb(0.12, 0.12, 0.14);
const MUTED = rgb(0.35, 0.35, 0.38);

function pdfSafe(value) {
  return String(value ?? "")
    .replace(/₹/g, "Rs.")
    .replace(/[^\x09\x0A\x0D\x20-\x7E]/g, (ch) => {
      const map = { "—": "-", "–": "-", "’": "'", "‘": "'", "“": '"', "”": '"', "·": "-" };
      return map[ch] ?? " ";
    });
}

function money(value) {
  const amount = Number(value || 0);
  return `Rs. ${amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fallbackReceiptNumber(payment) {
  const suffix = String(payment?.id || "").replace(/-/g, "").slice(0, 8).toUpperCase();
  const date = payment?.paymentDate ? new Date(payment.paymentDate) : null;
  if (!date || Number.isNaN(date.getTime())) return `RCP-${suffix}`;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `RCP-${year}${month}${day}-${suffix}`;
}

function formatAddress(address) {
  if (!address || typeof address !== "object") return "";
  return [address.street, address.city, address.state, address.zip].filter(Boolean).join(", ");
}

function wrap(font, text, size, maxWidth) {
  const words = pdfSafe(text).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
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
  return lines;
}

async function embedLogo(pdf, url) {
  if (!url) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes[0] === 0x89 && bytes[1] === 0x50) return pdf.embedPng(bytes);
    if (bytes[0] === 0xff && bytes[1] === 0xd8) return pdf.embedJpg(bytes);
    return null;
  } catch {
    return null;
  }
}

async function createPdfContext(school, letterhead) {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const italic = await pdf.embedFont(StandardFonts.HelveticaOblique);
  const logo = letterhead.showLogo ? await embedLogo(pdf, school.logo) : null;
  return {
    pdf,
    regular,
    bold,
    italic,
    logo,
    school,
    letterhead,
    pageW: PAGE_W,
    pageH: PAGE_H,
  };
}

function addPage(ctx, opts = {}) {
  const landscape = opts.landscape != null ? Boolean(opts.landscape) : pageW(ctx) > pageH(ctx);
  ctx.pageW = landscape ? PAGE_H : PAGE_W;
  ctx.pageH = landscape ? PAGE_W : PAGE_H;
  const page = ctx.pdf.addPage([ctx.pageW, ctx.pageH]);
  return { page, y: drawLetterhead(ctx, page) };
}

function pageW(ctx) {
  return ctx.pageW || PAGE_W;
}

function pageH(ctx) {
  return ctx.pageH || PAGE_H;
}

function drawLetterhead(ctx, page) {
  const { school, letterhead, regular, bold, italic, logo } = ctx;
  const width = pageW(ctx);
  const height = pageH(ctx);
  const contentW = width - MARGIN * 2;
  let y = height - MARGIN;
  const centered = letterhead.logoPosition === "center";
  const logoSize = 46;

  if (logo && centered) {
    page.drawImage(logo, {
      x: (width - logoSize) / 2,
      y: y - logoSize,
      width: logoSize,
      height: logoSize,
    });
    y -= logoSize + 8;
  }

  const textX = logo && !centered ? MARGIN + logoSize + 12 : MARGIN;
  const textW = logo && !centered ? contentW - logoSize - 12 : contentW;
  if (logo && !centered) {
    page.drawImage(logo, {
      x: MARGIN,
      y: y - logoSize,
      width: logoSize,
      height: logoSize,
    });
  }

  let textY = y;
  const drawLines = (font, size, color, text, gap = 3) => {
    if (!text) return;
    const lines = wrap(font, text, size, textW);
    for (const line of lines) {
      const w = font.widthOfTextAtSize(line, size);
      const x = centered ? (width - w) / 2 : textX;
      page.drawText(line, { x, y: textY - size, size, font, color });
      textY -= size + gap;
    }
  };

  if (letterhead.showName) drawLines(bold, 16, INK, school.schoolName, 4);
  if (letterhead.showCaption) drawLines(italic, 10, MUTED, school.caption);
  if (letterhead.extraLine?.trim()) drawLines(bold, 9, INK, letterhead.extraLine.trim());
  if (letterhead.showAddress) drawLines(regular, 9, MUTED, formatAddress(school.contactAddress));
  const contact = [
    letterhead.showPhone ? school.contactPhone : "",
    letterhead.showEmail ? school.contactEmail : "",
  ]
    .filter(Boolean)
    .join("  |  ");
  drawLines(regular, 9, MUTED, contact);

  const blockBottom = logo && !centered ? Math.min(textY, y - logoSize) : textY;
  y = blockBottom - 10;
  page.drawLine({
    start: { x: MARGIN, y },
    end: { x: width - MARGIN, y },
    thickness: 1.4,
    color: INK,
  });
  return y - 22;
}

function drawTitle(page, ctx, y, title) {
  const label = pdfSafe(title).toUpperCase();
  const size = 12;
  const w = ctx.bold.widthOfTextAtSize(label, size);
  page.drawText(label, { x: (pageW(ctx) - w) / 2, y, size, font: ctx.bold, color: INK });
  return y - 22;
}

function drawKv(page, ctx, y, pairs) {
  const colW = (pageW(ctx) - MARGIN * 2) / 2;
  let leftY = y;
  let rightY = y;
  pairs.forEach((pair, i) => {
    const isLeft = i % 2 === 0;
    const x = isLeft ? MARGIN : MARGIN + colW;
    let cursor = isLeft ? leftY : rightY;
    page.drawText(pdfSafe(pair.label).toUpperCase(), {
      x,
      y: cursor,
      size: 8,
      font: ctx.regular,
      color: MUTED,
    });
    cursor -= 13;
    page.drawText(pdfSafe(pair.value || "—"), {
      x,
      y: cursor,
      size: 11,
      font: ctx.bold,
      color: INK,
    });
    cursor -= 18;
    if (isLeft) leftY = cursor;
    else rightY = cursor;
  });
  return Math.min(leftY, rightY);
}

function drawTable(pageCtx, ctx, y, columns, rows) {
  const contentW = pageW(ctx) - MARGIN * 2;
  const headerSize = 8;
  const rowSize = 9;
  const colXs = [];
  let x = MARGIN;
  for (const col of columns) {
    colXs.push(x);
    x += contentW * col.width;
  }

  const ensureSpace = (needed) => {
    if (y < MARGIN + 70 + needed) {
      const next = addPage(ctx);
      pageCtx.page = next.page;
      y = next.y;
    }
  };

  const drawHeader = () => {
    columns.forEach((col, i) => {
      const text = pdfSafe(col.label).toUpperCase();
      const tx = col.align === "right" ? colXs[i] + contentW * col.width - ctx.bold.widthOfTextAtSize(text, headerSize) : colXs[i];
      pageCtx.page.drawText(text, { x: tx, y, size: headerSize, font: ctx.bold, color: MUTED });
    });
    y -= 4;
    pageCtx.page.drawLine({
      start: { x: MARGIN, y },
      end: { x: pageW(ctx) - MARGIN, y },
      thickness: 0.8,
      color: INK,
    });
    y -= 14;
  };

  ensureSpace(40);
  drawHeader();

  for (const row of rows) {
    ensureSpace(16);
    columns.forEach((col, i) => {
      const text = pdfSafe(row[col.key] ?? "");
      const maxW = contentW * col.width - 4;
      let drawn = text;
      while (drawn.length > 1 && ctx.regular.widthOfTextAtSize(drawn, rowSize) > maxW) {
        drawn = `${drawn.slice(0, -2)}…`;
      }
      const tx =
        col.align === "right"
          ? colXs[i] + contentW * col.width - ctx.regular.widthOfTextAtSize(drawn, rowSize)
          : colXs[i];
      pageCtx.page.drawText(drawn, { x: tx, y, size: rowSize, font: ctx.regular, color: INK });
    });
    y -= 14;
  }
  return y;
}

function drawFooter(ctx, page) {
  const { letterhead, regular } = ctx;
  const width = pageW(ctx);
  if (letterhead.showSignatures) {
    const y = MARGIN + 36;
    const w = 130;
    page.drawLine({ start: { x: MARGIN, y }, end: { x: MARGIN + w, y }, thickness: 0.7, color: INK });
    page.drawLine({
      start: { x: width - MARGIN - w, y },
      end: { x: width - MARGIN, y },
      thickness: 0.7,
      color: INK,
    });
    page.drawText(pdfSafe(letterhead.leftSignatureLabel || "Signature"), {
      x: MARGIN,
      y: y - 12,
      size: 8,
      font: regular,
      color: MUTED,
    });
    const right = pdfSafe(letterhead.rightSignatureLabel || "Signature");
    page.drawText(right, {
      x: width - MARGIN - regular.widthOfTextAtSize(right, 8),
      y: y - 12,
      size: 8,
      font: regular,
      color: MUTED,
    });
  }
  if (letterhead.footerText?.trim()) {
    const text = pdfSafe(letterhead.footerText.trim());
    const size = 8;
    const w = regular.widthOfTextAtSize(text, size);
    page.drawText(text, { x: (width - w) / 2, y: MARGIN - 4, size, font: regular, color: MUTED });
  }
}

function finish(ctx) {
  for (const page of ctx.pdf.getPages()) drawFooter(ctx, page);
}

export async function buildFeeReceiptPdf({ school, letterhead, payment }) {
  const ctx = await createPdfContext(school, letterhead);
  const { page, y: afterHead } = addPage(ctx);
  let y = drawTitle(page, ctx, afterHead, "Fee receipt");
  const student = payment.studentFee?.enrollment?.student;
  const studentName = student ? `${student.firstName || ""} ${student.lastName || ""}`.trim() : "—";
  y = drawKv(page, ctx, y, [
    { label: "Receipt", value: payment.receiptNumber || fallbackReceiptNumber(payment) },
    {
      label: "Date",
      value: payment.paymentDate
        ? new Date(payment.paymentDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
        : "—",
    },
    { label: "Student", value: studentName || "—" },
    { label: "Amount", value: money(payment.amountPaid) },
    { label: "Method", value: (payment.paymentMethod || "—").replaceAll("_", " ") },
    { label: "Status", value: payment.status || "—" },
    { label: "Term", value: payment.term?.name || "—" },
    { label: "Transaction ID", value: payment.transactionId || "—" },
  ]);
  if (payment.remarks) {
    y -= 6;
    page.drawText(pdfSafe(`Note: ${payment.remarks}`), { x: MARGIN, y, size: 9, font: ctx.regular, color: MUTED });
  }
  finish(ctx);
  return ctx.pdf.save();
}

export async function buildFeeStatementPdf({ school, letterhead, child }) {
  const ctx = await createPdfContext(school, letterhead);
  const pageCtx = addPage(ctx);
  let y = drawTitle(pageCtx.page, ctx, pageCtx.y, "Fee statement");
  const classLine = [child.gradeName, child.sectionName, child.rollNumber ? `Roll #${child.rollNumber}` : ""]
    .filter(Boolean)
    .join(" · ");
  y = drawKv(pageCtx.page, ctx, y, [
    { label: "Student", value: child.studentName },
    { label: "Date", value: new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) },
    { label: "Class", value: classLine || "—" },
    { label: "Balance", value: money(child.balance) },
    { label: "Negotiated", value: money(child.totalNegotiatedFee) },
    { label: "Paid", value: money(child.totalPaid) },
  ]);
  y -= 8;
  pageCtx.page.drawText("FEE BREAKDOWN", { x: MARGIN, y, size: 8, font: ctx.bold, color: MUTED });
  y -= 16;
  y = drawTable(
    pageCtx,
    ctx,
    y,
    [
      { key: "head", label: "Head", width: 0.5 },
      { key: "actual", label: "Actual", width: 0.25, align: "right" },
      { key: "charged", label: "Charged", width: 0.25, align: "right" },
    ],
    (child.feeHeads || []).map((h) => ({
      head: h.feeHeadName,
      actual: money(h.actualAmount),
      charged: money(h.negotiatedAmount),
    })),
  );
  y -= 12;
  if (y < MARGIN + 90) {
    const next = addPage(ctx);
    pageCtx.page = next.page;
    y = next.y;
  }
  pageCtx.page.drawText("PAYMENTS", { x: MARGIN, y, size: 8, font: ctx.bold, color: MUTED });
  y -= 16;
  y = drawTable(
    pageCtx,
    ctx,
    y,
    [
      { key: "date", label: "Date", width: 0.22 },
      { key: "method", label: "Method", width: 0.22 },
      { key: "term", label: "Term", width: 0.28 },
      { key: "amount", label: "Amount", width: 0.28, align: "right" },
    ],
    (child.payments || []).map((p) => ({
      date: p.paymentDate
        ? new Date(p.paymentDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
        : "—",
      method: (p.paymentMethod || "—").replaceAll("_", " "),
      term: p.termName || p.feeHeadName || "—",
      amount: money(p.amountPaid),
    })),
  );
  finish(ctx);
  return ctx.pdf.save();
}

export async function buildStoreBillPdf({ school, letterhead, order }) {
  const ctx = await createPdfContext(school, letterhead);
  const pageCtx = addPage(ctx);
  let y = drawTitle(pageCtx.page, ctx, pageCtx.y, "Store bill");
  const student = order.enrollment?.student;
  const studentName = student
    ? `${student.firstName || ""} ${student.lastName || ""}`.trim()
    : order.customerName || "Walk-in";
  const isStudent = order.customerType !== "external" && order.enrollment;
  const customerLine = isStudent
    ? `Student · ${order.enrollment?.rollNumber || "—"} · ${order.enrollment?.section?.sectionName || "—"}`
    : `Walk-in${order.customerPhone ? ` · ${order.customerPhone}` : ""}`;
  const remainingDue = (order.dues || []).reduce(
    (sum, due) => sum + (Number(due.totalDueAmount) - Number(due.paidAmount)),
    0,
  );

  y = drawKv(pageCtx.page, ctx, y, [
    { label: "Bill", value: `#${String(order.id).slice(0, 8)}` },
    {
      label: "Date",
      value: order.orderDate
        ? new Date(order.orderDate).toLocaleString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
            hour: "numeric",
            minute: "2-digit",
          })
        : "—",
    },
    { label: "Customer", value: studentName },
    { label: "Detail", value: customerLine },
    { label: "Status", value: order.status || "—" },
    { label: "Payment", value: (order.paymentMethod || "—").replaceAll("_", " ") },
  ]);
  y -= 6;
  y = drawTable(
    pageCtx,
    ctx,
    y,
    [
      { key: "item", label: "Item", width: 0.46 },
      { key: "qty", label: "Qty", width: 0.12, align: "right" },
      { key: "unit", label: "Unit", width: 0.21, align: "right" },
      { key: "total", label: "Total", width: 0.21, align: "right" },
    ],
    (order.items || []).map((item) => ({
      item: `${item.productName}${item.isReturned ? " (returned)" : ""}`,
      qty: String(item.quantity),
      unit: money(item.unitPrice),
      total: money(item.totalPrice),
    })),
  );
  y -= 10;
  const totals = [
    ["Actual", money(order.actualTotalAmount)],
    ["Discount", money(order.discountAmount)],
    ["Payable", money(order.totalAmount)],
  ];
  if (remainingDue > 0) totals.push(["Still owed", money(remainingDue)]);
  for (const [label, value] of totals) {
    const lw = ctx.regular.widthOfTextAtSize(label, 10);
    const vw = ctx.bold.widthOfTextAtSize(value, 10);
    pageCtx.page.drawText(label, { x: PAGE_W - MARGIN - 160, y, size: 10, font: ctx.regular, color: MUTED });
    pageCtx.page.drawText(value, { x: PAGE_W - MARGIN - vw, y, size: 10, font: ctx.bold, color: INK });
    y -= 14;
    void lw;
  }
  finish(ctx);
  return ctx.pdf.save();
}

export async function loadPrintContext(tenantId) {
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
      printLetterhead: true,
    },
  });
  if (!tenant) return null;
  return {
    school: schoolIdentityFromTenant(tenant),
    letterhead: normalizeLetterhead(tenant.printLetterhead),
  };
}

export {
  money,
  pdfSafe,
  createPdfContext,
  addPage,
  drawTitle,
  drawKv,
  drawTable,
  finish,
  pageW,
  PAGE_W,
  PAGE_H,
  MARGIN,
  INK,
  MUTED,
};
