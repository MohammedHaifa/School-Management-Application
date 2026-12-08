import assert from "node:assert/strict"
import test from "node:test"
import { academicsScope, academicsTurns, studentIdOutsideScope } from "./ask-context.js"
import {
  explicitGradeFromQuestion,
  questionHasExplicitGrade,
  scopeWithExplicitGrade,
} from "./enrollment-grade.js"
import { isUuid } from "./learn-ids.js"
import { emptyLearnBody } from "./learn-proxy.js"
import {
  browserUploadOrigin,
  parsePdfByteSize,
  resumableSessionOptions,
} from "./learn-upload.js"
import { isPublishedTextbook, liveTextbookChapters } from "./published-textbooks.js"

const MAX_BYTES = 150 * 1024 * 1024

test("explicit class replaces a stored enrollment grade", () => {
  assert.equal(explicitGradeFromQuestion("explain class 9 triangles"), 9)
  assert.equal(explicitGradeFromQuestion("the 11th class"), 11)
  assert.equal(explicitGradeFromQuestion("std: 8 plants"), 8)
  assert.equal(explicitGradeFromQuestion("grade 6"), null)
  assert.equal(explicitGradeFromQuestion("class 13"), null)
  assert.equal(questionHasExplicitGrade("what is photosynthesis"), false)

  const stored = { grade: 7, gradeSource: "enrollment", board: "cbse" }
  const next = scopeWithExplicitGrade(stored, "now explain class 9")
  assert.equal(next.grade, 9)
  assert.deepEqual(next.scope, { board: "cbse", grade: 9, gradeSource: "question" })
  assert.equal(stored.gradeSource, "enrollment")

  const kept = scopeWithExplicitGrade(stored, "what about the next chapter")
  assert.equal(kept.grade, null)
  assert.equal(kept.scope.grade, 7)
  assert.equal(kept.scope.gradeSource, "enrollment")
})

test("history keeps the latest academics turns and drops other surfaces", () => {
  const messages = []
  for (let n = 1; n <= 8; n++) {
    messages.push({
      role: "user",
      content: `q${n}`,
      createdAt: `2026-10-08T10:${String(n).padStart(2, "0")}:00.000Z`,
    })
    messages.push({
      role: "assistant",
      content: `a${n}`,
      createdAt: `2026-10-08T10:${String(n).padStart(2, "0")}:30.000Z`,
      queryUsed: { surface: "academics", learnScope: { grade: n } },
    })
  }
  messages.splice(2, 0, {
    role: "user",
    content: "who is absent",
    createdAt: "2026-10-08T10:01:10.000Z",
  })
  messages.splice(3, 0, {
    role: "assistant",
    content: "two students",
    createdAt: "2026-10-08T10:01:20.000Z",
    queryUsed: { surface: "learn", learnScope: { grade: 99 } },
  })
  messages.push({
    role: "user",
    content: "class 9 follow up that was just saved",
    createdAt: "2026-10-08T10:09:00.000Z",
  })

  const history = academicsTurns(messages)
  assert.equal(history.length, 12)
  assert.equal(history[0].content, "q3")
  assert.equal(history.at(-1).content, "a8")
  assert.equal(history.some((turn) => turn.content === "who is absent"), false)
  assert.equal(history.some((turn) => turn.content.includes("just saved")), false)

  const scope = academicsScope(messages)
  assert.deepEqual(scope.learnScope, { grade: 8 })
  assert.equal(scope.learnPending, null)
})

test("pending state is restored only from an academics answer", () => {
  const scope = academicsScope([
    {
      role: "assistant",
      content: "which board?",
      createdAt: "2026-10-08T10:00:00.000Z",
      queryUsed: { surface: "academics", learnScope: { board: "cbse" }, _learnPending: { slot: "subject" } },
    },
    {
      role: "assistant",
      content: "fees are due",
      createdAt: "2026-10-08T11:00:00.000Z",
      queryUsed: { surface: "learn", _learnPending: { slot: "fees" }, learnScope: { grade: 4 } },
    },
  ])
  assert.deepEqual(scope.learnScope, { board: "cbse" })
  assert.deepEqual(scope.learnPending, { slot: "subject" })
  assert.deepEqual(academicsScope([]), { learnScope: {}, learnPending: null })
})

test("a restricted student id is rejected and an open scope is not", () => {
  assert.equal(studentIdOutsideScope(null, "student-1"), false)
  assert.equal(studentIdOutsideScope(new Set(["student-1"]), "student-1"), false)
  assert.equal(studentIdOutsideScope(new Set(["student-1"]), "student-2"), true)
  assert.equal(studentIdOutsideScope(new Set(), "student-2"), true)
  assert.equal(studentIdOutsideScope(new Set(), undefined), false)
})

test("book and job ids must be uuids before they are placed in a Learn path", () => {
  assert.equal(isUuid("550e8400-e29b-41d4-a716-446655440000"), true)
  assert.equal(isUuid("550E8400-E29B-41D4-A716-446655440000"), true)
  assert.equal(isUuid("../v1/admin"), false)
  assert.equal(isUuid("550e8400-e29b-41d4-a716-446655440000/../secret"), false)
  assert.equal(isUuid(""), false)
  assert.equal(isUuid(null), false)
})

test("published sync keeps live chapters and skips drafts", () => {
  const book = {
    status: "published",
    revision: 2,
    draftRevision: 3,
    chapters: [
      { number: 1, title: "Live", revision: 2 },
      { number: 2, title: "Draft", revision: 3 },
      { number: 0, title: "Front matter", revision: 2 },
      { number: 3, title: "   ", revision: 2 },
    ],
  }
  assert.equal(isPublishedTextbook(book), true)
  assert.deepEqual(liveTextbookChapters(book), [{ number: 1, title: "Live", revision: 2 }])
  assert.deepEqual(liveTextbookChapters({ ...book, status: "draft" }), [])
  assert.equal(isPublishedTextbook({ status: "published", revision: 0 }), false)
})

test("pdf size is bounded and a resumable session pins origin and length", () => {
  assert.equal(parsePdfByteSize(0), null)
  assert.equal(parsePdfByteSize(-1), null)
  assert.equal(parsePdfByteSize(1.5), null)
  assert.equal(parsePdfByteSize("nope"), null)
  assert.equal(parsePdfByteSize("0"), null)
  assert.equal(parsePdfByteSize(1), 1)
  assert.equal(parsePdfByteSize("  12 "), 12)
  assert.equal(parsePdfByteSize(MAX_BYTES), MAX_BYTES)
  assert.equal(parsePdfByteSize(MAX_BYTES + 1), null)

  const session = resumableSessionOptions(9 * 1024 * 1024, "https://company.edzul.com")
  assert.equal(session.origin, "https://company.edzul.com")
  assert.equal(session.metadata.contentLength, 9 * 1024 * 1024)
  assert.equal(session.metadata.contentType, "application/pdf")
  assert.equal(browserUploadOrigin("https://evil.example/path"), undefined)
  assert.equal(browserUploadOrigin("javascript:alert(1)"), undefined)
  assert.equal("origin" in resumableSessionOptions(9 * 1024 * 1024, ""), false)
})

test("empty Learn statuses are not given a JSON body", async () => {
  assert.equal(emptyLearnBody(204), true)
  assert.equal(emptyLearnBody(205), true)
  assert.equal(emptyLearnBody(200), false)
  assert.equal(emptyLearnBody(201), false)
  const empty = new Response(null, { status: 204 })
  assert.equal(empty.status, 204)
  assert.equal(await empty.text(), "")
  assert.throws(() => Response.json({}, { status: 204 }))
})
