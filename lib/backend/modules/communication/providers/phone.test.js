import assert from "node:assert/strict"
import test from "node:test"
import { normalizePhoneE164, toSmsAddress } from "./phone.js"

test("indian mobiles become E.164", () => {
  assert.equal(toSmsAddress("9848022110"), "+919848022110")
  assert.equal(toSmsAddress("+91 98480 22110"), "+919848022110")
  assert.equal(toSmsAddress("09848022110"), "+919848022110")
})

test("placeholders and landlines are not SMS destinations", () => {
  assert.equal(toSmsAddress("2051631234"), null)
  assert.equal(toSmsAddress("2100000000"), null)
  assert.equal(toSmsAddress(""), null)
  assert.equal(toSmsAddress("12345"), null)
})

test("a non-indian E.164 number is left intact", () => {
  assert.equal(normalizePhoneE164("+12025550198"), "+12025550198")
  assert.equal(toSmsAddress("+12025550198"), "+12025550198")
})
