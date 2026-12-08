import assert from "node:assert/strict"
import test from "node:test"
import { isValidDomain, requireValidDomain } from "./format-validation.js"

test("tenant domain accepts a local host and port", () => {
  assert.equal(isValidDomain("localhost:3000"), true)
  assert.equal(isValidDomain("http://localhost:3000"), true)
  assert.equal(isValidDomain("https://LOCALHOST:3000"), true)
  assert.equal(isValidDomain("127.0.0.1:3000"), true)
  assert.equal(requireValidDomain("localhost:3000"), undefined)
})

test("tenant domain still requires a real host", () => {
  assert.equal(isValidDomain("rsl.eduxsol.com"), true)
  assert.equal(isValidDomain("https://rsl.eduxsol.com"), true)
  assert.equal(isValidDomain("rsl"), false)
  assert.equal(isValidDomain("localhost:99999"), false)
  assert.equal(isValidDomain("localhost:"), false)
  assert.equal(isValidDomain(""), false)
  assert.throws(() => requireValidDomain("rsl"), /localhost:3000/)
})
