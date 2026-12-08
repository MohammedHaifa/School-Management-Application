import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'
import { pathToFileURL } from 'node:url'

// Exercise the actual presentation calculations without a database or test runner dependency.
const source = fs.readFileSync('lib/dashboard/insight-data.ts', 'utf8').replace('@/lib/backend/modules/library/library-dates.js', pathToFileURL(`${process.cwd()}/lib/backend/modules/library/library-dates.js`).href)
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText
const { isOverdueLoan, percentageChange, hasCompleteMarks } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`)

test('library due dates use the library civil day, including the UTC boundary', () => {
  const now = new Date('2026-09-18T19:00:00Z') // September 19 in India
  assert.equal(isOverdueLoan({ status: 'issued', dueAt: '2026-09-18' }, now), true)
  assert.equal(isOverdueLoan({ status: 'issued', dueAt: '2026-09-19' }, now), false)
  assert.equal(isOverdueLoan({ status: 'returned', dueAt: '2026-09-17' }, now), false)
  assert.equal(isOverdueLoan({ status: 'issued', dueAt: null }, now), false)
})
test('incomplete assessments cannot inflate pass percentage', () => {
  assert.equal(hasCompleteMarks({ subjectMarks: [] }), false)
  assert.equal(hasCompleteMarks({ subjectMarks: [{ isAbsent: false, marksObtained: 80 }, { isAbsent: false, marksObtained: null }] }), false)
  assert.equal(hasCompleteMarks({ subjectMarks: [{ isAbsent: true, marksObtained: null }, { isAbsent: false, marksObtained: 0 }] }), true)
})
test('growth is signed and undefined when the comparison baseline is zero', () => {
  assert.equal(percentageChange(125, 100), 25)
  assert.equal(percentageChange(80, 100), -20)
  assert.equal(percentageChange(100, 100), 0)
  assert.equal(percentageChange(100, 0), null)
})

const { comparison, monthComparisonWindow } = await import('../../lib/backend/modules/principal-dashboard/comparison-utils.js')
test('month comparisons use matching elapsed periods and clamp shorter months', () => {
  const leap = monthComparisonWindow(new Date(2024, 2, 31, 12, 30))
  assert.equal(leap.previousStart.getMonth(), 1)
  assert.equal(leap.previousEnd.getTime(), leap.currentStart.getTime())
  const ordinary = monthComparisonWindow(new Date(2026, 8, 19, 14, 15))
  assert.equal(ordinary.previousEnd.getMonth(), 7)
  assert.equal(ordinary.previousEnd.getDate(), 19)
  assert.equal(ordinary.previousEnd.getHours(), 14)
  const january = monthComparisonWindow(new Date(2026, 0, 12, 10))
  assert.equal(january.previousStart.getFullYear(), 2025)
  assert.equal(january.previousStart.getMonth(), 11)
})
test('comparison units preserve count changes and attendance percentage points', () => {
  assert.equal(comparison(96.8, 95.7, { unit: 'pp' }).value, 1.1)
  assert.equal(comparison(8, 6, { unit: '', positiveIsGood: false }).value, 2)
  assert.equal(comparison(8, 6, { unit: '', positiveIsGood: false }).positiveIsGood, false)
  assert.equal(comparison(10, 0).value, null)
  assert.equal(comparison(10, null, { unit: '' }).value, null)
  assert.equal(comparison(0, 10).value, -100)
})
