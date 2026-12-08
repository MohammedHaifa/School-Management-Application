/**
 * Structured ZAI pipeline logging (no row dumps / PII payloads).
 */

import logger from '../../utils/logger.js';
import { recordPipelineMetrics, getMetricsSnapshot } from './metrics.js';

/**
 * @typedef {Object} PipelineLogState
 * @property {string} requestId
 * @property {string} tenantId
 * @property {string} userId
 * @property {number} pipelineVersion
 * @property {Record<string, number>} timings
 * @property {string[]} path
 * @property {number} startedAt
 */

/**
 * @param {{ tenantId: string, userId: string, pipelineVersion?: number }} opts
 * @returns {PipelineLogState}
 */
export function createPipelineLog(opts) {
  return {
    requestId: `zai_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    tenantId: opts.tenantId,
    userId: opts.userId,
    pipelineVersion: opts.pipelineVersion ?? 3,
    timings: {},
    path: [],
    startedAt: Date.now(),
  };
}

/**
 * @param {PipelineLogState} state
 * @param {string} phase
 * @param {() => Promise<T>|T} fn
 * @returns {Promise<T>}
 * @template T
 */
export async function timePhase(state, phase, fn) {
  const t0 = Date.now();
  try {
    return await fn();
  } finally {
    state.timings[phase] = Date.now() - t0;
  }
}

/**
 * @param {PipelineLogState} state
 * @param {string} step
 */
export function markPath(state, step) {
  if (step) state.path.push(step);
}

/**
 * @param {PipelineLogState} state
 * @param {object} [extra]
 */
export function logPipelineComplete(state, extra = {}) {
  const totalMs = Date.now() - state.startedAt;
  const path = state.path.join('>');
  const payload = {
    requestId: state.requestId,
    tenantId: state.tenantId,
    userId: state.userId,
    pipelineVersion: state.pipelineVersion,
    path,
    timings: {
      ...state.timings,
      totalMs,
    },
    // Safe extras only — callers must not pass row data / names
    action: extra.action ?? null,
    toolName: extra.toolName ?? null,
    denyReason: extra.denyReason ?? null,
    model: extra.model ?? null,
    operation: extra.operation ?? null,
    rowCount: typeof extra.rowCount === 'number' ? extra.rowCount : null,
    error: extra.error ? String(extra.error).slice(0, 200) : null,
  };

  recordPipelineMetrics({
    action: payload.action,
    toolName: payload.toolName,
    path,
    rowCount: payload.rowCount,
    error: payload.error,
    totalMs,
    denyReason: payload.denyReason,
  });

  logger.info(`[ZAI] pipeline complete ${JSON.stringify(payload)}`);

  // Periodic metrics snapshot (every 25 requests)
  const snap = getMetricsSnapshot();
  if (snap.total > 0 && snap.total % 25 === 0) {
    logger.info(`[ZAI] metrics_snapshot ${JSON.stringify(snap)}`);
  }
}

/**
 * @param {PipelineLogState} state
 * @param {string} message
 * @param {object} [extra]
 */
export function logPipelineWarn(state, message, extra = {}) {
  logger.warn(
    `[ZAI] ${message} ${JSON.stringify({
      requestId: state.requestId,
      tenantId: state.tenantId,
      userId: state.userId,
      ...extra,
    })}`
  );
}

/**
 * @param {PipelineLogState} state
 * @param {string} message
 * @param {object} [extra]
 */
export function logPipelineError(state, message, extra = {}) {
  logger.error(
    `[ZAI] ${message} ${JSON.stringify({
      requestId: state.requestId,
      tenantId: state.tenantId,
      userId: state.userId,
      error: extra.error ? String(extra.error).slice(0, 300) : null,
      path: state.path.join('>'),
    })}`
  );
}
