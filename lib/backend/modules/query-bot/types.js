/**
 * ZAI pipeline contracts (Phase 0).
 *
 * Shared decision/status shapes for the multi-step assistant.
 * Later phases fill in router, entity resolve, tools, and judge.
 */

/** @typedef {'answer' | 'ask_user' | 'retry' | 'deny'} PipelineAction */

/** @typedef {'greeting' | 'tool' | 'clarify' | 'deny'} RouteAction */

/**
 * @typedef {Object} RouteDecision
 * @property {RouteAction} action
 * @property {string|null} [toolId]
 * @property {Record<string, unknown>} [slots]
 * @property {string|null} [clarifyQuestion]
 * @property {number} [confidence]
 */

/**
 * @typedef {Object} EntityMatch
 * @property {'student'|'section'|'grade'|'teacher'|'admission'} type
 * @property {string} id
 * @property {string} label
 * @property {number} [score]
 * @property {Record<string, unknown>} [meta]
 */

/**
 * @typedef {Object} EntityResolveResult
 * @property {'resolved'|'ambiguous'|'none'} status
 * @property {EntityMatch[]} matches
 * @property {string|null} [questionToUser]
 */

/**
 * @typedef {Object} ToolSpec
 * @property {string} id
 * @property {string} description
 * @property {string[]} examplePhrases
 * @property {string[]} requiredPermissions
 * @property {string[]} slots
 * @property {(ctx: import('./context.js').ZaiContext, slots: Record<string, unknown>) => Promise<unknown>} [execute]
 */

/**
 * @typedef {Object} JudgeDecision
 * @property {PipelineAction} action
 * @property {string} [reason]
 * @property {string|null} [questionToUser]
 * @property {string|null} [retryHint]
 */

/**
 * @typedef {Object} PipelineTimings
 * @property {number} [routeMs]
 * @property {number} [entityMs]
 * @property {number} [executeMs]
 * @property {number} [judgeMs]
 * @property {number} [summaryMs]
 * @property {number} [totalMs]
 */

/**
 * @typedef {Object} PipelineMeta
 * @property {number} pipelineVersion
 * @property {string} path - e.g. greeting | mcp:tool:<id>
 * @property {PipelineTimings} timings
 * @property {string|null} [toolName]
 * @property {string|null} [denyReason]
 * @property {string|null} [model]
 * @property {string|null} [operation]
 * @property {number} [attempt]
 */

/**
 * Client-facing + internal result from the orchestrator.
 *
 * @typedef {Object} PipelineResult
 * @property {PipelineAction} action
 * @property {string} summary
 * @property {unknown} data
 * @property {string[]} columns
 * @property {number} rowCount
 * @property {number|null} [queryTimeMs]
 * @property {object|null} [queryUsed]
 * @property {string[]} warnings
 * @property {string|null} [error]
 * @property {object|null} [queryArgs] - raw Prisma args for persistence (or pending marker)
 * @property {object|null} [pendingDisambiguation] - stored for next-turn selection
 * @property {Record<string, EntityMatch>|null} [resolvedEntities]
 * @property {PipelineMeta} meta
 */

export const PIPELINE_ACTIONS = Object.freeze({
  ANSWER: 'answer',
  ASK_USER: 'ask_user',
  RETRY: 'retry',
  DENY: 'deny',
});

export const ROUTE_ACTIONS = Object.freeze({
  GREETING: 'greeting',
  TOOL: 'tool',
  CLARIFY: 'clarify',
  DENY: 'deny',
});

export const ENTITY_STATUS = Object.freeze({
  RESOLVED: 'resolved',
  AMBIGUOUS: 'ambiguous',
  NONE: 'none',
});

/**
 * Build an empty timings object.
 * @returns {PipelineTimings}
 */
export function emptyTimings() {
  return {
    routeMs: 0,
    entityMs: 0,
    executeMs: 0,
    judgeMs: 0,
    summaryMs: 0,
    totalMs: 0,
  };
}

/**
 * @param {Partial<PipelineResult>} partial
 * @returns {PipelineResult}
 */
export function createPipelineResult(partial = {}) {
  return {
    action: partial.action || PIPELINE_ACTIONS.ANSWER,
    summary: partial.summary || '',
    data: partial.data ?? null,
    columns: partial.columns || [],
    rowCount: partial.rowCount ?? 0,
    queryTimeMs: partial.queryTimeMs ?? null,
    queryUsed: partial.queryUsed ?? null,
    warnings: partial.warnings || [],
    error: partial.error ?? null,
    queryArgs: partial.queryArgs ?? null,
    pendingDisambiguation: partial.pendingDisambiguation ?? null,
    resolvedEntities: partial.resolvedEntities ?? null,
    meta: {
      pipelineVersion: partial.meta?.pipelineVersion ?? 3,
      path: partial.meta?.path || 'unknown',
      timings: { ...emptyTimings(), ...(partial.meta?.timings || {}) },
      toolName: partial.meta?.toolName ?? null,
      denyReason: partial.meta?.denyReason ?? null,
      model: partial.meta?.model ?? null,
      operation: partial.meta?.operation ?? null,
      attempt: partial.meta?.attempt ?? null,
    },
  };
}
