import assert from "node:assert/strict"
import test from "node:test"
import { rollupTermsByName } from "./fee-insight-range.js"

test("terms that share a name across sections become one row", () => {
  const rows = rollupTermsByName([
    { id: "a1", name: "Term 1", dueDate: "2026-06-01", sortOrder: 0, expected: 10000, collected: 4000 },
    { id: "b1", name: "Term 1", dueDate: "2026-06-10", sortOrder: 0, expected: 8000, collected: 1000 },
    { id: "a2", name: "Term 2", dueDate: "2026-09-01", sortOrder: 1, expected: 10000, collected: 0 },
    { id: "b2", name: "term 2", dueDate: "2026-09-15", sortOrder: 1, expected: 8000, collected: 2000 },
  ])

  assert.deepEqual(
    rows.map((row) => row.name),
    ["Term 1", "Term 2"],
  )
  assert.equal(rows[0].expected, 18000)
  assert.equal(rows[0].collected, 5000)
  assert.equal(rows[0].percent, 27.78)
  assert.equal(rows[0].dueDate, "2026-06-01")
  assert.equal(rows[1].expected, 18000)
  assert.equal(rows[1].collected, 2000)
  assert.equal(rows[1].percent, 11.11)
})

test("different term names stay separate", () => {
  const rows = rollupTermsByName([
    { id: "q1", name: "Quarter 1", dueDate: "2026-06-01", sortOrder: 0, expected: 100, collected: 0 },
    { id: "t1", name: "Term 1", dueDate: "2026-06-01", sortOrder: 1, expected: 200, collected: 50 },
  ])
  assert.deepEqual(
    rows.map((row) => [row.name, row.expected, row.collected]),
    [
      ["Quarter 1", 100, 0],
      ["Term 1", 200, 50],
    ],
  )
})
