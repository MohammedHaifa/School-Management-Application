/**
 * ZAI Orchestrator
 *
 * Greeting → entity resolve / disambiguation → MCP tool host.
 * The model never invents Prisma. Lookups are allow-listed tools only.
 */

import { getPipelineVersion, ZAI_ACADEMICS_ENABLED } from './feature-flags.js';
import { runMcpHostLoop } from './host/llm-loop.js';
import {
  PIPELINE_ACTIONS,
  ENTITY_STATUS,
  createPipelineResult,
} from './types.js';
import {
  createPipelineLog,
  timePhase,
  markPath,
  logPipelineComplete,
  logPipelineError,
} from './pipeline-log.js';
import { resolveEntitiesFromQuestion } from './entity-resolver.js';
import {
  formatDisambiguationMessage,
  buildPendingState,
  applySelection,
  resolvedKeyForType,
} from './disambiguation.js';
import { parseSelectionReply } from './slot-extract.js';
import { logSuccessfulPair } from './success-log.js';
import { validateResponseAgainstQuestion } from './response-validate.js';

/**
 * Friendly greetings — avoid forcing small talk through tools.
 * @param {string} question
 * @returns {string|null}
 */
export function getConversationalReply(question) {
  const normalized = question.trim().toLowerCase().replace(/[!.?]+$/g, '');

  if (/^(hi|hello|hey|hii|hiii|good morning|good afternoon|good evening)$/.test(normalized)) {
    return "Hello! I'm ready to help with your school data. You can ask about students, attendance, exams, fees, staff, schedules, or results.";
  }

  if (/^(how are you|how are you doing)$/.test(normalized)) {
    return "I'm doing well and ready to help. What would you like to know about your school data?";
  }

  return null;
}

/**
 * @param {import('./pipeline-log.js').PipelineLogState} log
 */
function mapTimings(log) {
  return {
    routeMs: log.timings.routeMs || 0,
    entityMs: log.timings.entityMs || 0,
    executeMs: (log.timings.generateMs || 0) + (log.timings.executeMs || 0),
    judgeMs: log.timings.judgeMs || 0,
    summaryMs: log.timings.summaryMs || 0,
    totalMs: Date.now() - log.startedAt,
  };
}

/**
 * @param {import('./types.js').EntityMatch[]} matches
 */
function disambiguationTable(matches) {
  return matches.map((m, i) => ({
    option: i + 1,
    name: m.label,
    id: m.id,
    admissionNumber: m.meta?.admissionNumber || m.meta?.employeeCode || null,
    rollNumber: m.meta?.rollNumber || null,
    grade: m.meta?.gradeName || null,
    section: m.meta?.sectionName || null,
  }));
}

/**
 * @param {string} type
 */
function disambiguationColumns(type) {
  if (type === 'student') {
    return ['Option', 'Name', 'Admission', 'Roll', 'Grade', 'Section'];
  }
  return ['Option', 'Name'];
}

/**
 * Entity resolution step.
 * @returns {Promise<{
 *   kind: 'continue'|'ask_user'|'none_message',
 *   question: string,
 *   resolvedEntities: Record<string, import('./types.js').EntityMatch>,
 *   result?: import('./types.js').PipelineResult
 * }>}
 */
async function runEntityPhase({ question, context, log, pipelineVersion, pendingDisambiguation }) {
  if (pendingDisambiguation) {
    markPath(log, 'entity:pending_select');
    const selection = applySelection(pendingDisambiguation, question);
    if (!selection.ok) {
      return {
        kind: 'ask_user',
        question: pendingDisambiguation.originalQuestion,
        resolvedEntities: pendingDisambiguation.resolved || {},
        result: createPipelineResult({
          action: PIPELINE_ACTIONS.ASK_USER,
          summary: selection.message,
          data: null,
          rowCount: 0,
          pendingDisambiguation: buildPendingState({
            type: pendingDisambiguation.entityType,
            originalQuestion: pendingDisambiguation.originalQuestion,
            candidates: pendingDisambiguation.candidates.map((c) => ({
              type: c.type || pendingDisambiguation.entityType,
              id: c.id,
              label: c.label,
              score: c.score,
              meta: c.meta,
            })),
            resolved: pendingDisambiguation.resolved || {},
            slots: pendingDisambiguation.slots || {},
          }),
          queryArgs: buildPendingState({
            type: pendingDisambiguation.entityType,
            originalQuestion: pendingDisambiguation.originalQuestion,
            candidates: pendingDisambiguation.candidates.map((c) => ({
              type: c.type || pendingDisambiguation.entityType,
              id: c.id,
              label: c.label,
              score: c.score,
              meta: c.meta,
            })),
            resolved: pendingDisambiguation.resolved || {},
            slots: pendingDisambiguation.slots || {},
          }),
          meta: {
            pipelineVersion,
            path: 'entity:select_invalid',
            timings: mapTimings(log),
          },
        }),
      };
    }

    const key = resolvedKeyForType(pendingDisambiguation.entityType);
    const resolved = {
      ...(pendingDisambiguation.resolved || {}),
      [key]: selection.match,
    };

    const again = await resolveEntitiesFromQuestion(
      context,
      pendingDisambiguation.originalQuestion,
      resolved
    );

    if (again.status === ENTITY_STATUS.AMBIGUOUS && again.ambiguous) {
      const msg = formatDisambiguationMessage(again.ambiguous.type, again.ambiguous.matches);
      const pending = buildPendingState({
        type: again.ambiguous.type,
        originalQuestion: pendingDisambiguation.originalQuestion,
        candidates: again.ambiguous.matches,
        resolved: again.resolved,
        slots: again.slots,
      });
      return {
        kind: 'ask_user',
        question: pendingDisambiguation.originalQuestion,
        resolvedEntities: again.resolved,
        result: createPipelineResult({
          action: PIPELINE_ACTIONS.ASK_USER,
          summary: msg,
          data: disambiguationTable(again.ambiguous.matches),
          columns: disambiguationColumns(again.ambiguous.type),
          rowCount: again.ambiguous.matches.length,
          pendingDisambiguation: pending,
          queryArgs: pending,
          resolvedEntities: again.resolved,
          meta: {
            pipelineVersion,
            path: `entity:ambiguous:${again.ambiguous.type}`,
            timings: mapTimings(log),
          },
        }),
      };
    }

    if (again.status === ENTITY_STATUS.NONE) {
      return {
        kind: 'none_message',
        question: pendingDisambiguation.originalQuestion,
        resolvedEntities: again.resolved,
        result: createPipelineResult({
          action: PIPELINE_ACTIONS.ANSWER,
          summary:
            again.questionToUser ||
            "I couldn't match that to a record you can access. Try a full name or admission number.",
          data: null,
          rowCount: 0,
          resolvedEntities: again.resolved,
          meta: {
            pipelineVersion,
            path: 'entity:none',
            timings: mapTimings(log),
          },
        }),
      };
    }

    markPath(log, 'entity:resolved_after_select');
    return {
      kind: 'continue',
      question: pendingDisambiguation.originalQuestion,
      resolvedEntities: again.resolved,
    };
  }

  const entityResult = await resolveEntitiesFromQuestion(context, question, {});

  if (entityResult.status === 'passthrough') {
    markPath(log, 'entity:passthrough');
    return { kind: 'continue', question, resolvedEntities: {} };
  }

  if (entityResult.status === ENTITY_STATUS.AMBIGUOUS && entityResult.ambiguous) {
    markPath(log, `entity:ambiguous:${entityResult.ambiguous.type}`);
    const msg = formatDisambiguationMessage(
      entityResult.ambiguous.type,
      entityResult.ambiguous.matches
    );
    const pending = buildPendingState({
      type: entityResult.ambiguous.type,
      originalQuestion: question,
      candidates: entityResult.ambiguous.matches,
      resolved: entityResult.resolved,
      slots: entityResult.slots,
    });
    return {
      kind: 'ask_user',
      question,
      resolvedEntities: entityResult.resolved,
      result: createPipelineResult({
        action: PIPELINE_ACTIONS.ASK_USER,
        summary: msg,
        data: disambiguationTable(entityResult.ambiguous.matches),
        columns: disambiguationColumns(entityResult.ambiguous.type),
        rowCount: entityResult.ambiguous.matches.length,
        pendingDisambiguation: pending,
        queryArgs: pending,
        resolvedEntities: entityResult.resolved,
        meta: {
          pipelineVersion,
          path: `entity:ambiguous:${entityResult.ambiguous.type}`,
          timings: mapTimings(log),
        },
      }),
    };
  }

  if (entityResult.status === ENTITY_STATUS.NONE) {
    markPath(log, 'entity:none');
    return {
      kind: 'none_message',
      question,
      resolvedEntities: entityResult.resolved,
      result: createPipelineResult({
        action: PIPELINE_ACTIONS.ANSWER,
        summary:
          entityResult.questionToUser ||
          "I couldn't find a matching record you can access. Try a different name or admission number.",
        data: null,
        rowCount: 0,
        resolvedEntities: entityResult.resolved,
        meta: {
          pipelineVersion,
          path: 'entity:none',
          timings: mapTimings(log),
        },
      }),
    };
  }

  markPath(log, 'entity:resolved');
  return {
    kind: 'continue',
    question,
    resolvedEntities: entityResult.resolved || {},
  };
}

/**
 * Entity resolve, then MCP tools only.
 */
async function runMcpPipeline(params) {
  const { log, pipelineVersion, context, conversationHistory, pendingDisambiguation } = params;
  markPath(log, 'entity_pipeline');

  const entityOutcome = await timePhase(log, 'entityMs', () =>
    runEntityPhase({
      question: params.question,
      context,
      log,
      pipelineVersion,
      pendingDisambiguation,
    })
  );

  if (entityOutcome.kind === 'ask_user' || entityOutcome.kind === 'none_message') {
    return entityOutcome.result;
  }

  const mcp = await timePhase(log, 'routeMs', () =>
    runMcpHostLoop({
      question: entityOutcome.question,
      conversationHistory,
      context,
      resolvedEntities: entityOutcome.resolvedEntities || {},
    })
  );

  markPath(log, `mcp:${mcp.kind}${mcp.toolName ? `:${mcp.toolName}` : ''}`);

  const toolResult = mcp.toolResult;
  let pending = null;
  if (toolResult?.askUser && toolResult.ambiguous?.matches?.length) {
    pending = buildPendingState({
      type: toolResult.ambiguous.type || 'student',
      originalQuestion: entityOutcome.question,
      candidates: toolResult.ambiguous.matches,
      resolved: entityOutcome.resolvedEntities || {},
    });
  }

  const action =
    mcp.kind === 'deny'
      ? PIPELINE_ACTIONS.DENY
      : mcp.kind === 'clarify'
        ? PIPELINE_ACTIONS.ASK_USER
        : PIPELINE_ACTIONS.ANSWER;

  return createPipelineResult({
    action,
    summary: mcp.summary,
    data: toolResult?.data ?? null,
    columns: toolResult?.columns || [],
    rowCount: toolResult?.rowCount ?? 0,
    queryTimeMs: toolResult?.queryTimeMs ?? null,
    queryUsed: pending || toolResult?.queryUsed || null,
    warnings: toolResult?.warnings || [],
    error: toolResult?.ok === false && !toolResult?.askUser ? toolResult.error || null : null,
    pendingDisambiguation: pending,
    resolvedEntities: entityOutcome.resolvedEntities,
    meta: {
      pipelineVersion,
      path: `entity>mcp:${mcp.kind}${mcp.toolName ? `:${mcp.toolName}` : ''}`,
      timings: mapTimings(log),
      toolName: mcp.toolName,
      denyReason: mcp.kind === 'deny' ? 'mcp_deny' : null,
    },
  });
}

/**
 * Run the ZAI pipeline for one user question.
 *
 * @param {object} input
 * @param {string} input.question
 * @param {Array<{ role: string, content: string }>} [input.conversationHistory]
 * @param {import('./context.js').ZaiContext} input.context
 * @param {object|null} [input.pendingDisambiguation]
 * @returns {Promise<import('./types.js').PipelineResult>}
 */
export async function runZaiPipeline(input) {
  const question = (input.question || '').trim();
  const conversationHistory = input.conversationHistory || [];
  const context = input.context;
  const pendingDisambiguation = input.pendingDisambiguation || null;
  const surface =
    ZAI_ACADEMICS_ENABLED && input.surface === 'academics' ? 'academics' : 'learn';
  const pipelineVersion = context.pipelineVersion ?? getPipelineVersion();

  if (surface === 'academics') {
    const { runAcademicsPipeline } = await import(
      './academics/academics-orchestrator.js'
    );
    return runAcademicsPipeline({
      question,
      conversationHistory,
      context,
    });
  }

  const log = createPipelineLog({
    tenantId: context.tenantId,
    userId: context.userId,
    pipelineVersion,
  });

  try {
    if (!pendingDisambiguation) {
      const conversationalReply = getConversationalReply(question);
      if (conversationalReply) {
        markPath(log, 'greeting');
        const result = createPipelineResult({
          action: PIPELINE_ACTIONS.ANSWER,
          summary: conversationalReply,
          data: null,
          columns: [],
          rowCount: 0,
          meta: {
            pipelineVersion,
            path: 'greeting',
            timings: mapTimings(log),
          },
        });
        logPipelineComplete(log, { action: result.action, rowCount: 0 });
        return result;
      }
    }

    let result = await runMcpPipeline({
      question,
      conversationHistory,
      context,
      log,
      pipelineVersion,
      pendingDisambiguation,
    });
    result.meta.path = String(result.meta.path || '').startsWith('mcp>')
      ? result.meta.path
      : `mcp>${result.meta.path}`;
    result.meta.timings = mapTimings(log);
    result = validateResponseAgainstQuestion(question, result);
    logPipelineComplete(log, {
      action: result.action,
      toolName: result.meta?.toolName,
      denyReason: result.meta?.denyReason,
      rowCount: result.rowCount,
      error: result.error,
    });
    try {
      logSuccessfulPair({ tenantId: context.tenantId, question, result });
    } catch {
      /* never fail the request on analytics */
    }
    return result;
  } catch (err) {
    logPipelineError(log, 'unhandled pipeline error', { error: err?.message || err });
    return createPipelineResult({
      action: PIPELINE_ACTIONS.ANSWER,
      summary: 'An unexpected error occurred while processing your query.',
      data: null,
      rowCount: 0,
      error: err?.message || 'Unknown error',
      meta: {
        pipelineVersion,
        path: 'error',
        timings: mapTimings(log),
      },
    });
  }
}

// re-export for tests
export { parseSelectionReply };
