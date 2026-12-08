import assert from "node:assert/strict"
import { boardSlugFromSyllabusName } from "../../lib/backend/modules/learn/board-from-syllabus.js"

assert.equal(boardSlugFromSyllabusName("CBSE"), "cbse")
assert.equal(boardSlugFromSyllabusName("  ICSE  "), "icse")
assert.equal(boardSlugFromSyllabusName("AP SSC"), "ap-ssc")
assert.equal(boardSlugFromSyllabusName(""), null)
assert.equal(boardSlugFromSyllabusName(null), null)
console.log("learn-board.test.mjs ok")
