import { compareRollNumbers } from "../backend/modules/attendance/roll-number-order.js";

export const ID_CARD_PHOTO_REASONS = {
  fetch: "Could not fetch",
  timeout: "Timed out",
  type: "Not a JPEG or PNG",
};

const PHOTO_TIMEOUT_MS = 4000;
const PHOTO_CONCURRENCY = 4;
const MAX_ID_CARD_SELECTION = 2000;
const MAX_ID_CARD_ID_LENGTH = 64;

export function idCardHttpError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

export function idCardFileSlug(value) {
  const slug = String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return slug;
}

export function idCardDownloadFileName({ scope, gradeName, sectionName, admissionNumber }) {
  if (scope === "student") {
    return `id-card-${idCardFileSlug(admissionNumber) || "student"}.pdf`;
  }
  const grade = idCardFileSlug(gradeName) || "grade";
  const section = idCardFileSlug(sectionName);
  if (scope === "selected") {
    return section ? `id-cards-${grade}-${section}-selected.pdf` : `id-cards-${grade}-selected.pdf`;
  }
  if (scope === "section") {
    return `id-cards-${grade}-${section || "section"}.pdf`;
  }
  return `id-cards-${grade}.pdf`;
}

/** Comma-separated or array enrollment ids. Blank parts are dropped. Duplicates collapse. */
export function idCardEnrollmentIdList(value) {
  if (value == null || value === "") return [];
  const parts = Array.isArray(value) ? value : String(value).split(",");
  const ids = [];
  const seen = new Set();
  for (const part of parts) {
    const id = String(part ?? "").trim();
    if (!id) continue;
    if (id.length > MAX_ID_CARD_ID_LENGTH) {
      throw idCardHttpError("A student id is not valid.", 400);
    }
    if (seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
    if (ids.length > MAX_ID_CARD_SELECTION) {
      throw idCardHttpError("Select fewer students for one file.", 400);
    }
  }
  return ids;
}

/** Section name, then numeric roll, then student name. Blank rolls go last. */
export function sortIdCardPeople(people) {
  return [...(Array.isArray(people) ? people : [])].sort((left, right) => {
    const bySection = String(left?.sectionName || "").localeCompare(String(right?.sectionName || ""), undefined, {
      numeric: true,
      sensitivity: "base",
    });
    if (bySection !== 0) return bySection;
    const byRoll = compareRollNumbers(left?.rollNumber, right?.rollNumber);
    if (byRoll !== 0) return byRoll;
    return String(left?.fullName || "").localeCompare(String(right?.fullName || ""), undefined, {
      sensitivity: "base",
    });
  });
}

export function idCardPersonIssue(person, reason) {
  const issue = {
    name: person?.fullName || "Student",
    classSection: person?.classSection || "",
    rollNumber: person?.rollNumber == null ? "" : String(person.rollNumber),
  };
  if (reason) issue.reason = reason;
  return issue;
}

export function publicIdCardStudent(person) {
  return {
    enrollmentId: person?.enrollmentId || "",
    fullName: person?.fullName || "Student",
    classSection: person?.classSection || "",
    rollNumber: person?.rollNumber == null ? "" : String(person.rollNumber),
    admissionNumber: person?.admissionNumber || "",
    sectionName: person?.sectionName || "",
    hasPhoto: Boolean(String(person?.photoUrl || "").trim()),
  };
}

export function normalizeIdCardQuery(query) {
  const gradeId = String(query?.gradeId || "").trim();
  const sectionId = String(query?.sectionId || "").trim();
  const enrollmentId = String(query?.enrollmentId || "").trim();
  if (enrollmentId.length > MAX_ID_CARD_ID_LENGTH) {
    throw idCardHttpError("A student id is not valid.", 400);
  }
  // One enrollment is a single card and ignores the class filters.
  // A list of ids stays inside the grade, and inside the section when one is set.
  if (enrollmentId) {
    return { gradeId: "", sectionId: "", enrollmentId, enrollmentIds: [] };
  }
  const enrollmentIds = idCardEnrollmentIdList(query?.enrollmentIds);
  if (!gradeId) {
    throw idCardHttpError("Choose a grade, or open one student.", 400);
  }
  return { gradeId, sectionId, enrollmentId: "", enrollmentIds };
}

export function idCardBatchScope(query) {
  if (query?.enrollmentId) return "student";
  if (Array.isArray(query?.enrollmentIds) && query.enrollmentIds.length) return "selected";
  if (query?.sectionId) return "section";
  return "grade";
}

export function idCardEmptyMessage(query) {
  if (query?.enrollmentId) return "That student is not on the active roster.";
  if (Array.isArray(query?.enrollmentIds) && query.enrollmentIds.length) {
    return "None of the selected students are on the active roster.";
  }
  if (query?.sectionId) return "No active students in this section.";
  return "No active students in this grade.";
}

function selectedSectionName(people) {
  const list = Array.isArray(people) ? people : [];
  const sectionId = String(list[0]?.sectionId || "");
  if (!sectionId) return "";
  const same = list.every((person) => String(person?.sectionId || "") === sectionId);
  return same ? String(list[0]?.sectionName || "") : "";
}

/**
 * Checked students decide the download.
 * Everyone checked keeps the grade or section file. One student keeps the single-card file.
 * A subset stays on that grade (and section, when the filter is a section).
 */
export function idCardCheckedDownload({
  gradeId: gradeInput,
  sectionId: sectionInput,
  gradeName,
  rosterFileName,
  students,
  selectedIds,
}) {
  const gradeId = String(gradeInput || "").trim();
  const sectionId = String(sectionInput || "").trim();
  const list = Array.isArray(students) ? students : [];
  const chosen = selectedIds instanceof Set ? selectedIds : new Set(selectedIds || []);
  const selected = list.filter((student) => chosen.has(String(student?.enrollmentId || "")));
  if (!gradeId || !selected.length) {
    return { query: null, fileName: "", selected };
  }
  if (selected.length === list.length) {
    const fileName =
      String(rosterFileName || "").trim() ||
      idCardDownloadFileName({
        scope: sectionId ? "section" : "grade",
        gradeName,
        sectionName: sectionId ? selected[0]?.sectionName || "" : "",
      });
    return {
      query: sectionId ? { gradeId, sectionId } : { gradeId },
      fileName,
      selected,
    };
  }
  if (selected.length === 1) {
    return {
      query: { enrollmentId: String(selected[0].enrollmentId) },
      fileName: idCardDownloadFileName({
        scope: "student",
        admissionNumber: selected[0]?.admissionNumber,
      }),
      selected,
    };
  }
  const sectionNames = [
    ...new Set(selected.map((student) => String(student?.sectionName || "").trim()).filter(Boolean)),
  ];
  return {
    query: {
      gradeId,
      ...(sectionId ? { sectionId } : {}),
      enrollmentIds: selected.map((student) => String(student.enrollmentId)),
    },
    fileName: idCardDownloadFileName({
      scope: "selected",
      gradeName,
      sectionName: sectionNames.length === 1 ? sectionNames[0] : "",
    }),
    selected,
  };
}

/** A staff link checks that one student. Any other open checks the whole loaded list. */
export function idCardInitialCheckedIds(students, enrollmentId) {
  const ids = (Array.isArray(students) ? students : [])
    .map((student) => String(student?.enrollmentId || "").trim())
    .filter(Boolean);
  const preset = String(enrollmentId || "").trim();
  if (preset && ids.includes(preset)) return [preset];
  return ids;
}

export function idCardBatchMeta(people, query) {
  const list = Array.isArray(people) ? people : [];
  const first = list[0] || {};
  const scope = idCardBatchScope(query);
  const gradeName = first.gradeName || "";
  const subsetSection = scope === "selected" ? selectedSectionName(list) : "";
  const sectionName =
    scope === "grade" ? "" : scope === "selected" ? subsetSection : first.sectionName || "";
  const admissionNumber = scope === "student" ? first.admissionNumber || "" : "";
  return {
    scope,
    courseId: first.courseId || "",
    gradeId: query?.gradeId || first.gradeId || "",
    gradeName,
    sectionId:
      scope === "grade" || (scope === "selected" && !subsetSection)
        ? ""
        : query?.sectionId || first.sectionId || "",
    sectionName,
    fileName: idCardDownloadFileName({
      scope,
      gradeName,
      sectionName,
      admissionNumber,
    }),
    students: list.map(publicIdCardStudent),
    missing: list
      .filter((person) => !String(person?.photoUrl || "").trim())
      .map((person) => idCardPersonIssue(person)),
  };
}

/**
 * Staff who can open student records may print cards.
 * A parent grant (students:read:own) does not.
 */
export function canStaffPrintIdCards(permissionCodes) {
  const perms = permissionCodes instanceof Set ? permissionCodes : new Set(permissionCodes || []);
  if (perms.has("admin:super")) return true;
  if (perms.has("students:*")) return true;
  if (perms.has("students:read")) return true;
  if (perms.has("students:read:section")) return true;
  return false;
}

export function idCardImageKind(bytes) {
  if (!bytes || bytes.length < 2) return null;
  const list = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (list[0] === 0x89 && list[1] === 0x50) return "png";
  if (list[0] === 0xff && list[1] === 0xd8) return "jpg";
  return null;
}

function isPhotoTimeout(error) {
  const name = String(error?.name || "");
  if (name === "TimeoutError" || name === "AbortError") return true;
  const message = String(error?.message || "").toLowerCase();
  return message.includes("timeout") || message.includes("timed out") || message.includes("aborted");
}

async function defaultDecodeImage(bytes, kind) {
  const { PDFDocument } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  try {
    if (kind === "png") await pdf.embedPng(bytes);
    else await pdf.embedJpg(bytes);
    return true;
  } catch {
    return false;
  }
}

async function fetchPhotoBytes(fetchImpl, url, timeoutMs) {
  const response = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!response || !response.ok) {
    const error = new Error(ID_CARD_PHOTO_REASONS.fetch);
    error.name = "PhotoFetchError";
    throw error;
  }
  const buffer = await response.arrayBuffer();
  return buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
}

async function runPool(items, limit, worker) {
  if (!items.length) return;
  let next = 0;
  const workers = Array.from({ length: Math.min(Math.max(1, limit), items.length) }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      await worker(items[index]);
    }
  });
  await Promise.all(workers);
}

/**
 * Fetch passport photos a few at a time. A missing URL is listed and skipped.
 * A failed load is listed with a reason and does not stop the rest.
 */
export async function prepareIdCardPhotos(people, options = {}) {
  const list = Array.isArray(people) ? people : [];
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const timeoutMs = options.timeoutMs ?? PHOTO_TIMEOUT_MS;
  const concurrency = options.concurrency ?? PHOTO_CONCURRENCY;
  const decodeImage = options.decodeImage || defaultDecodeImage;
  const missing = [];
  const next = [];
  const jobs = [];

  for (const person of list) {
    const url = String(person?.photoUrl || "").trim();
    if (!url) {
      missing.push(idCardPersonIssue(person));
      next.push({ ...person, photoBytes: null });
      continue;
    }
    const index = next.length;
    next.push({ ...person, photoBytes: null });
    jobs.push({ index, url, person });
  }

  const failedSlots = new Array(jobs.length);
  await runPool(jobs, concurrency, async (job) => {
    const slot = jobs.indexOf(job);
    try {
      const bytes = await fetchPhotoBytes(fetchImpl, job.url, timeoutMs);
      const kind = idCardImageKind(bytes);
      if (!kind || !(await decodeImage(bytes, kind))) {
        failedSlots[slot] = idCardPersonIssue(job.person, ID_CARD_PHOTO_REASONS.type);
        return;
      }
      next[job.index] = { ...next[job.index], photoBytes: bytes };
    } catch (error) {
      const reason = isPhotoTimeout(error) ? ID_CARD_PHOTO_REASONS.timeout : ID_CARD_PHOTO_REASONS.fetch;
      failedSlots[slot] = idCardPersonIssue(job.person, reason);
    }
  });

  return {
    people: next,
    missing,
    failed: failedSlots.filter(Boolean),
  };
}
