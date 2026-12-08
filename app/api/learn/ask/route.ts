/**
 * Tenant BFF: POST /api/learn/ask → Learn POST /v1/ask
 * GET/DELETE of chats stay on /api/query-bot.
 */

import { NextRequest, NextResponse } from "next/server"
import { Guard } from "@/lib/backend/rbac/guards.js"
import { corporateRevokedResponse } from "@/lib/api/server-adapter"
import {
  getQueryBotUser,
  requireTenantQueryBotUser,
} from "@/lib/backend/modules/query-bot/http-auth"
import {
  LearnUnavailableError,
  erpJwtFromRequest,
  isLearnConfigured,
  learnFetch,
} from "@/lib/backend/modules/learn/learn-client.js"
import {
  resolveEnrollmentGrade,
  resolveLearnBoard,
  scopeWithExplicitGrade,
} from "@/lib/backend/modules/learn/enrollment-grade.js"
import {
  academicsScope,
  academicsTurns,
  studentIdOutsideScope,
} from "@/lib/backend/modules/learn/ask-context.js"

export const maxDuration = 60

export async function POST(req: NextRequest) {
  const blocked = corporateRevokedResponse(
    await Guard.anyAction(req, ["query-bot:ask", "parent-portal:access"]),
  )
  if (blocked) return blocked
  try {
    if (!isLearnConfigured()) {
      return NextResponse.json(
        {
          error: "Learn is not configured. Set LEARN_API_URL to the Learn API.",
          code: "LEARN_UNAVAILABLE",
        },
        { status: 503 }
      )
    }

    const user = await getQueryBotUser(req)
    const authError = requireTenantQueryBotUser(user)
    if (authError) return authError
    const tenantUser = user as import("@/lib/backend/modules/query-bot/http-auth").QueryBotUser & {
      tenantId: string
    }

    const erpJwt = erpJwtFromRequest(req)
    if (!erpJwt) {
      return NextResponse.json({ error: "Authentication required. Please log in." }, { status: 401 })
    }

    const body = await req.json()
    const question = typeof body.question === "string" ? body.question.trim() : ""
    const existingChatId = typeof body.chatId === "string" ? body.chatId : undefined
    const studentId =
      typeof body.studentId === "string" && body.studentId.trim() ? body.studentId.trim() : undefined

    if (!question) {
      return NextResponse.json({ error: "Please provide a question to ask." }, { status: 400 })
    }

    const { prisma } = await import("@/lib/backend/lib/prisma.js")

    let priorMessages: Array<{
      role: string
      content: string
      queryUsed?: unknown
      createdAt?: Date | string
    }> = []
    let chatId = existingChatId
    if (existingChatId) {
      const chat = await prisma.zaiChat.findFirst({
        where: {
          id: existingChatId,
          tenantId: tenantUser.tenantId,
          userId: tenantUser.userId,
        },
        select: { id: true },
      })
      if (!chat) {
        return NextResponse.json({ error: "Chat not found." }, { status: 404 })
      }
      priorMessages = await prisma.zaiMessage.findMany({
        where: { chatId: chat.id, tenantId: tenantUser.tenantId },
        orderBy: { createdAt: "asc" },
        select: { role: true, content: true, queryUsed: true, createdAt: true },
      })
    }

    if (studentId) {
      const allowed = await allowedStudentIds(tenantUser)
      if (studentIdOutsideScope(allowed, studentId)) {
        return NextResponse.json({ error: "You cannot ask about that student." }, { status: 403 })
      }
    }

    const schoolIdentity = {
      tenantId: tenantUser.tenantId,
      userId: tenantUser.userId,
      userType: tenantUser.userType,
      studentId,
    }
    const restored = academicsScope(priorMessages)
    let learnScope = scopeWithExplicitGrade(restored.learnScope, question).scope
    const learnPending = restored.learnPending
    if (learnScope.grade == null) {
      const enrollmentGrade = await resolveEnrollmentGrade(schoolIdentity)
      if (enrollmentGrade) {
        learnScope = { ...learnScope, grade: enrollmentGrade, gradeSource: "enrollment" }
      }
    }
    if (learnScope.board == null) {
      const board = await resolveLearnBoard(schoolIdentity)
      if (board) {
        learnScope = { ...learnScope, board, boardSource: "course" }
      }
    }

    if (!chatId) {
      const newChat = await prisma.zaiChat.create({
        data: {
          tenantId: tenantUser.tenantId,
          userId: tenantUser.userId,
          title: question.substring(0, 80) + (question.length > 80 ? "..." : ""),
        },
      })
      chatId = newChat.id
    }

    await prisma.zaiMessage.create({
      data: {
        chatId,
        tenantId: tenantUser.tenantId,
        role: "user",
        content: question,
      },
    })

    const conversationHistory = academicsTurns(priorMessages)

    const { status, json } = await learnFetch("/v1/ask", {
      method: "POST",
      erpJwt,
      body: {
        question,
        conversationHistory,
        scope: learnScope,
        pending: learnPending,
      },
    })

    if (status >= 400) {
      const message =
        json?.detail?.error || json?.error || json?.detail || "Learn could not answer that."
      await prisma.zaiMessage.create({
        data: {
          chatId,
          tenantId: tenantUser.tenantId,
          role: "assistant",
          content: typeof message === "string" ? message : "Learn could not answer that.",
          error: typeof message === "string" ? message : JSON.stringify(message),
        },
      })
      return NextResponse.json(
        { chatId, error: typeof message === "string" ? message : "Learn error", summary: message },
        { status }
      )
    }

    const action = json?.action || "answer"
    const askUser = action === "ask_user"
    const summary = String(json?.summary || "")
    const queryUsed = {
      surface: "academics",
      learnScope: json?.scope || learnScope,
      learnCitations: json?.citations || [],
      learnFigures: json?.figures || [],
      learnMeta: json?.meta || {},
      ...(askUser && json?.pending ? { _learnPending: json.pending } : {}),
    }

    await prisma.zaiMessage.create({
      data: {
        chatId,
        tenantId: tenantUser.tenantId,
        role: "assistant",
        content: summary,
        queryUsed,
        resultData: askUser ? json?.data ?? undefined : undefined,
        resultCount: Array.isArray(json?.data) ? json.data.length : undefined,
      },
    })

    return NextResponse.json({
      chatId,
      summary,
      action,
      needsDisambiguation: askUser,
      data: askUser ? json?.data : undefined,
      citations: json?.citations || [],
      figures: json?.figures || [],
      scope: json?.scope,
      meta: json?.meta,
    })
  } catch (error: unknown) {
    if (error instanceof LearnUnavailableError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode }
      )
    }
    console.error("[Learn ask] Unhandled error:", error)
    const message = error instanceof Error ? error.message : "Unknown error"
    return NextResponse.json(
      {
        error: "An unexpected error occurred while talking to Learn.",
        detail: process.env.NODE_ENV === "development" ? message : undefined,
      },
      { status: 500 }
    )
  }
}

async function allowedStudentIds(tenantUser: {
  userId: string
  tenantId: string
  userType: string
  roleIds?: string[]
  permVersion?: number
}): Promise<Set<string> | null> {
  const { ScopeResolver } = await import("@/lib/backend/rbac/scope-resolver.js")
  try {
    const allowed = await ScopeResolver.getAllowedStudents({
      user: {
        userId: tenantUser.userId,
        tenantId: tenantUser.tenantId,
        userType: tenantUser.userType,
        roleIds: tenantUser.roleIds || [],
        permVersion: tenantUser.permVersion || 0,
      },
    })
    if (allowed == null) return null
    return allowed as Set<string>
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.warn("[Learn ask] Student scope failed:", message)
    return new Set()
  }
}
