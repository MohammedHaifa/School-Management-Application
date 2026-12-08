import assert from "node:assert/strict";
import test from "node:test";
import { PDFDocument, PDFName } from "pdf-lib";
import { buildIdCardSheetPdf } from "./id-card.js";
import { ID_CARD_FORMATS, normalizeIdCardTemplate, SAMPLE_ID_CARD_PERSON } from "../../../print/id-card-model.js";

const school = {
  schoolName: "Radha School of Learning",
  contactPhone: "9876543210",
  contactEmail: "office@school.edu",
  contactAddress: { street: "12 Lake Road", city: "Hyderabad", state: "Telangana", zip: "500001" },
};

test("each ID card format prints a front and a back", async () => {
  const lengths = [];
  for (const format of ID_CARD_FORMATS) {
    const template = normalizeIdCardTemplate({
      format,
      sides: "front-back",
      labels: { admissionNumber: "Admission", rollNumber: "Roll no." },
      validThrough: "31 Mar 2027",
    });
    const bytes = await buildIdCardSheetPdf({ school, template, people: [] });
    const pdf = await PDFDocument.load(bytes);
    assert.equal(pdf.getPageCount(), 2, format);
    assert.ok(pdf.getPage(0).getHeight() > pdf.getPage(0).getWidth(), format);
    lengths.push(bytes.length);
    assert.ok(bytes.length > 1500, format);
  }
  assert.equal(new Set(lengths).size, ID_CARD_FORMATS.length);
});

const PNG = Uint8Array.from(
  Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  ),
);

function imageCount(pdf) {
  let count = 0;
  for (const page of pdf.getPages()) {
    const resources = page.node.Resources();
    if (!resources) continue;
    const xObject = resources.get(PDFName.of("XObject"));
    if (!xObject) continue;
    const dict = pdf.context.lookup(xObject);
    if (!dict || typeof dict.entries !== "function") continue;
    count += dict.entries().length;
  }
  return count;
}

test("a front-only card has no back page, and one student still uses the sheet", async () => {
  const front = await buildIdCardSheetPdf({
    school,
    template: normalizeIdCardTemplate({ format: "quiet", sides: "front" }),
    people: [{ ...SAMPLE_ID_CARD_PERSON, fullName: "Only Child" }],
  });
  const frontPdf = await PDFDocument.load(front);
  assert.equal(frontPdf.getPageCount(), 1);

  const one = await buildIdCardSheetPdf({
    school,
    template: normalizeIdCardTemplate({ format: "classic", sides: "front-back" }),
    people: [{ ...SAMPLE_ID_CARD_PERSON, fullName: "Lost Card" }],
  });
  const onePdf = await PDFDocument.load(one);
  assert.equal(onePdf.getPageCount(), 2);
  assert.ok(onePdf.getPage(0).getHeight() > onePdf.getPage(0).getWidth());
});

test("nine students fill a second sheet, and fronts are mirrored onto backs", async () => {
  const people = Array.from({ length: 9 }, (_, index) => ({
    ...SAMPLE_ID_CARD_PERSON,
    fullName: `Student ${index + 1}`,
  }));
  const both = await PDFDocument.load(
    await buildIdCardSheetPdf({
      school,
      template: normalizeIdCardTemplate({ format: "banner", sides: "front-back" }),
      people,
    }),
  );
  assert.equal(both.getPageCount(), 4);
  const frontOnly = await PDFDocument.load(
    await buildIdCardSheetPdf({
      school,
      template: normalizeIdCardTemplate({ format: "quiet", sides: "front" }),
      people,
    }),
  );
  assert.equal(frontOnly.getPageCount(), 2);
});

test("passport photos are clipped onto every format and a bad photo still prints", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error("sample must not fetch photos");
  };
  try {
    for (const format of ID_CARD_FORMATS) {
      const bytes = await buildIdCardSheetPdf({
        school,
        template: normalizeIdCardTemplate({ format, sides: "front-back", showPhoto: true }),
        people: [{ ...SAMPLE_ID_CARD_PERSON, photoBytes: PNG }],
      });
      const pdf = await PDFDocument.load(bytes);
      assert.ok(imageCount(pdf) >= 1, format);
    }

    const sample = await buildIdCardSheetPdf({
      school,
      template: normalizeIdCardTemplate({ format: "classic" }),
      people: [],
    });
    const samplePdf = await PDFDocument.load(sample);
    assert.equal(imageCount(samplePdf), 0);
    assert.equal(samplePdf.getPageCount(), 2);

    const broken = await buildIdCardSheetPdf({
      school,
      template: normalizeIdCardTemplate({ format: "split", sides: "front" }),
      people: [{ ...SAMPLE_ID_CARD_PERSON, photoBytes: Uint8Array.from([0xff, 0xd8, 0xff, 0x00]) }],
    });
    const brokenPdf = await PDFDocument.load(broken);
    assert.equal(brokenPdf.getPageCount(), 1);
    assert.equal(imageCount(brokenPdf), 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
