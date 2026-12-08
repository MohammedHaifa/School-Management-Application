import assert from "node:assert/strict";
import test from "node:test";
import { sortRegisterStudents } from "./roll-number-order.js";

test("attendance register rolls sort as numbers, with blanks last", () => {
  const rows = [
    { rollNumber: "10", studentName: "Ten" },
    { rollNumber: "2", studentName: "Two" },
    { rollNumber: "1", studentName: "One" },
    { rollNumber: "11", studentName: "Eleven" },
    { rollNumber: null, studentName: "No Roll" },
    { rollNumber: "02", studentName: "Zero Two" },
    { rollNumber: "2", studentName: "Also Two" },
    { rollNumber: "10A", studentName: "Ten A" },
    { rollNumber: "A10", studentName: "Ay Ten" },
    { rollNumber: "A2", studentName: "Ay Two" },
  ];

  assert.deepEqual(
    sortRegisterStudents(rows).map((row) => `${row.rollNumber ?? ""}:${row.studentName}`),
    [
      "1:One",
      "02:Zero Two",
      "2:Also Two",
      "2:Two",
      "10:Ten",
      "10A:Ten A",
      "11:Eleven",
      "A2:Ay Two",
      "A10:Ay Ten",
      ":No Roll",
    ],
  );
});
