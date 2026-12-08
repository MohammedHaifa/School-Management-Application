import assert from "node:assert/strict";
import test from "node:test";
import {
  canStaffPrintIdCards,
  idCardBatchMeta,
  idCardCheckedDownload,
  idCardDownloadFileName,
  idCardEmptyMessage,
  idCardInitialCheckedIds,
  normalizeIdCardQuery,
  prepareIdCardPhotos,
  sortIdCardPeople,
} from "./id-card-batch.js";

const PNG = Uint8Array.from(
  Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  ),
);

function person(overrides) {
  return {
    fullName: "Student",
    classSection: "Grade 4 - A",
    sectionName: "A",
    gradeName: "Grade 4",
    rollNumber: "1",
    admissionNumber: "A-1",
    photoUrl: "",
    ...overrides,
  };
}

test("ID card roster sorts by section, then roll number, then name", () => {
  const sorted = sortIdCardPeople([
    person({ fullName: "Bea", sectionName: "B", rollNumber: "2" }),
    person({ fullName: "Ten", sectionName: "A", rollNumber: "10" }),
    person({ fullName: "Zed", sectionName: "A", rollNumber: "2" }),
    person({ fullName: "Amy", sectionName: "A", rollNumber: "2" }),
    person({ fullName: "No Roll", sectionName: "A", rollNumber: "" }),
    person({ fullName: "Section Ten", sectionName: "10", rollNumber: "1" }),
    person({ fullName: "Section Two", sectionName: "2", rollNumber: "1" }),
  ]);
  assert.deepEqual(
    sorted.map((row) => `${row.sectionName}:${row.rollNumber}:${row.fullName}`),
    [
      "2:1:Section Two",
      "10:1:Section Ten",
      "A:2:Amy",
      "A:2:Zed",
      "A:10:Ten",
      "A::No Roll",
      "B:2:Bea",
    ],
  );
});

test("ID card file names follow the grade, section, or one student", () => {
  assert.equal(idCardDownloadFileName({ scope: "grade", gradeName: "Grade 4" }), "id-cards-grade-4.pdf");
  assert.equal(
    idCardDownloadFileName({ scope: "section", gradeName: "Grade 4", sectionName: "A" }),
    "id-cards-grade-4-a.pdf",
  );
  assert.equal(
    idCardDownloadFileName({ scope: "student", admissionNumber: "ADM/100" }),
    "id-card-adm-100.pdf",
  );
  assert.equal(
    idCardDownloadFileName({ scope: "student", admissionNumber: "../../etc" }),
    "id-card-etc.pdf",
  );
  assert.equal(idCardDownloadFileName({ scope: "student", admissionNumber: "" }), "id-card-student.pdf");
  assert.equal(
    idCardDownloadFileName({ scope: "selected", gradeName: "Grade 4", sectionName: "A" }),
    "id-cards-grade-4-a-selected.pdf",
  );
  assert.equal(
    idCardDownloadFileName({ scope: "selected", gradeName: "Grade 4" }),
    "id-cards-grade-4-selected.pdf",
  );
});

test("a grade batch lists students who have no photo URL", () => {
  const meta = idCardBatchMeta(
    [
      person({
        fullName: "No Photo",
        rollNumber: "2",
        enrollmentId: "e2",
        photoUrl: "  ",
        gradeId: "g4",
        sectionId: "sA",
        courseId: "c1",
      }),
      person({
        fullName: "Has Photo",
        rollNumber: "1",
        enrollmentId: "e1",
        photoUrl: "https://photos.example/a.png",
      }),
    ],
    { gradeId: "g4", sectionId: "sA" },
  );
  assert.equal(meta.scope, "section");
  assert.equal(meta.fileName, "id-cards-grade-4-a.pdf");
  assert.equal(meta.courseId, "c1");
  assert.equal(meta.students[0].hasPhoto, false);
  assert.equal(meta.missing.length, 1);
  assert.equal(meta.missing[0].name, "No Photo");
  assert.equal(meta.missing[0].rollNumber, "2");
  assert.equal("reason" in meta.missing[0], false);
});

test("one student does not need a grade, and an empty choice is rejected", () => {
  assert.deepEqual(normalizeIdCardQuery({ enrollmentId: "enr-1", gradeId: "g", sectionId: "s" }), {
    gradeId: "",
    sectionId: "",
    enrollmentId: "enr-1",
    enrollmentIds: [],
  });
  assert.deepEqual(normalizeIdCardQuery({ enrollmentId: "enr-1", enrollmentIds: ["other"] }), {
    gradeId: "",
    sectionId: "",
    enrollmentId: "enr-1",
    enrollmentIds: [],
  });
  assert.equal(idCardEmptyMessage({ enrollmentId: "enr-1" }), "That student is not on the active roster.");
  assert.equal(idCardEmptyMessage({ sectionId: "s" }), "No active students in this section.");
  assert.throws(() => normalizeIdCardQuery({}), /Choose a grade/);
});

test("a checked subset stays inside the grade", () => {
  assert.deepEqual(normalizeIdCardQuery({ gradeId: "g", sectionId: "s", enrollmentIds: "e1, e2, e1" }), {
    gradeId: "g",
    sectionId: "s",
    enrollmentId: "",
    enrollmentIds: ["e1", "e2"],
  });
  assert.deepEqual(normalizeIdCardQuery({ gradeId: " g ", enrollmentIds: [" e1 ", "", "e1", "e2"] }), {
    gradeId: "g",
    sectionId: "",
    enrollmentId: "",
    enrollmentIds: ["e1", "e2"],
  });
  assert.throws(() => normalizeIdCardQuery({ enrollmentIds: "e1" }), /Choose a grade/);
  assert.throws(
    () => normalizeIdCardQuery({ gradeId: "g", enrollmentIds: "x".repeat(65) }),
    /not valid/,
  );
  assert.throws(
    () =>
      normalizeIdCardQuery({
        gradeId: "g",
        enrollmentIds: Array.from({ length: 2001 }, (_, index) => `e${index}`),
      }),
    /fewer students/,
  );
  assert.equal(
    idCardEmptyMessage({ gradeId: "g", enrollmentIds: ["e1"] }),
    "None of the selected students are on the active roster.",
  );

  const mixed = idCardBatchMeta(
    [
      person({ sectionName: "A", sectionId: "sA", enrollmentId: "e1", gradeId: "g4" }),
      person({ sectionName: "B", sectionId: "sB", enrollmentId: "e2", gradeId: "g4" }),
    ],
    { gradeId: "g4", enrollmentIds: ["e1", "e2"] },
  );
  assert.equal(mixed.scope, "selected");
  assert.equal(mixed.sectionName, "");
  assert.equal(mixed.fileName, "id-cards-grade-4-selected.pdf");

  const oneSection = idCardBatchMeta(
    [
      person({ sectionName: "A", sectionId: "sA", enrollmentId: "e1", gradeId: "g4" }),
      person({ sectionName: "A", sectionId: "sA", enrollmentId: "e2", gradeId: "g4" }),
    ],
    { gradeId: "g4", sectionId: "sA", enrollmentIds: ["e1", "e2"] },
  );
  assert.equal(oneSection.fileName, "id-cards-grade-4-a-selected.pdf");
  assert.equal(oneSection.sectionId, "sA");
});

test("checkboxes default to the whole list, and a staff link checks one student", () => {
  const students = [
    { enrollmentId: "e1", admissionNumber: "ADM/1", sectionName: "A" },
    { enrollmentId: "e2", admissionNumber: "ADM/2", sectionName: "A" },
    { enrollmentId: "e3", admissionNumber: "ADM/3", sectionName: "B" },
  ];
  assert.deepEqual(idCardInitialCheckedIds(students, ""), ["e1", "e2", "e3"]);
  assert.deepEqual(idCardInitialCheckedIds(students, "e2"), ["e2"]);
  assert.deepEqual(idCardInitialCheckedIds(students, "missing"), ["e1", "e2", "e3"]);

  const everyone = idCardCheckedDownload({
    gradeId: "g",
    sectionId: "s",
    gradeName: "Grade 4",
    rosterFileName: "id-cards-grade-4-a.pdf",
    students,
    selectedIds: ["e1", "e2", "e3"],
  });
  assert.deepEqual(everyone.query, { gradeId: "g", sectionId: "s" });
  assert.equal(everyone.fileName, "id-cards-grade-4-a.pdf");

  const one = idCardCheckedDownload({
    gradeId: "g",
    sectionId: "s",
    gradeName: "Grade 4",
    students,
    selectedIds: new Set(["e2"]),
  });
  assert.deepEqual(one.query, { enrollmentId: "e2" });
  assert.equal(one.fileName, "id-card-adm-2.pdf");

  const subset = idCardCheckedDownload({
    gradeId: "g",
    sectionId: "s",
    gradeName: "Grade 4",
    students,
    selectedIds: ["e1", "e3"],
  });
  assert.deepEqual(subset.query, { gradeId: "g", sectionId: "s", enrollmentIds: ["e1", "e3"] });
  assert.equal(subset.fileName, "id-cards-grade-4-selected.pdf");
  assert.equal(subset.selected.length, 2);

  const sameSection = idCardCheckedDownload({
    gradeId: "g",
    gradeName: "Grade 4",
    students,
    selectedIds: ["e1", "e2"],
  });
  assert.deepEqual(sameSection.query, { gradeId: "g", enrollmentIds: ["e1", "e2"] });
  assert.equal(sameSection.fileName, "id-cards-grade-4-a-selected.pdf");

  assert.equal(
    idCardCheckedDownload({ gradeId: "g", students, selectedIds: [] }).query,
    null,
  );
});

test("parents cannot print ID cards; staff who can open students can", () => {
  assert.equal(canStaffPrintIdCards(["students:read:own"]), false);
  assert.equal(canStaffPrintIdCards(["students:read:section"]), true);
  assert.equal(canStaffPrintIdCards(["students:read"]), true);
  assert.equal(canStaffPrintIdCards(["admin:super"]), true);
  assert.equal(canStaffPrintIdCards([]), false);
});

test("missing photos are skipped and a failed photo does not stop the others", async () => {
  let active = 0;
  let maxActive = 0;
  const people = [
    person({ fullName: "No Photo", rollNumber: "1", photoUrl: "" }),
    person({ fullName: "Slow", rollNumber: "2", photoUrl: "https://photos.example/slow.png" }),
    person({ fullName: "Ok", rollNumber: "3", photoUrl: "https://photos.example/ok.png" }),
    person({ fullName: "Bad", rollNumber: "4", photoUrl: "https://photos.example/bad.png" }),
    person({ fullName: "Down", rollNumber: "5", photoUrl: "https://photos.example/down.png" }),
    person({ fullName: "Junk Jpeg", rollNumber: "6", photoUrl: "https://photos.example/junk.jpg" }),
  ];

  const result = await prepareIdCardPhotos(people, {
    concurrency: 2,
    fetchImpl: async (url) => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((resolve) => setTimeout(resolve, 15));
      active -= 1;
      const href = String(url);
      if (href.includes("slow")) {
        const error = new Error("The operation was aborted due to timeout");
        error.name = "TimeoutError";
        throw error;
      }
      if (href.includes("bad")) {
        return { ok: true, arrayBuffer: async () => new TextEncoder().encode("not-an-image").buffer };
      }
      if (href.includes("down")) {
        return { ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) };
      }
      if (href.includes("junk")) {
        return { ok: true, arrayBuffer: async () => Uint8Array.from([0xff, 0xd8, 0xff, 0x00]).buffer };
      }
      return {
        ok: true,
        arrayBuffer: async () => pngBuffer(),
      };
    },
  });

  assert.ok(maxActive <= 2);
  assert.equal(result.missing.length, 1);
  assert.equal(result.missing[0].name, "No Photo");
  assert.deepEqual(
    result.failed.map((row) => `${row.name}: ${row.reason}`),
    [
      "Slow: Timed out",
      "Bad: Not a JPEG or PNG",
      "Down: Could not fetch",
      "Junk Jpeg: Not a JPEG or PNG",
    ],
  );
  assert.equal(result.people[2].photoBytes?.length, PNG.length);
  assert.equal(result.people[0].photoBytes, null);
  assert.equal(result.people[1].photoBytes, null);
});

function pngBuffer() {
  return PNG.buffer.slice(PNG.byteOffset, PNG.byteOffset + PNG.byteLength);
}
