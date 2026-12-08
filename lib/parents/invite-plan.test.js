import assert from "node:assert/strict"
import test from "node:test"
import {
  PARENT_INVITE_TTL_MS,
  chunkIds,
  classifyParentInvite,
  parentInviteAction,
  parentStatusLabel,
  parentInviteLinksCsv,
  parentInviteScope,
  planParentInvites,
} from "./invite-plan.js"

const now = new Date("2026-10-03T12:00:00.000Z")
const liveUntil = "2026-10-06T12:00:00.000Z"
const expired = "2026-10-03T11:00:00.000Z"

function parent(overrides = {}) {
  return {
    id: "p1",
    fullName: "Ravi Reddy",
    phone: "+91 98480 22110",
    email: "ravi.reddy@email.com",
    isRegistered: false,
    registrationToken: null,
    registrationTokenExp: null,
    ...overrides,
  }
}

test("invite link stays valid for 72 hours", () => {
  assert.equal(PARENT_INVITE_TTL_MS, 72 * 60 * 60 * 1000)
})

test("registered parents are skipped even with a phone and a live link", () => {
  const row = parent({
    isRegistered: true,
    registrationToken: "tok",
    registrationTokenExp: liveUntil,
  })
  assert.equal(classifyParentInvite(row, now), "registered")
  assert.equal(parentInviteAction(row, now, "retry"), "skip_registered")
})

test("a live link is left alone on invite and resent on retry", () => {
  const row = parent({ registrationToken: "tok", registrationTokenExp: liveUntil })
  assert.equal(classifyParentInvite(row, now), "live_link")
  assert.equal(parentInviteAction(row, now, "invite"), "skip_live")
  assert.equal(parentInviteAction(row, now, "retry"), "resend")
})

test("a live link without a phone is not replaced", () => {
  const row = parent({
    phone: "  ",
    registrationToken: "tok",
    registrationTokenExp: liveUntil,
  })
  assert.equal(classifyParentInvite(row, now), "live_link")
  assert.equal(parentInviteAction(row, now, "invite"), "skip_live")
  assert.equal(parentInviteAction(row, now, "retry"), "link_existing")
})

test("an expired or missing link with a phone is ready for SMS", () => {
  assert.equal(classifyParentInvite(parent({ registrationTokenExp: expired }), now), "sms")
  assert.equal(
    parentInviteAction(parent({ registrationToken: "tok", registrationTokenExp: expired }), now),
    "issue_sms",
  )
  assert.equal(parentInviteAction(parent(), now, "retry"), "issue_sms")
})

test("a token that expires at this exact moment is not live", () => {
  const row = parent({ registrationToken: "tok", registrationTokenExp: now.toISOString() })
  assert.equal(classifyParentInvite(row, now), "sms")
})

test("no phone means a link only, including a blank phone", () => {
  assert.equal(classifyParentInvite(parent({ phone: "" }), now), "no_phone")
  assert.equal(parentInviteAction(parent({ phone: null }), now), "issue_link")
  assert.equal(classifyParentInvite(parent({ phone: "   " }), now), "no_phone")
})

test("a number that cannot receive SMS is not treated as a text", () => {
  const row = parent({ phone: "2051631234" })
  assert.equal(classifyParentInvite(row, now), "invalid_phone")
  assert.equal(parentInviteAction(row, now), "invalid_phone")
  assert.equal(classifyParentInvite(parent({ phone: "9848022110" }), now), "sms")
})

test("retry returns the same link when that phone cannot receive SMS", () => {
  const row = parent({
    phone: "2051631234",
    registrationToken: "tok",
    registrationTokenExp: liveUntil,
  })
  assert.equal(parentInviteAction(row, now, "invite"), "skip_live")
  assert.equal(parentInviteAction(row, now, "retry"), "link_existing")
  assert.equal(
    parentInviteAction(parent({ phone: "", registrationToken: "tok", registrationTokenExp: liveUntil }), now, "retry"),
    "link_existing",
  )
})

test("the parents badge says Not invited until a live link exists", () => {
  assert.equal(parentStatusLabel(parent(), now), "Not invited")
  assert.equal(
    parentStatusLabel({ isRegistered: false, registrationTokenExp: null }, now),
    "Not invited",
  )
  assert.equal(
    parentStatusLabel({ isRegistered: false, registrationTokenExp: expired }, now),
    "Not invited",
  )
  assert.equal(
    parentStatusLabel({ isRegistered: false, registrationTokenExp: liveUntil }, now),
    "Pending Invite",
  )
  assert.equal(parentStatusLabel(parent({ isRegistered: true }), now), "Registered")
})

test("a future expiry is a live link when the secret token is omitted", () => {
  const listed = {
    id: "listed",
    fullName: "Ravi Reddy",
    phone: "+91 98480 22110",
    isRegistered: false,
    registrationTokenExp: liveUntil,
  }
  assert.equal(classifyParentInvite(listed, now), "live_link")
  assert.equal(parentInviteAction(listed, now, "invite"), "skip_live")
  const listedWithoutPhone = {
    id: "listed-no-phone",
    phone: "",
    isRegistered: false,
    registrationTokenExp: liveUntil,
  }
  assert.equal(classifyParentInvite(listedWithoutPhone, now), "live_link")
  // Server rows include an explicit empty token. That is not a live link.
  assert.equal(classifyParentInvite(parent({ registrationTokenExp: liveUntil }), now), "sms")
  assert.equal(classifyParentInvite(parent({ registrationToken: "tok" }), now), "sms")
  assert.equal(
    classifyParentInvite(parent({ registrationToken: "  ", registrationTokenExp: liveUntil }), now),
    "sms",
  )
})

test("the plan counts each parent once", () => {
  const shared = parent({ id: "shared" })
  const plan = planParentInvites([
    shared,
    shared,
    parent({ id: "registered", isRegistered: true }),
    parent({ id: "nophone", phone: "" }),
    parent({ id: "bad", phone: "2051631234" }),
    parent({ id: "live", registrationToken: "tok", registrationTokenExp: liveUntil }),
    parent({ id: "sms" }),
  ], now)
  assert.deepEqual(plan.sms.map((row) => row.id), ["shared", "sms"])
  assert.deepEqual(plan.noPhone.map((row) => row.id), ["nophone"])
  assert.deepEqual(plan.invalidPhone.map((row) => row.id), ["bad"])
  assert.deepEqual(plan.registered.map((row) => row.id), ["registered"])
  assert.deepEqual(plan.liveLink.map((row) => row.id), ["live"])
})

test("ids are split into chunks of 40", () => {
  const ids = Array.from({ length: 41 }, (_, index) => `id-${index}`)
  const chunks = chunkIds(ids)
  assert.equal(chunks.length, 2)
  assert.equal(chunks[0].length, 40)
  assert.deepEqual(chunks[1], ["id-40"])
  assert.deepEqual(chunkIds([]), [])
})

test("scope label follows the narrowest filter", () => {
  assert.equal(
    parentInviteScope({ sectionId: "s", gradeName: "Grade 5", sectionName: "A" }).label,
    "Grade 5 · A",
  )
  assert.equal(parentInviteScope({ sectionId: "s" }).wholeSchool, false)
  assert.equal(parentInviteScope({ gradeId: "g", gradeName: "Grade 5" }).label, "Grade 5")
  assert.equal(parentInviteScope({ courseId: "c", courseName: "SCERT" }).label, "SCERT")
  assert.equal(parentInviteScope({ courseId: "c" }).label, "This course")
  const school = parentInviteScope({})
  assert.equal(school.label, "The whole school")
  assert.equal(school.wholeSchool, true)
  assert.match(school.description, /included once/)
})

test("link download quotes commas and quotes", () => {
  const csv = parentInviteLinksCsv([
    {
      parentName: 'Iyer, Anita "Anu"',
      phone: "",
      email: "anita@email.com",
      inviteLink: "https://rsl.eduxsol.com/parent-register?token=abc",
    },
  ])
  assert.equal(
    csv,
    'parent,phone,email,link,status\n"Iyer, Anita ""Anu""",,anita@email.com,https://rsl.eduxsol.com/parent-register?token=abc,',
  )
})

test("link download keeps parents who have a phone number", () => {
  const csv = parentInviteLinksCsv([
    {
      parentName: "Ravi Reddy",
      phone: "9848022110",
      email: "ravi@email.com",
      inviteLink: "https://rsl.eduxsol.com/parent-register?token=sms",
      status: "SMS sent",
    },
    {
      parentName: "No Phone",
      phone: "",
      email: "",
      inviteLink: "https://rsl.eduxsol.com/parent-register?token=link",
      status: "Link only",
    },
  ])
  assert.match(csv, /Ravi Reddy,9848022110,ravi@email.com,https:\/\/rsl\.eduxsol\.com\/parent-register\?token=sms,SMS sent/)
  assert.match(csv, /No Phone,,,https:\/\/rsl\.eduxsol\.com\/parent-register\?token=link,Link only/)
})
