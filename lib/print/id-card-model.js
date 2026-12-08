export const ID_CARD_FORMATS = ["classic", "banner", "split", "quiet"];

export const DEFAULT_LABELS = {
  admissionNumber: "Adm. no.",
  classSection: "Class",
  rollNumber: "Roll",
  bloodGroup: "Blood",
  dateOfBirth: "DOB",
  guardian: "Guardian",
  emergencyPhone: "Emergency",
};

const FORMAT_DEFAULTS = {
  classic: {
    layout: "photo-left",
    sides: "front-back",
    accent: "#1e3a8a",
    headerText: "Student identity card",
    extraLine: "",
    footerText: "If found, please return to the school office.",
    validThrough: "",
    showPhoto: true,
    showAdmissionNumber: true,
    showClassSection: true,
    showRollNumber: true,
    showBloodGroup: true,
    showDateOfBirth: false,
    showGuardian: false,
    showEmergencyPhone: true,
    showQr: true,
    labels: DEFAULT_LABELS,
  },
  banner: {
    layout: "photo-left",
    sides: "front-back",
    accent: "#0f766e",
    headerText: "Student identity card",
    extraLine: "",
    footerText: "If found, please return to the school office.",
    validThrough: "",
    showPhoto: true,
    showAdmissionNumber: true,
    showClassSection: true,
    showRollNumber: true,
    showBloodGroup: true,
    showDateOfBirth: true,
    showGuardian: false,
    showEmergencyPhone: true,
    showQr: true,
    labels: DEFAULT_LABELS,
  },
  split: {
    layout: "photo-left",
    sides: "front-back",
    accent: "#1d4ed8",
    headerText: "Identity card",
    extraLine: "",
    footerText: "If found, please return to the school office.",
    validThrough: "",
    showPhoto: true,
    showAdmissionNumber: true,
    showClassSection: true,
    showRollNumber: true,
    showBloodGroup: false,
    showDateOfBirth: true,
    showGuardian: true,
    showEmergencyPhone: true,
    showQr: true,
    labels: DEFAULT_LABELS,
  },
  quiet: {
    layout: "photo-right",
    sides: "front",
    accent: "#334155",
    headerText: "Student",
    extraLine: "",
    footerText: "If found, please return to the school office.",
    validThrough: "",
    showPhoto: true,
    showAdmissionNumber: true,
    showClassSection: true,
    showRollNumber: true,
    showBloodGroup: false,
    showDateOfBirth: false,
    showGuardian: false,
    showEmergencyPhone: false,
    showQr: false,
    labels: DEFAULT_LABELS,
  },
};

function isFormat(value) {
  return ID_CARD_FORMATS.includes(value);
}

function clip(value, fallback, max) {
  const raw = typeof value === "string" ? value : fallback;
  return String(raw).slice(0, max);
}

function flag(value, fallback) {
  return typeof value === "boolean" ? value : fallback;
}

function validAccent(value, fallback) {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback;
}

export function normalizeLabels(raw, fallback = DEFAULT_LABELS) {
  const src = raw && typeof raw === "object" ? raw : {};
  const base = fallback && typeof fallback === "object" ? fallback : DEFAULT_LABELS;
  const labels = {};
  for (const key of Object.keys(DEFAULT_LABELS)) {
    const typed = typeof src[key] === "string" ? src[key].trim() : "";
    const inherited = typeof base[key] === "string" && base[key].trim() ? base[key].trim() : DEFAULT_LABELS[key];
    labels[key] = (typed || inherited).slice(0, 18);
  }
  return labels;
}

export function normalizeIdCardStyle(raw, format) {
  const key = isFormat(format) ? format : "classic";
  const fallback = FORMAT_DEFAULTS[key];
  const src = raw && typeof raw === "object" ? raw : {};
  return {
    layout: src.layout === "photo-right" || src.layout === "photo-left" ? src.layout : fallback.layout,
    sides: src.sides === "front" || src.sides === "front-back" ? src.sides : fallback.sides,
    accent: validAccent(src.accent, fallback.accent),
    headerText: clip(src.headerText, fallback.headerText, 60),
    extraLine: clip(src.extraLine, fallback.extraLine, 80),
    footerText: clip(src.footerText, fallback.footerText, 160),
    validThrough: clip(src.validThrough, fallback.validThrough, 40),
    showPhoto: flag(src.showPhoto, fallback.showPhoto),
    showAdmissionNumber: flag(src.showAdmissionNumber, fallback.showAdmissionNumber),
    showClassSection: flag(src.showClassSection, fallback.showClassSection),
    showRollNumber: flag(src.showRollNumber, fallback.showRollNumber),
    showBloodGroup: flag(src.showBloodGroup, fallback.showBloodGroup),
    showDateOfBirth: flag(src.showDateOfBirth, fallback.showDateOfBirth),
    showGuardian: flag(src.showGuardian, fallback.showGuardian),
    showEmergencyPhone: flag(src.showEmergencyPhone, fallback.showEmergencyPhone),
    showQr: flag(src.showQr, fallback.showQr),
    labels: normalizeLabels(src.labels, fallback.labels),
  };
}

function normalizeSaved(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const saved = {};
  for (const format of ID_CARD_FORMATS) {
    if (!src[format] || typeof src[format] !== "object") continue;
    saved[format] = normalizeIdCardStyle(src[format], format);
  }
  return saved;
}

export function normalizeIdCardTemplate(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const format = isFormat(src.format) ? src.format : "classic";
  const style = normalizeIdCardStyle(src, format);
  const saved = normalizeSaved(src.saved);
  saved[format] = style;
  return { format, ...style, saved };
}

export function defaultIdCard(format) {
  const key = isFormat(format) ? format : "classic";
  return normalizeIdCardTemplate({ format: key });
}

export const DEFAULT_ID_CARD = defaultIdCard("classic");

export function applyIdCardFormat(current, nextFormat) {
  const doc = normalizeIdCardTemplate(current);
  const next = isFormat(nextFormat) ? nextFormat : "classic";
  if (doc.format === next) return doc;
  const saved = { ...doc.saved, [doc.format]: normalizeIdCardStyle(doc, doc.format) };
  const stored = saved[next] || FORMAT_DEFAULTS[next];
  return normalizeIdCardTemplate({ format: next, ...normalizeIdCardStyle(stored, next), saved });
}

const FIELD_SPECS = [
  ["showAdmissionNumber", "admissionNumber", "admissionNumber"],
  ["showClassSection", "classSection", "classSection"],
  ["showRollNumber", "rollNumber", "rollNumber"],
  ["showBloodGroup", "bloodGroup", "bloodGroup"],
  ["showDateOfBirth", "dateOfBirth", "dateOfBirth"],
  ["showGuardian", "guardian", "guardianName"],
  ["showEmergencyPhone", "emergencyPhone", "emergencyPhone"],
];

export function idCardFieldRows(template, person) {
  const labels = template?.labels || {};
  const rows = [];
  for (const [flagName, labelKey, valueKey] of FIELD_SPECS) {
    if (!template?.[flagName]) continue;
    const value = person?.[valueKey];
    if (value == null || String(value).trim() === "") continue;
    const custom = typeof labels[labelKey] === "string" ? labels[labelKey].trim() : "";
    rows.push({
      label: custom || DEFAULT_LABELS[labelKey],
      value: String(value).trim(),
    });
  }
  return rows;
}

export const SAMPLE_ID_CARD_PERSON = {
  fullName: "Aanya Kapoor",
  admissionNumber: "VPS-24018",
  classSection: "Grade 4 - A",
  rollNumber: "12",
  bloodGroup: "B+",
  dateOfBirth: "12 Apr 2016",
  guardianName: "Rohit Kapoor",
  emergencyPhone: "98765 43210",
  academicYear: "2025-26",
  initials: "AK",
};
