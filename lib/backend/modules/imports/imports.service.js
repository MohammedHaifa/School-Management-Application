import { prisma } from "../../lib/prisma.js";
import * as XLSX from "xlsx";
import sectionsService from "../sections/sections.service.js";
import idSequenceService from "../id-sequence/id-sequence.service.js";
import { isSchoolTransportMode } from "../transportation/school-transport-opt-in.js";
import {
  cellHasValue,
  loadPickupPointsByName,
  resolvePickupPointId,
  upsertOnboardPickupAssignment,
} from "../transportation/onboard-transport-assignment.js";
import { isHostelerStatus } from "../hostel/hostel-opt-in.js";
import {
  isValidAadhaar,
  isValidEmail,
  isValidPersonName,
  isValidPhone,
  isValidPincode,
} from "../../utils/format-validation.js";

// ─── Constants ───────────────────────────────────────────────────────────────

const VALID_GENDERS = ["Male", "Female", "Other"];

// Fields that are mandatory in every row
const MANDATORY_FIELDS = [
  "firstName",
  "gender",
];

// Fields that map to Student table directly
const STUDENT_FIELDS = [
  "admissionNumber",
  "pen",
  "apaarId",
  "firstName",
  "middleName",
  "lastName",
  "dateOfBirth",
  "gender",
  "aadhaarNumber",
  "casteCategory",
  "subCaste",
  "religion",
  "motherTongue",
  "bloodGroup",
  "nationality",
  "identificationMarks",
  "fatherName",
  "fatherOccupation",
  "fatherPhone",
  "fatherAadhaar",
  "motherName",
  "motherOccupation",
  "motherPhone",
  "motherAadhaar",
  "guardianName",
  "guardianRelation",
  "guardianContact",
  "guardianOccupation",
  "guardianAadhaar",
  "classApplyingFor",
  "mediumOfInstruction",
  "previousSchoolName",
  "previousClassAttended",
  "transferCertificateNo",
  "dateOfIssueTC",
  "modeOfTransport",
  "residentialStatus",
  "permanentAddress",
  "state",
  "pincode",
  "feePaymentMode",
  "bankAccountDetails",
  "midDayMealEligibility",
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Normalize a phone number for deduplication:
 * - Strip spaces, hyphens, parentheses
 * - Keep leading + and digits
 */
function asOptionalString(value) {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  if (!text) return null;
  if (/[*xX]{2,}/.test(text)) return null;
  return text;
}

function normalizePhone(phone) {
  const text = asOptionalString(phone);
  if (!text) return null;
  const cleaned = text.replace(/[\s\-\(\)]/g, "").trim();
  if (!cleaned) return null;
  return cleaned;
}

/**
 * Parse a date value from Excel which can be:
 * - A JS Date (if cell is formatted as date)
 * - A number (Excel serial date)
 * - A string in various formats
 */
function parseDate(value) {
  if (!value && value !== 0) return null;

  // Already a Date
  if (value instanceof Date) return value;

  // Excel serial date number
  if (typeof value === "number") {
    // XLSX's SSF parse_date_code approach
    const date = XLSX.SSF.parse_date_code(value);
    if (date) {
      return new Date(date.y, date.m - 1, date.d);
    }
    return null;
  }

  // String — try common formats
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;

    // DD/MM/YYYY or DD-MM-YYYY
    const dmyMatch = trimmed.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (dmyMatch) {
      const [, d, m, y] = dmyMatch;
      const parsed = new Date(Number(y), Number(m) - 1, Number(d));
      if (!isNaN(parsed.getTime())) return parsed;
    }

    // YYYY-MM-DD or YYYY/MM/DD
    const ymdMatch = trimmed.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
    if (ymdMatch) {
      const [, y, m, d] = ymdMatch;
      const parsed = new Date(Number(y), Number(m) - 1, Number(d));
      if (!isNaN(parsed.getTime())) return parsed;
    }

    // Try built-in parse
    const parsed = new Date(trimmed);
    if (!isNaN(parsed.getTime())) return parsed;

    return null;
  }

  return null;
}

const PICKUP_HEADER_ALIASES = new Set([
  "pickuppoint",
  "pickup",
  "pickuppointname",
  "busstop",
  "stop",
]);

function compactHeader(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
}

const HEADER_TO_FIELD = {};
function registerImportField(field, extras = []) {
  HEADER_TO_FIELD[compactHeader(field)] = field;
  HEADER_TO_FIELD[compactHeader(field.replace(/([A-Z])/g, " $1"))] = field;
  for (const extra of extras) HEADER_TO_FIELD[compactHeader(extra)] = field;
}

for (const field of STUDENT_FIELDS) registerImportField(field);
registerImportField("firstName", ["first name", "student name", "name"]);
registerImportField("lastName", ["last name", "surname"]);
registerImportField("dateOfBirth", ["dob", "birth date", "date of birth"]);
registerImportField("admissionNumber", ["admission no", "admission #", "adm no", "enrollment no"]);
registerImportField("employeeType", ["employee type", "staff type", "role"]);
registerImportField("employeeCode", ["employee code", "emp code", "staff code"]);
registerImportField("fullName", ["full name", "staff name", "teacher name"]);
registerImportField("pickupPoint", [...PICKUP_HEADER_ALIASES]);

function remapImportRow(row) {
  const out = {};
  for (const [key, value] of Object.entries(row || {})) {
    const field = HEADER_TO_FIELD[compactHeader(key)] || key;
    if (!cellHasValue(out[field])) out[field] = value;
  }
  return out;
}

function normalizeStudentImportRow(row) {
  const out = { ...row };
  for (const [key, value] of Object.entries(row)) {
    if (PICKUP_HEADER_ALIASES.has(compactHeader(key))) {
      if (!cellHasValue(out.pickupPoint)) out.pickupPoint = value;
    }
  }
  return out;
}

/**
 * Convert a value to a boolean (for midDayMealEligibility etc.)
 */
function parseBoolean(value) {
  if (value === true || value === "true" || value === "TRUE" || value === "yes" || value === "Yes" || value === "YES" || value === 1 || value === "1") return true;
  if (value === false || value === "false" || value === "FALSE" || value === "no" || value === "No" || value === "NO" || value === 0 || value === "0") return false;
  return null;
}

// ─── Excel Parsing ──────────────────────────────────────────────────────────

/**
 * Parse an uploaded Excel buffer into an array of row objects.
 * @param {Buffer} buffer - The file buffer
 * @param {string} mimetype - MIME type (helps determine format)
 * @returns {Array<Object>} Array of row objects with header keys
 */
export function parseExcelBuffer(buffer) {
  const workbook = XLSX.read(buffer, { type: "buffer", cellDates: true });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error("No sheet found in the uploaded file.");
  }

  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });

  if (!rows || rows.length === 0) {
    throw new Error("The uploaded file contains no data rows.");
  }

  return rows.map(remapImportRow);
}

// ─── Validation ──────────────────────────────────────────────────────────────

/**
 * Validate all rows and return a list of errors.
 * Does NOT write to the database.
 *
 * @param {Array<Object>} rows - Parsed rows from Excel
 * @param {Object} context - { tenantId, academicYearId, gradeId, sectionId }
 * @returns {{ errors: Array, validRows: Array, summary: Object }}
 */
export async function validateImportRows(rows, context) {
  const { tenantId, academicYearId, gradeId, sectionId } = context;
  const errors = [];
  const validRows = [];

  // Pre-fetch existing admission numbers, parent phones, and pickup points
  const [existingAdmissionNumbers, existingPens, existingParents, pickupByName] = await Promise.all([
    prisma.student
      .findMany({
        where: { tenantId, admissionNumber: { not: null } },
        select: { admissionNumber: true },
      })
      .then((r) => new Set(r.map((s) => s.admissionNumber))),
    prisma.student
      .findMany({
        where: { tenantId, pen: { not: null } },
        select: { pen: true },
      })
      .then((r) => new Set(r.map((s) => s.pen))),
    prisma.parent.findMany({
      where: { tenantId, phone: { not: null } },
      select: { id: true, phone: true, fullName: true },
    }),
    loadPickupPointsByName(prisma, tenantId),
  ]);

  // Build phone → parent lookup map
  const parentByPhone = {};
  for (const p of existingParents) {
    const norm = normalizePhone(p.phone);
    if (norm) {
      parentByPhone[norm] = p;
    }
  }

  // Track admission numbers and PENs within this batch to catch intra-batch duplicates
  const batchAdmissionNumbers = new Set();
  const batchPens = new Set();

  for (let i = 0; i < rows.length; i++) {
    const row = normalizeStudentImportRow(rows[i]);
    const rowNum = i + 2; // Excel rows are 1-indexed, header is row 1

    // ── Check mandatory fields ──────────────────────────────────────────
    for (const field of MANDATORY_FIELDS) {
      const val = row[field];
      if (val === "" || val === null || val === undefined) {
        errors.push({
          row: rowNum,
          field,
          value: "",
          error: `${field} is required.`,
        });
      }
    }

    // ── Validate gender ─────────────────────────────────────────────────
    const gender = row["gender"];
    if (gender && !VALID_GENDERS.includes(gender)) {
      errors.push({
        row: rowNum,
        field: "gender",
        value: gender,
        error: `Invalid gender "${gender}". Must be one of: ${VALID_GENDERS.join(", ")}`,
      });
    }

    // ── Validate dateOfBirth ────────────────────────────────────────────
    const dobRaw = row["dateOfBirth"];
    if (dobRaw && dobRaw !== "") {
      const dob = parseDate(dobRaw);
      if (!dob) {
        errors.push({
          row: rowNum,
          field: "dateOfBirth",
          value: String(dobRaw),
          error: "Invalid date format. Use DD/MM/YYYY or YYYY-MM-DD.",
        });
      } else if (dob > new Date()) {
        errors.push({
          row: rowNum,
          field: "dateOfBirth",
          value: String(dobRaw),
          error: "Date of birth cannot be in the future.",
        });
      }
    }

    // ── Validate dateOfIssueTC if provided ──────────────────────────────
    const tcDateRaw = row["dateOfIssueTC"];
    if (tcDateRaw && tcDateRaw !== "") {
      const tcDate = parseDate(tcDateRaw);
      if (!tcDate) {
        errors.push({
          row: rowNum,
          field: "dateOfIssueTC",
          value: String(tcDateRaw),
          error: "Invalid date format. Use DD/MM/YYYY or YYYY-MM-DD.",
        });
      }
    }

    // ── Validate admissionNumber uniqueness ─────────────────────────────
    const admissionNumber = asOptionalString(row["admissionNumber"]);
    if (admissionNumber) {
      if (existingAdmissionNumbers.has(admissionNumber)) {
        errors.push({
          row: rowNum,
          field: "admissionNumber",
          value: admissionNumber,
          error: `Admission number "${admissionNumber}" already exists for another student in this school.`,
        });
      } else if (batchAdmissionNumbers.has(admissionNumber)) {
        errors.push({
          row: rowNum,
          field: "admissionNumber",
          value: admissionNumber,
          error: `Duplicate admission number "${admissionNumber}" within the uploaded file (also found in another row).`,
        });
      } else {
        batchAdmissionNumbers.add(admissionNumber);
      }
    }

    const pen = asOptionalString(row["pen"]);
    if (pen) {
      if (existingPens.has(pen)) {
        errors.push({
          row: rowNum,
          field: "pen",
          value: pen,
          error: `PEN "${pen}" already exists for another student in this school.`,
        });
      } else if (batchPens.has(pen)) {
        errors.push({
          row: rowNum,
          field: "pen",
          value: pen,
          error: `Duplicate PEN "${pen}" within the uploaded file (also found in another row).`,
        });
      } else {
        batchPens.add(pen);
      }
    }

    // ── Validate pickup point if provided ────────────────────────────────
    const pickupRaw = row.pickupPoint;
    if (cellHasValue(pickupRaw)) {
      if (!isSchoolTransportMode(row.modeOfTransport)) {
        errors.push({
          row: rowNum,
          field: "pickupPoint",
          value: String(pickupRaw),
          error: 'pickupPoint requires modeOfTransport to be "School Transport" or "School Bus".',
        });
      } else {
        const resolved = resolvePickupPointId(pickupByName, pickupRaw);
        if (resolved.error) {
          errors.push({
            row: rowNum,
            field: "pickupPoint",
            value: String(pickupRaw),
            error: resolved.error,
          });
        }
      }
    }

    // ── Format checks for contact / identity fields ─────────────────────
    const formatChecks = [
      ["aadhaarNumber", row.aadhaarNumber, isValidAadhaar, "Aadhaar number must be 12 digits."],
      ["fatherAadhaar", row.fatherAadhaar, isValidAadhaar, "Father Aadhaar must be 12 digits."],
      ["motherAadhaar", row.motherAadhaar, isValidAadhaar, "Mother Aadhaar must be 12 digits."],
      ["guardianAadhaar", row.guardianAadhaar, isValidAadhaar, "Guardian Aadhaar must be 12 digits."],
      ["pincode", row.pincode, isValidPincode, "Pincode must be a 6-digit Indian PIN."],
      ["fatherEmail", row.fatherEmail || row.father_email, isValidEmail, "Father email is not valid."],
      ["motherEmail", row.motherEmail || row.mother_email, isValidEmail, "Mother email is not valid."],
      ["guardianEmail", row.guardianEmail || row.guardian_email, isValidEmail, "Guardian email is not valid."],
      ["fatherPhone", row.fatherPhone || row.father_phone, isValidPhone, "Father phone must be 10–15 digits."],
      ["motherPhone", row.motherPhone || row.mother_phone, isValidPhone, "Mother phone must be 10–15 digits."],
      ["guardianContact", row.guardianContact || row.guardian_phone, isValidPhone, "Guardian phone must be 10–15 digits."],
      ["firstName", row.firstName, isValidPersonName, "First name is not valid."],
    ];
    for (const [field, value, check, error] of formatChecks) {
      if (asOptionalString(value) && !check(value)) {
        errors.push({ row: rowNum, field, value: String(value), error });
      }
    }

    // ── Validate midDayMealEligibility if provided ──────────────────────
    const mdmRaw = row["midDayMealEligibility"];
    if (mdmRaw !== "" && mdmRaw !== undefined && mdmRaw !== null) {
      const boolVal = parseBoolean(mdmRaw);
      if (boolVal === null) {
        // If it looks like it belongs to another column (column misalignment), skip validation
        const looksLikeMisaligned = ["Online", "Cash", "Bus", "Van"].includes(String(mdmRaw));
        if (!looksLikeMisaligned) {
          errors.push({
            row: rowNum,
            field: "midDayMealEligibility",
            value: String(mdmRaw),
            error: "Invalid value. Use true/false, yes/no, or 1/0.",
          });
        }
      }
    }
  }

  // If there are errors, don't bother building validRows — return them all
  if (errors.length > 0) {
    return {
      errors,
      validRows: [],
      summary: {
        totalRows: rows.length,
        validRows: 0,
        errorCount: errors.length,
      },
    };
  }

  // All rows are valid — build the cleaned row data
  for (let i = 0; i < rows.length; i++) {
    const row = normalizeStudentImportRow(rows[i]);
    const cleaned = {};

    // Extract student fields
    for (const field of STUDENT_FIELDS) {
      if (row[field] !== "" && row[field] !== undefined && row[field] !== null) {
        cleaned[field] = row[field];
      }
    }

    // Convert dates
    if (cleaned.dateOfBirth) {
      cleaned.dateOfBirth = parseDate(cleaned.dateOfBirth);
    }
    if (cleaned.dateOfIssueTC) {
      cleaned.dateOfIssueTC = parseDate(cleaned.dateOfIssueTC);
    }
    if (cleaned.midDayMealEligibility !== undefined) {
      cleaned.midDayMealEligibility = parseBoolean(cleaned.midDayMealEligibility);
    }

    // Add context
    cleaned._rowNum = i + 2;
    cleaned._tenantId = tenantId;
    cleaned._academicYearId = academicYearId;
    cleaned._gradeId = gradeId;
    cleaned._sectionId = sectionId;

    // Determine parent definitions for this row
    cleaned._parents = buildParentDefs(row);

    if (cellHasValue(row.pickupPoint) && isSchoolTransportMode(cleaned.modeOfTransport || row.modeOfTransport)) {
      const resolved = resolvePickupPointId(pickupByName, row.pickupPoint);
      cleaned._pickupPointId = resolved.id || null;
    }

    validRows.push(cleaned);
  }

  return {
    errors: [],
    validRows,
    summary: {
      totalRows: rows.length,
      validRows: validRows.length,
      errorCount: 0,
    },
    _parentByPhone: parentByPhone,
    _existingAdmissionNumbers: existingAdmissionNumbers,
  };
}

/**
 * Extract parent definitions from a row.
 */
function buildParentDefs(row) {
  const defs = [];

  const fatherName = row["fatherName"] || row["father_name"];
  const fatherPhone = normalizePhone(row["fatherPhone"] || row["father_phone"]);
  const fatherEmail = row["fatherEmail"] || row["father_email"];
  const motherName = row["motherName"] || row["mother_name"];
  const motherPhone = normalizePhone(row["motherPhone"] || row["mother_phone"]);
  const motherEmail = row["motherEmail"] || row["mother_email"];
  const guardianName = row["guardianName"] || row["guardian_name"];
  const guardianPhone = normalizePhone(row["guardianContact"] || row["guardian_phone"] || row["guardianContact"]);
  const guardianRelation = (row["guardianRelation"] || row["guardian_relation"] || "").trim() || "Guardian";
  const guardianEmail = row["guardianEmail"] || row["guardian_email"];

  if (fatherName?.trim()) {
    defs.push({
      name: fatherName.trim(),
      phone: fatherPhone,
      email: fatherEmail?.trim() || null,
      relation: "Father",
    });
  }
  if (motherName?.trim()) {
    defs.push({
      name: motherName.trim(),
      phone: motherPhone,
      email: motherEmail?.trim() || null,
      relation: "Mother",
    });
  }
  if (guardianName?.trim()) {
    defs.push({
      name: guardianName.trim(),
      phone: guardianPhone,
      email: guardianEmail?.trim() || null,
      relation: guardianRelation,
    });
  }

  return defs;
}

// ─── Transactional Import ────────────────────────────────────────────────────

/**
 * Import validated rows into the database within a single transaction.
 * Assumes all rows have already been validated.
 *
 * @param {Array<Object>} validRows - Pre-validated row objects
 * @param {Object} parentByPhone - Map of normalized phone → existing parent record
 * @returns {{ successCount: number, enrollmentIds: Array<string> }}
 */
export async function importValidatedRows(validRows, parentByPhone = {}) {
  if (!validRows || validRows.length === 0) {
    throw new Error("No valid rows to import.");
  }

  const context = validRows[0];
  const tenantId = context._tenantId;
  const academicYearId = context._academicYearId;
  const gradeId = context._gradeId;
  const sectionId = context._sectionId;

  // Clone the parentByPhone map so we can add newly created parents across rows
  const parentCache = { ...parentByPhone };
  const enrollmentIds = [];
  const errors = [];
  let successCount = 0;
  // Numbers already in the file, plus values issued while this import runs.
  const reservedAdmissionNumbers = new Set();
  for (const row of validRows) {
    const supplied = asOptionalString(row.admissionNumber);
    if (supplied) reservedAdmissionNumbers.add(supplied);
  }

  // One transaction per student. A single Neon/pooler transaction for the
  // whole file expires (default 5s) and then studentParent.create fails with
  // "Transaction not found".
  const txOptions = { maxWait: 15_000, timeout: 30_000 };

  for (const row of validRows) {
    try {
      // Issue the number before the student transaction. generateNextId
      // commits its own sequence update, and nesting that inside this
      // transaction holds a pool connection until the row finishes.
      let admissionNumber = asOptionalString(row.admissionNumber);
      if (!admissionNumber) {
        admissionNumber = await allocateAdmissionNumber(
          tenantId,
          academicYearId,
          reservedAdmissionNumbers,
        );
      }

      const enrollmentId = await prisma.$transaction(async (tx) => {
        const studentData = {
          tenantId,
          gradeId,
          sectionId,
          firstName: asOptionalString(row.firstName),
          middleName: asOptionalString(row.middleName),
          lastName: asOptionalString(row.lastName) || "",
          dateOfBirth: row.dateOfBirth || null,
          gender: asOptionalString(row.gender),
          admissionNumber,
          pen: asOptionalString(row.pen),
          apaarId: asOptionalString(row.apaarId),
          aadhaarNumber: asOptionalString(row.aadhaarNumber),
          casteCategory: asOptionalString(row.casteCategory),
          subCaste: asOptionalString(row.subCaste),
          religion: asOptionalString(row.religion),
          motherTongue: asOptionalString(row.motherTongue),
          bloodGroup: asOptionalString(row.bloodGroup),
          nationality: asOptionalString(row.nationality) || "Indian",
          identificationMarks: asOptionalString(row.identificationMarks),
          fatherName: asOptionalString(row.fatherName),
          fatherOccupation: asOptionalString(row.fatherOccupation),
          fatherPhone: normalizePhone(row.fatherPhone),
          fatherAadhaar: asOptionalString(row.fatherAadhaar),
          motherName: asOptionalString(row.motherName),
          motherOccupation: asOptionalString(row.motherOccupation),
          motherPhone: normalizePhone(row.motherPhone),
          motherAadhaar: asOptionalString(row.motherAadhaar),
          guardianName: asOptionalString(row.guardianName),
          guardianRelation: asOptionalString(row.guardianRelation),
          guardianContact: normalizePhone(row.guardianContact),
          guardianOccupation: asOptionalString(row.guardianOccupation),
          guardianAadhaar: asOptionalString(row.guardianAadhaar),
          classApplyingFor: asOptionalString(row.classApplyingFor),
          mediumOfInstruction: asOptionalString(row.mediumOfInstruction),
          previousSchoolName: asOptionalString(row.previousSchoolName),
          previousClassAttended: asOptionalString(row.previousClassAttended),
          transferCertificateNo: asOptionalString(row.transferCertificateNo),
          dateOfIssueTC: row.dateOfIssueTC || null,
          modeOfTransport: asOptionalString(row.modeOfTransport),
          residentialStatus: asOptionalString(row.residentialStatus),
          permanentAddress: asOptionalString(row.permanentAddress),
          state: asOptionalString(row.state),
          pincode: asOptionalString(row.pincode),
          feePaymentMode: asOptionalString(row.feePaymentMode),
          bankAccountDetails: asOptionalString(row.bankAccountDetails),
          midDayMealEligibility: row.midDayMealEligibility === true,
        };

        const created = await tx.student.create({ data: studentData });

        const enrollment = await tx.studentEnrollment.create({
          data: {
            tenantId,
            studentId: created.id,
            academicYearId,
            gradeId,
            sectionId,
            status: "active",
            schoolTransportOptedIn: isSchoolTransportMode(studentData.modeOfTransport),
            hostelOptedIn: isHostelerStatus(studentData.residentialStatus),
          },
        });

        if (row._pickupPointId) {
          await upsertOnboardPickupAssignment(tx, {
            tenantId,
            enrollmentId: enrollment.id,
            pickupPointId: row._pickupPointId,
          });
        }

        const parentDefs = row._parents || [];
        let primaryAssigned = false;

        for (const def of parentDefs) {
          let parent;

          if (def.phone) {
            if (parentCache[def.phone]) {
              parent = parentCache[def.phone];
              if (def.email && !parent.email) {
                parent = await tx.parent.update({
                  where: { id: parent.id },
                  data: { email: def.email },
                });
                parentCache[def.phone] = parent;
              }
            } else {
              parent = await tx.parent.create({
                data: {
                  tenantId,
                  fullName: def.name,
                  phone: def.phone,
                  email: def.email || null,
                  relation: def.relation,
                },
              });
              parentCache[def.phone] = parent;
            }
          } else if (def.name) {
            const existingParent = await tx.parent.findFirst({
              where: { tenantId, fullName: def.name },
            });

            if (existingParent) {
              parent = existingParent;
              if (def.email && !parent.email) {
                parent = await tx.parent.update({
                  where: { id: parent.id },
                  data: { email: def.email },
                });
              }
            } else {
              parent = await tx.parent.create({
                data: {
                  tenantId,
                  fullName: def.name,
                  phone: null,
                  email: def.email || null,
                  relation: def.relation,
                },
              });
            }
          } else {
            continue;
          }

          const existingLink = await tx.studentParent.findFirst({
            where: { tenantId, studentId: created.id, parentId: parent.id },
          });

          if (!existingLink) {
            const isPrimary = !primaryAssigned;
            await tx.studentParent.create({
              data: {
                tenantId,
                studentId: created.id,
                parentId: parent.id,
                isPrimary,
              },
            });
            if (isPrimary) primaryAssigned = true;
          }
        }

        return enrollment.id;
      }, txOptions);

      enrollmentIds.push(enrollmentId);
      successCount++;
    } catch (err) {
      errors.push({
        row: row._rowNum || 0,
        field: "_system",
        value: asOptionalString(row.firstName) || "",
        error: err.message || "Failed to import this student.",
      });
    }
  }

  const result = { successCount, enrollmentIds, errors };

  // ── 4. Auto-generate roll numbers ────────────────────────────────────────
  try {
    await sectionsService.generateRollNumbers(sectionId, tenantId);
  } catch (err) {
    console.warn("Failed to auto-generate roll numbers after import:", err.message);
    // Non-fatal — students are imported, admin can generate roll numbers manually
  }

  return result;
}

/**
 * Next admission number from the school's pattern.
 * Skips values already present in this file so a supplied number is not reused.
 */
async function allocateAdmissionNumber(tenantId, academicYearId, reserved) {
  const maxAttempts = 25;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const value = await idSequenceService.generateNextId(
      tenantId,
      "admission",
      academicYearId || null,
      null,
    );
    if (!value || reserved.has(value)) continue;
    reserved.add(value);
    return value;
  }
  throw new Error("Could not allocate a unique admission number from the admission pattern.");
}

// ─── Full Import Pipeline ────────────────────────────────────────────────────

/**
 * Complete import pipeline: parse → validate → import.
 *
 * @param {Buffer} fileBuffer - The uploaded Excel file buffer
 * @param {Object} context - { tenantId, academicYearId, gradeId, sectionId }
 * @returns {{ success: boolean, summary: Object, errors: Array }}
 */
export async function importStudentsFromExcel(fileBuffer, context) {
  // 1. Parse
  const rows = parseExcelBuffer(fileBuffer);

  // 2. Validate
  const validation = await validateImportRows(rows, context);

  if (validation.errors.length > 0) {
    return {
      success: false,
      summary: validation.summary,
      errors: validation.errors,
    };
  }

  // 3. Import one student at a time so a Neon timeout cannot roll back the file
  try {
    const result = await importValidatedRows(validation.validRows, validation._parentByPhone);
    const failed = result.errors?.length || 0;
    return {
      success: failed === 0,
      summary: {
        totalRows: rows.length,
        successful: result.successCount,
        failed,
      },
      errors: result.errors || [],
      enrollmentIds: result.enrollmentIds,
    };
  } catch (err) {
    return {
      success: false,
      summary: {
        totalRows: rows.length,
        successful: 0,
        failed: rows.length,
      },
      errors: [
        {
          row: 0,
          field: "_system",
          value: "",
          error: `Database error during import: ${err.message}`,
        },
      ],
    };
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// ─── Faculty / Staff Import ────────────────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════════════════════

const VALID_EMPLOYEE_TYPES = [
  "teacher", "driver", "clerk", "office_boy",
  "admin", "accountant", "security", "cleaner", "other",
];

const VALID_GOVT_ID_TYPES = ["aadhar", "pan", "voter_id", "passport"];

const VALID_VEHICLE_TYPES = ["bus", "van", "car", "auto"];

const FACULTY_MANDATORY_FIELDS = [
  "fullName",
  "phone",
  "employeeType",
];

// Fields that map to Teacher table directly
const FACULTY_FIELDS = [
  "fullName", "email", "phone", "gender", "employeeCode", "employeeType",
  "dateOfBirth", "dateOfJoining", "yearsOfExperience",
  "governmentIdType", "governmentIdNumber",
  "drivingLicenseNumber", "drivingExperienceYears", "vehicleType", "licenseExpiryDate",
];
for (const field of FACULTY_FIELDS) registerImportField(field);

/**
 * Validate email format.
 */


/**
 * Validate all faculty rows and return a list of errors.
 * Does NOT write to the database.
 */
async function validateFacultyRows(rows, tenantId) {
  const errors = [];

  // Pre-fetch existing employee codes for this tenant
  const existingEmployeeCodes = new Set(
    (await prisma.teacher.findMany({
      where: { tenantId, employeeCode: { not: null } },
      select: { employeeCode: true },
    })).map((t) => t.employeeCode)
  );

  // Track employee codes within this batch
  const batchEmployeeCodes = new Set();

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowNum = i + 2;

    // ── Check mandatory fields ──────────────────────────────────────────
    for (const field of FACULTY_MANDATORY_FIELDS) {
      const val = row[field];
      if (val === "" || val === null || val === undefined) {
        errors.push({
          row: rowNum, field, value: "",
          error: `${field} is required.`,
        });
      }
    }

    // ── Validate email format ───────────────────────────────────────────
    const email = row["email"];
    if (email && email !== "" && !isValidEmail(email)) {
      errors.push({
        row: rowNum, field: "email", value: String(email),
        error: `Invalid email format: "${email}".`,
      });
    }

    // ── Validate gender ─────────────────────────────────────────────────
    const gender = row["gender"];
    if (gender && !VALID_GENDERS.includes(gender)) {
      errors.push({
        row: rowNum, field: "gender", value: gender,
        error: `Invalid gender "${gender}". Must be one of: ${VALID_GENDERS.join(", ")}`,
      });
    }

    // ── Validate employeeType ───────────────────────────────────────────
    const employeeType = row["employeeType"];
    if (employeeType && !VALID_EMPLOYEE_TYPES.includes(employeeType)) {
      errors.push({
        row: rowNum, field: "employeeType", value: employeeType,
        error: `Invalid employee type "${employeeType}". Must be one of: ${VALID_EMPLOYEE_TYPES.join(", ")}`,
      });
    }

    // ── Validate dateOfBirth ────────────────────────────────────────────
    const dobRaw = row["dateOfBirth"];
    if (dobRaw && dobRaw !== "") {
      const dob = parseDate(dobRaw);
      if (!dob) {
        errors.push({ row: rowNum, field: "dateOfBirth", value: String(dobRaw), error: "Invalid date format. Use DD/MM/YYYY or YYYY-MM-DD." });
      } else if (dob > new Date()) {
        errors.push({ row: rowNum, field: "dateOfBirth", value: String(dobRaw), error: "Date of birth cannot be in the future." });
      }
    }

    // ── Validate dateOfJoining ──────────────────────────────────────────
    const dojRaw = row["dateOfJoining"];
    if (dojRaw && dojRaw !== "") {
      const doj = parseDate(dojRaw);
      if (!doj) {
        errors.push({ row: rowNum, field: "dateOfJoining", value: String(dojRaw), error: "Invalid date format. Use DD/MM/YYYY or YYYY-MM-DD." });
      }
    }

    // ── Validate licenseExpiryDate ──────────────────────────────────────
    const ledRaw = row["licenseExpiryDate"];
    if (ledRaw && ledRaw !== "") {
      const led = parseDate(ledRaw);
      if (!led) {
        errors.push({ row: rowNum, field: "licenseExpiryDate", value: String(ledRaw), error: "Invalid date format. Use DD/MM/YYYY or YYYY-MM-DD." });
      }
    }

    // ── Validate governmentIdType ───────────────────────────────────────
    const govIdType = row["governmentIdType"];
    if (govIdType && !VALID_GOVT_ID_TYPES.includes(govIdType)) {
      errors.push({
        row: rowNum, field: "governmentIdType", value: govIdType,
        error: `Invalid government ID type "${govIdType}". Must be one of: ${VALID_GOVT_ID_TYPES.join(", ")}`,
      });
    }

    // ── Validate vehicleType ────────────────────────────────────────────
    const vType = row["vehicleType"];
    if (vType && !VALID_VEHICLE_TYPES.includes(vType)) {
      errors.push({
        row: rowNum, field: "vehicleType", value: vType,
        error: `Invalid vehicle type "${vType}". Must be one of: ${VALID_VEHICLE_TYPES.join(", ")}`,
      });
    }

    // ── Validate employeeCode uniqueness ────────────────────────────────
    const employeeCode = asOptionalString(row["employeeCode"]);
    if (employeeCode) {
      if (existingEmployeeCodes.has(employeeCode)) {
        errors.push({
          row: rowNum, field: "employeeCode", value: employeeCode,
          error: `Employee code "${employeeCode}" already exists for another staff member in this school.`,
        });
      } else if (batchEmployeeCodes.has(employeeCode)) {
        errors.push({
          row: rowNum, field: "employeeCode", value: employeeCode,
          error: `Duplicate employee code "${employeeCode}" within the uploaded file.`,
        });
      } else {
        batchEmployeeCodes.add(employeeCode);
      }
    }
  }

  if (errors.length > 0) {
    return {
      errors,
      validRows: [],
      summary: { totalRows: rows.length, validRows: 0, errorCount: errors.length },
    };
  }

  // Build cleaned rows
  const validRows = [];
  for (const row of rows) {
    const cleaned = {};
    for (const field of FACULTY_FIELDS) {
      if (row[field] !== "" && row[field] !== undefined && row[field] !== null) {
        cleaned[field] = row[field];
      }
    }
    if (cleaned.dateOfBirth) cleaned.dateOfBirth = parseDate(cleaned.dateOfBirth);
    if (cleaned.dateOfJoining) cleaned.dateOfJoining = parseDate(cleaned.dateOfJoining);
    if (cleaned.licenseExpiryDate) cleaned.licenseExpiryDate = parseDate(cleaned.licenseExpiryDate);
    if (cleaned.yearsOfExperience != null) cleaned.yearsOfExperience = Number(cleaned.yearsOfExperience);
    if (cleaned.drivingExperienceYears != null) cleaned.drivingExperienceYears = Number(cleaned.drivingExperienceYears);
    cleaned._tenantId = tenantId;
    validRows.push(cleaned);
  }

  return {
    errors: [],
    validRows,
    summary: { totalRows: rows.length, validRows: validRows.length, errorCount: 0 },
  };
}

/**
 * Import validated faculty rows into the database within a single transaction.
 */
async function importValidatedFaculty(validRows) {
  if (!validRows || validRows.length === 0) {
    throw new Error("No valid rows to import.");
  }

  const tenantId = validRows[0]._tenantId;
  const teacherIds = [];
  const errors = [];
  let successCount = 0;
  const txOptions = { maxWait: 15_000, timeout: 30_000 };

  for (const [index, row] of validRows.entries()) {
    try {
      const teacherId = await prisma.$transaction(async (tx) => {
        let employeeCode = asOptionalString(row.employeeCode);
        if (!employeeCode) {
          try {
            employeeCode = await idSequenceService.generateNextId(
              tenantId,
              "employee_code",
              null,
              null,
            );
          } catch {
            employeeCode = null;
          }
        }

        const teacherData = {
          tenantId,
          fullName: asOptionalString(row.fullName),
          email: asOptionalString(row.email),
          phone: asOptionalString(row.phone),
          gender: asOptionalString(row.gender),
          employeeCode,
          employeeType: asOptionalString(row.employeeType) || "teacher",
          dateOfBirth: row.dateOfBirth || null,
          dateOfJoining: row.dateOfJoining || null,
          yearsOfExperience: row.yearsOfExperience != null ? row.yearsOfExperience : null,
          governmentIdType: asOptionalString(row.governmentIdType),
          governmentIdNumber: asOptionalString(row.governmentIdNumber),
          drivingLicenseNumber: asOptionalString(row.drivingLicenseNumber),
          drivingExperienceYears: row.drivingExperienceYears != null ? row.drivingExperienceYears : null,
          vehicleType: asOptionalString(row.vehicleType),
          licenseExpiryDate: row.licenseExpiryDate || null,
        };

        const created = await tx.teacher.create({ data: teacherData });
        return created.id;
      }, txOptions);

      teacherIds.push(teacherId);
      successCount++;
    } catch (err) {
      errors.push({
        row: index + 2,
        field: "_system",
        value: asOptionalString(row.fullName) || "",
        error: err.message || "Failed to import this staff member.",
      });
    }
  }

  return { successCount, teacherIds, errors };
}

/**
 * Complete faculty import pipeline: parse → validate → import.
 *
 * @param {Buffer} fileBuffer - The uploaded Excel file buffer
 * @param {string} tenantId - The tenant ID
 * @returns {{ success: boolean, summary: Object, errors: Array }}
 */
export async function importFacultyFromExcel(fileBuffer, tenantId) {
  // 1. Parse
  const rows = parseExcelBuffer(fileBuffer);

  // 2. Validate
  const validation = await validateFacultyRows(rows, tenantId);

  if (validation.errors.length > 0) {
    return {
      success: false,
      summary: validation.summary,
      errors: validation.errors,
    };
  }

  // 3. Import
  try {
    const result = await importValidatedFaculty(validation.validRows);
    const failed = result.errors?.length || 0;
    return {
      success: failed === 0,
      summary: {
        totalRows: rows.length,
        successful: result.successCount,
        failed,
      },
      errors: result.errors || [],
      teacherIds: result.teacherIds,
    };
  } catch (err) {
    return {
      success: false,
      summary: { totalRows: rows.length, successful: 0, failed: rows.length },
      errors: [
        { row: 0, field: "_system", value: "", error: `Database error during import: ${err.message}` },
      ],
    };
  }
}
