import * as XLSX from "xlsx";
import { prisma } from "../../lib/prisma.js";
import { parseLibraryDate, toDateOnly } from "./library-dates.js";

export const LIBRARY_IMPORT_COLUMNS = [
  "accessionNumber",
  "title",
  "author",
  "publisher",
  "year",
  "isbn",
  "category",
  "callNumber",
  "price",
  "source",
  "acquiredOn",
  "language",
  "titleId",
];

function cell(row, key) {
  const value = row?.[key];
  if (value == null) return "";
  return String(value).trim();
}

function titleKey(title, author, isbn) {
  return `${String(title || "").trim().toLowerCase()}|${String(author || "").trim().toLowerCase()}|${String(isbn || "").trim().toLowerCase()}`;
}

export function parseLibraryWorkbook(buffer) {
  const workbook = XLSX.read(buffer, { type: "buffer", cellDates: true });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new Error("No sheet found in the uploaded file.");
  const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: "" });
  if (!rows.length) throw new Error("The uploaded file contains no data rows.");
  return rows;
}

export async function importAccessionRows(rawRows, tenantId, { preview = false } = {}) {
  const errors = [];
  const seenAccessions = new Set();
  const existingAccessions = new Set(
    (
      await prisma.libraryCopy.findMany({
        where: { tenantId },
        select: { accessionNumber: true },
      })
    ).map((row) => row.accessionNumber.toLowerCase()),
  );
  const existingTitles = await prisma.libraryTitle.findMany({
    where: { tenantId },
    select: { id: true, title: true, author: true, isbn: true },
  });
  const titleById = new Map(existingTitles.map((row) => [row.id, row]));
  const titleByKey = new Map(
    existingTitles.map((row) => [titleKey(row.title, row.author, row.isbn), row]),
  );

  const valid = [];
  for (let i = 0; i < rawRows.length; i++) {
    const row = rawRows[i];
    const rowNum = i + 2;
    const accessionNumber = cell(row, "accessionNumber");
    const title = cell(row, "title");
    const author = cell(row, "author");
    const isbn = cell(row, "isbn");
    const yearRaw = cell(row, "year");
    const titleId = cell(row, "titleId");

    if (!accessionNumber) {
      errors.push({ row: rowNum, code: "missing_accession", message: "Accession number is required.", accessionNumber: null });
      continue;
    }
    if (!title && !titleId) {
      errors.push({ row: rowNum, code: "missing_title", message: "Title is required.", accessionNumber });
      continue;
    }
    const accKey = accessionNumber.toLowerCase();
    if (seenAccessions.has(accKey)) {
      errors.push({ row: rowNum, code: "duplicate_in_file", message: "Accession appears twice in this file.", accessionNumber });
      continue;
    }
    seenAccessions.add(accKey);
    if (existingAccessions.has(accKey)) {
      errors.push({ row: rowNum, code: "accession_exists", message: "Accession already exists.", accessionNumber });
      continue;
    }
    if (yearRaw && !/^\d{4}$/.test(yearRaw)) {
      errors.push({ row: rowNum, code: "year_unparseable", message: "Year must be a 4-digit number or blank.", accessionNumber });
      continue;
    }
    if (titleId && !titleById.has(titleId)) {
      errors.push({ row: rowNum, code: "title_not_found", message: "titleId does not match an existing title.", accessionNumber });
      continue;
    }
    let acquiredOn = null;
    const acquiredRaw = cell(row, "acquiredOn");
    if (acquiredRaw) {
      try {
        if (/^\d{4}-\d{2}-\d{2}$/.test(acquiredRaw)) {
          parseLibraryDate(acquiredRaw);
          acquiredOn = acquiredRaw;
        } else if (row.acquiredOn instanceof Date) {
          acquiredOn = `${row.acquiredOn.getUTCFullYear()}-${String(row.acquiredOn.getUTCMonth() + 1).padStart(2, "0")}-${String(row.acquiredOn.getUTCDate()).padStart(2, "0")}`;
        } else {
          errors.push({ row: rowNum, code: "year_unparseable", message: "acquiredOn must be YYYY-MM-DD.", accessionNumber });
          continue;
        }
      } catch {
        errors.push({ row: rowNum, code: "year_unparseable", message: "acquiredOn must be YYYY-MM-DD.", accessionNumber });
        continue;
      }
    }

    valid.push({
      accessionNumber,
      title: title || titleById.get(titleId)?.title,
      author: author || null,
      publisher: cell(row, "publisher") || null,
      year: yearRaw ? Number(yearRaw) : null,
      isbn: isbn || null,
      category: cell(row, "category") || null,
      callNumber: cell(row, "callNumber") || null,
      price: cell(row, "price") || null,
      source: cell(row, "source") || null,
      acquiredOn,
      language: cell(row, "language") || null,
      titleId: titleId || null,
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors, created: { titles: 0, copies: 0 } };
  }
  if (preview) {
    return { ok: true, errors: [], previewCount: valid.length, created: { titles: 0, copies: 0 } };
  }

  let titlesCreated = 0;
  let copiesCreated = 0;
  const categoryCache = new Map(
    (await prisma.libraryCategory.findMany({ where: { tenantId }, select: { id: true, name: true } })).map((c) => [
      c.name.toLowerCase(),
      c,
    ]),
  );

  await prisma.$transaction(async (tx) => {
    for (const row of valid) {
      let titleRow = row.titleId ? titleById.get(row.titleId) : null;
      const canMerge = Boolean(row.isbn) || (Boolean(row.title) && Boolean(row.author));
      if (!titleRow && canMerge) {
        titleRow = titleByKey.get(titleKey(row.title, row.author, row.isbn)) || null;
      }
      if (!titleRow) {
        let categoryId = null;
        if (row.category) {
          const key = row.category.toLowerCase();
          if (!categoryCache.has(key)) {
            const createdCat = await tx.libraryCategory.create({
              data: { tenantId, name: row.category },
            });
            categoryCache.set(key, createdCat);
          }
          categoryId = categoryCache.get(key).id;
        }
        titleRow = await tx.libraryTitle.create({
          data: {
            tenantId,
            title: row.title,
            author: row.author,
            publisher: row.publisher,
            year: row.year,
            isbn: row.isbn,
            language: row.language,
            callNumber: row.callNumber,
            categoryId,
          },
        });
        titleById.set(titleRow.id, titleRow);
        titleByKey.set(titleKey(titleRow.title, titleRow.author, titleRow.isbn), titleRow);
        titlesCreated += 1;
      }
      await tx.libraryCopy.create({
        data: {
          tenantId,
          titleId: titleRow.id,
          accessionNumber: row.accessionNumber,
          price: row.price || null,
          source: row.source,
          acquiredOn: row.acquiredOn ? toDateOnly(row.acquiredOn) : null,
        },
      });
      copiesCreated += 1;
    }
  });

  return { ok: true, errors: [], created: { titles: titlesCreated, copies: copiesCreated } };
}
