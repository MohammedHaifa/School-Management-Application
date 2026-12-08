import assert from "node:assert/strict";
import test from "node:test";
import {
  applyIdCardFormat,
  idCardFieldRows,
  normalizeIdCardTemplate,
  SAMPLE_ID_CARD_PERSON,
} from "./id-card-model.js";

test("a saved card without a format stays the side-photo card", () => {
  const template = normalizeIdCardTemplate({
    layout: "photo-right",
    accent: "#b91c1c",
    headerText: "School ID",
    showPhoto: false,
    showDateOfBirth: true,
  });

  assert.equal(template.format, "classic");
  assert.equal(template.layout, "photo-right");
  assert.equal(template.accent, "#b91c1c");
  assert.equal(template.headerText, "School ID");
  assert.equal(template.showPhoto, false);
  assert.equal(template.showDateOfBirth, true);
  assert.equal(template.labels.admissionNumber, "Adm. no.");
  assert.equal(template.saved.classic.accent, "#b91c1c");
});

test("each format starts with its own color until the school changes it", () => {
  assert.equal(normalizeIdCardTemplate({ format: "banner" }).accent, "#0f766e");
  assert.equal(normalizeIdCardTemplate({ format: "split" }).accent, "#1d4ed8");
  assert.equal(normalizeIdCardTemplate({ format: "quiet" }).sides, "front");
  assert.equal(normalizeIdCardTemplate({ format: "poster" }).format, "classic");
});

test("switching formats keeps the labels and color of each one", () => {
  const classic = normalizeIdCardTemplate({
    format: "classic",
    accent: "#b91c1c",
    labels: { admissionNumber: "Admission" },
  });
  const banner = applyIdCardFormat(classic, "banner");
  assert.equal(banner.format, "banner");
  assert.equal(banner.accent, "#0f766e");
  assert.equal(banner.saved.classic.accent, "#b91c1c");
  assert.equal(banner.saved.classic.labels.admissionNumber, "Admission");

  const recolored = { ...banner, accent: "#115e59", labels: { ...banner.labels, rollNumber: "Roll no." } };
  const back = applyIdCardFormat(recolored, "classic");
  assert.equal(back.accent, "#b91c1c");
  assert.equal(back.labels.admissionNumber, "Admission");

  const bannerAgain = applyIdCardFormat(back, "banner");
  assert.equal(bannerAgain.accent, "#115e59");
  assert.equal(bannerAgain.labels.rollNumber, "Roll no.");
});

test("field labels are trimmed and the printed rows follow the toggles", () => {
  const template = normalizeIdCardTemplate({
    format: "classic",
    showBloodGroup: false,
    showGuardian: true,
    labels: { admissionNumber: "  Admission number extra  ", classSection: "   " },
  });
  assert.equal(template.labels.admissionNumber, "Admission number e");
  assert.equal(template.labels.classSection, "Class");

  const rows = idCardFieldRows(template, { ...SAMPLE_ID_CARD_PERSON, bloodGroup: "B+" });
  assert.deepEqual(
    rows.map((row) => row.label),
    ["Admission number e", "Class", "Roll", "Guardian", "Emergency"],
  );
  assert.equal(rows.find((row) => row.label === "Guardian")?.value, "Rohit Kapoor");
});
