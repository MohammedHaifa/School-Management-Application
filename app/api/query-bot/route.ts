/**
 * ZAI Query Bot API Route
 *
 * POST /api/query-bot  Body: { question: string, chatId?: string }
 * GET  /api/query-bot  ?chatId=  list chats or messages
 * DELETE /api/query-bot ?chatId=
 *
 * Auth + chat persistence live here.
 * Pipeline steps run in lib/backend/modules/query-bot/orchestrator.js
 */

import { NextRequest, NextResponse } from 'next/server';
import { Guard } from '@/lib/backend/rbac/guards.js';
import { corporateRevokedResponse } from '@/lib/api/server-adapter';
import {
  getQueryBotUser,
  requireTenantQueryBotUser,
} from '@/lib/backend/modules/query-bot/http-auth';

async function blockRevokedCampus(req: NextRequest) {
  return corporateRevokedResponse(
    await Guard.anyAction(req, ['query-bot:ask', 'parent-portal:access']),
  )
}

export async function POST(req: NextRequest) {
  const blocked = await blockRevokedCampus(req)
  if (blocked) return blocked
  try {
    const user = await getQueryBotUser(req);
    const authError = requireTenantQueryBotUser(user);
    if (authError) return authError;

    // user is non-null with tenant after requireTenantQueryBotUser
    const tenantUser = user as import('@/lib/backend/modules/query-bot/http-auth').QueryBotUser & {
      tenantId: string
    };

    const body = await req.json();
    const { question, chatId: existingChatId, mode, surface, studentId } = body;
    const { ZAI_ACADEMICS_ENABLED, isZaiDebugging } = await import(
      '@/lib/backend/modules/query-bot/feature-flags.js'
    );
    const zaiSurface =
      ZAI_ACADEMICS_ENABLED && (surface === 'academics' || mode === 'academics')
        ? 'academics'
        : 'learn';

    if (!question || typeof question !== 'string' || question.trim().length === 0) {
      return NextResponse.json(
        { error: 'Please provide a question to ask.' },
        { status: 400 }
      );
    }

    const { prisma } = await import('@/lib/backend/lib/prisma.js');
    const { buildZaiContext } = await import(
      '@/lib/backend/modules/query-bot/context.js'
    );
    const { getPipelineVersion } = await import(
      '@/lib/backend/modules/query-bot/feature-flags.js'
    );
    const { runZaiPipeline } = await import(
      '@/lib/backend/modules/query-bot/orchestrator.js'
    );

    const pipelineVersion = getPipelineVersion();
    const context = await buildZaiContext({
      userId: tenantUser.userId,
      tenantId: tenantUser.tenantId,
      userType: tenantUser.userType,
      email: tenantUser.email,
      roleIds: tenantUser.roleIds || [],
      permVersion: tenantUser.permVersion || 0,
      pipelineVersion,
      forcedStudentId:
        typeof studentId === 'string' && studentId.trim() ? studentId.trim() : undefined,
    });

    // Create or reuse chat
    let chatId = existingChatId as string | undefined;
    if (!chatId) {
      const newChat = await prisma.zaiChat.create({
        data: {
          tenantId: tenantUser.tenantId,
          userId: tenantUser.userId,
          title:
            question.trim().substring(0, 80) + (question.length > 80 ? '...' : ''),
        },
      });
      chatId = newChat.id;
    }

    // Load pending disambiguation from last assistant message (Phase 2)
    let pendingDisambiguation: Record<string, unknown> | null = null;
    if (existingChatId) {
      const lastAssistant = await prisma.zaiMessage.findFirst({
        where: {
          chatId,
          tenantId: tenantUser.tenantId,
          role: 'assistant',
        },
        orderBy: { createdAt: 'desc' },
        select: { queryUsed: true },
      });
      const { readPendingState } = await import(
        '@/lib/backend/modules/query-bot/disambiguation.js'
      );
      pendingDisambiguation = readPendingState(lastAssistant?.queryUsed) || null;
    }

    // Persist user message
    await prisma.zaiMessage.create({
      data: {
        chatId,
        tenantId: tenantUser.tenantId,
        role: 'user',
        content: question.trim(),
      },
    });

    // Conversation history for multi-turn free-form
    const previousMessages = existingChatId
      ? await prisma.zaiMessage.findMany({
          where: { chatId, tenantId: tenantUser.tenantId },
          orderBy: { createdAt: 'asc' },
          take: 12,
          select: { role: true, content: true },
        })
      : [];

    const conversationHistory = previousMessages.map(
      (m: { role: string; content: string }) => ({
        role: m.role,
        content: m.content,
      })
    );

    const result = await runZaiPipeline({
      question: question.trim(),
      conversationHistory,
      context,
      pendingDisambiguation,
      surface: zaiSurface,
    });

    // Persist assistant message (queryArgs may hold pending disambiguation marker)
    await prisma.zaiMessage.create({
      data: {
        chatId,
        tenantId: tenantUser.tenantId,
        role: 'assistant',
        content: result.summary,
        queryUsed: result.queryArgs ?? result.pendingDisambiguation ?? undefined,
        resultData: result.data ?? undefined,
        resultCount: result.rowCount ?? undefined,
        error: result.error ?? undefined,
      },
    });

    // Title already set on create; no-op update kept for first-question edge cases
    if (!existingChatId) {
      await prisma.zaiChat.update({
        where: { id: chatId },
        data: {
          title:
            question.trim().substring(0, 80) + (question.length > 80 ? '...' : ''),
        },
      });
    }

    const debug = isZaiDebugging();
    const askUser = result.action === 'ask_user';
    return NextResponse.json({
      chatId,
      summary: result.summary,
      data: debug || askUser ? result.data : undefined,
      columns: debug ? result.columns || [] : undefined,
      rowCount: debug ? result.rowCount : undefined,
      queryTimeMs: debug ? result.queryTimeMs : undefined,
      queryUsed: debug ? result.queryUsed : undefined,
      warnings: debug ? result.warnings || [] : undefined,
      error: result.error || undefined,
      action: result.action,
      needsDisambiguation: askUser,
      pipeline: debug
        ? {
            version: result.meta?.pipelineVersion,
            path: result.meta?.path,
            timings: result.meta?.timings,
          }
        : undefined,
    });
  } catch (error: unknown) {
    console.error('[ZAI] Unhandled error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      {
        error: 'An unexpected error occurred while processing your query.',
        detail: process.env.NODE_ENV === 'development' ? message : undefined,
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/query-bot?chatId=xxx
 * Retrieves chat history or chat list.
 */
export async function GET(req: NextRequest) {
  const blocked = await blockRevokedCampus(req)
  if (blocked) return blocked
  try {
    const user = await getQueryBotUser(req);
    const authError = requireTenantQueryBotUser(user);
    if (authError) return authError;

    const tenantUser = user as import('@/lib/backend/modules/query-bot/http-auth').QueryBotUser & {
      tenantId: string
    };
    const { prisma } = await import('@/lib/backend/lib/prisma.js');
    const chatId = req.nextUrl.searchParams.get('chatId');

    if (chatId) {
      const { isZaiDebugging, isZaiDisambiguationRows } = await import(
        '@/lib/backend/modules/query-bot/feature-flags.js'
      );
      const messages = await prisma.zaiMessage.findMany({
        where: { chatId, tenantId: tenantUser.tenantId },
        orderBy: { createdAt: 'asc' },
      });
      const debug = isZaiDebugging();
      return NextResponse.json({
        messages: debug
          ? messages
          : messages.map((message: { resultData?: unknown; resultCount?: unknown; queryUsed?: unknown }) => {
              const keepRows = isZaiDisambiguationRows(message.resultData);
              const used = (message.queryUsed || {}) as {
                learnCitations?: unknown
                learnFigures?: unknown
              }
              return {
                ...message,
                resultData: keepRows ? message.resultData : undefined,
                resultCount: keepRows ? message.resultCount : undefined,
                queryUsed: undefined,
                citations: Array.isArray(used.learnCitations) ? used.learnCitations : undefined,
                figures: Array.isArray(used.learnFigures) ? used.learnFigures : undefined,
              };
            }),
      });
    }

    const chats = await prisma.zaiChat.findMany({
      where: { tenantId: tenantUser.tenantId, userId: tenantUser.userId },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        title: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { messages: true } },
      },
    });

    return NextResponse.json({ chats });
  } catch (error: unknown) {
    console.error('[ZAI] GET error:', error);
    return NextResponse.json(
      { error: 'Failed to retrieve chat history.' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/query-bot?chatId=xxx
 */
export async function DELETE(req: NextRequest) {
  const blocked = await blockRevokedCampus(req)
  if (blocked) return blocked
  try {
    const user = await getQueryBotUser(req);
    const authError = requireTenantQueryBotUser(user);
    if (authError) return authError;

    const tenantUser = user as import('@/lib/backend/modules/query-bot/http-auth').QueryBotUser & {
      tenantId: string
    };
    const chatId = req.nextUrl.searchParams.get('chatId');
    if (!chatId) {
      return NextResponse.json({ error: 'chatId is required.' }, { status: 400 });
    }

    const { prisma } = await import('@/lib/backend/lib/prisma.js');

    const chat = await prisma.zaiChat.findFirst({
      where: {
        id: chatId,
        tenantId: tenantUser.tenantId,
        userId: tenantUser.userId,
      },
    });

    if (!chat) {
      return NextResponse.json({ error: 'Chat not found.' }, { status: 404 });
    }

    await prisma.zaiChat.delete({
      where: { id: chatId },
    });

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error('[ZAI] DELETE error:', error);
    return NextResponse.json(
      { error: 'Failed to delete chat.' },
      { status: 500 }
    );
  }
}
