import { NextRequest, NextResponse } from "next/server"
import { Guard } from "@/lib/backend/rbac/guards.js"
import { corporateRevokedResponse } from "@/lib/api/server-adapter"
import PlatformSyllabusService from "@/lib/backend/modules/platform-syllabus/platform-syllabus.service.js"
import { assertCompanyRequest } from "@/lib/backend/modules/platform-syllabus/assert-company"
import {
  LearnUnavailableError,
  erpJwtFromRequest,
  isLearnConfigured,
  learnFetch,
} from "@/lib/backend/modules/learn/learn-client.js"
import {
  boardSlugFromSyllabusName,
  gradeNumberFromName,
} from "@/lib/backend/modules/learn/board-from-syllabus.js"
import { isUuid } from "@/lib/backend/modules/learn/learn-ids.js"
import {
  isPublishedTextbook,
  liveTextbookChapters,
} from "@/lib/backend/modules/learn/published-textbooks.js"

export const maxDuration = 60

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ gradeId: string }> }
) {
  const blocked = corporateRevokedResponse(await Guard.action(req, "tenants:write"))
  if (blocked) return blocked
  const denied = assertCompanyRequest(req)
  if (denied) return denied
  const { gradeId } = await params

  if (!isLearnConfigured()) {
    return NextResponse.json(
      { status: "fail", message: "LEARN_API_URL is not set.", code: "LEARN_UNAVAILABLE" },
      { status: 503 }
    )
  }
  const erpJwt = erpJwtFromRequest(req)
  if (!erpJwt) {
    return NextResponse.json({ status: "fail", message: "Authentication required." }, { status: 401 })
  }

  try {
    const grade = await PlatformSyllabusService.getGrade(gradeId)
    if (!grade) {
      return NextResponse.json({ status: "fail", message: "Grade not found." }, { status: 404 })
    }
    const board = boardSlugFromSyllabusName(grade.syllabus?.name)
    const learnGrade = gradeNumberFromName(grade.name)
    if (!board || learnGrade == null) {
      return NextResponse.json(
        {
          status: "fail",
          message: "Grade name needs a class number 7–12, and the syllabus name must match a textbook board (e.g. CBSE).",
        },
        { status: 400 }
      )
    }

    const listed = await learnFetch("/v1/catalog/books", {
      method: "GET",
      erpJwt,
      search: `?board=${encodeURIComponent(board)}&grade=${learnGrade}&status=published`,
    })
    if (listed.status >= 400) {
      const message = listed.json?.detail?.error || listed.json?.error || "Could not list textbooks."
      return NextResponse.json({ status: "fail", message }, { status: listed.status })
    }
    const items = Array.isArray(listed.json?.items) ? listed.json.items : []
    const books = []
    for (const item of items) {
      if (!isUuid(item?.id) || item.status !== "published") continue
      const detail = await learnFetch(`/v1/catalog/books/${item.id}`, { method: "GET", erpJwt })
      if (detail.status >= 400 || !isPublishedTextbook(detail.json)) continue
      books.push({ ...detail.json, chapters: liveTextbookChapters(detail.json) })
    }

    const result = await PlatformSyllabusService.syncGradeFromTextbooks(gradeId, books)
    const message =
      result.books === 0
        ? `No textbooks for ${grade.syllabus?.name || board} class ${learnGrade}.`
        : `Synced ${result.subjectsCreated} subject(s) and ${result.unitsCreated} chapter(s) from ${result.books} textbook(s).`

    return NextResponse.json({
      status: "success",
      data: { ...result, board, grade: learnGrade },
      message,
    })
  } catch (error) {
    if (error instanceof LearnUnavailableError) {
      return NextResponse.json(
        { status: "fail", message: error.message, code: error.code },
        { status: error.statusCode }
      )
    }
    const message = error instanceof Error ? error.message : "Sync failed"
    return NextResponse.json({ status: "fail", message }, { status: 400 })
  }
}
