import assert from "node:assert/strict";
import test from "node:test";
import { growthCount, indiaDate, indiaMonthStart, snapshotDate } from "./corporate-dashboard.js";

test("india dates follow the Asia/Kolkata calendar", () => {
  const afternoon = new Date("2026-10-05T18:00:00+05:30");
  assert.equal(indiaDate(afternoon), "2026-10-05");
  assert.equal(indiaMonthStart(afternoon).toISOString(), "2026-09-30T18:30:00.000Z");
  assert.equal(snapshotDate(afternoon).toISOString(), "2026-10-05T00:00:00.000Z");

  assert.equal(indiaDate(new Date("2026-10-04T20:30:00.000Z")), "2026-10-05");
  assert.equal(indiaDate(new Date("2026-10-04T18:29:00.000Z")), "2026-10-04");
});

test("growth stays empty until a previous snapshot exists", () => {
  assert.equal(growthCount(10, null), null);
  assert.equal(growthCount(10, undefined), null);
  assert.equal(growthCount(12, 10), 2);
  assert.equal(growthCount(8, 10), -2);
  assert.equal(growthCount(10, 0), 10);
});
