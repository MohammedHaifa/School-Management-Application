/**
 * In-process ZAI metrics (Phase 6).
 * No PII — only outcome counters and rolling latency averages.
 */

const state = {
  total: 0,
  greeting: 0,
  tool: 0,
  mcpTool: 0,
  mcpClarify: 0,
  mcpDeny: 0,
  freeForm: 0,
  clarify: 0,
  deny: 0,
  askUser: 0,
  retry: 0,
  empty: 0,
  error: 0,
  success: 0,
  /** sum of totalMs */
  latencySumMs: 0,
  /** last N latencies for p50-ish */
  recentLatencies: /** @type {number[]} */ ([]),
  startedAt: Date.now(),
};

const RECENT_MAX = 100;

/**
 * Classify a finished pipeline result into metric buckets.
 * @param {object} extra
 * @param {string} [extra.action]
 * @param {string|null} [extra.toolName]
 * @param {string|null} [extra.path]
 * @param {number|null} [extra.rowCount]
 * @param {string|null} [extra.error]
 * @param {number|null} [extra.totalMs]
 * @param {string|null} [extra.denyReason]
 */
export function recordPipelineMetrics(extra = {}) {
  state.total += 1;

  const path = String(extra.path || '');
  const action = String(extra.action || '');
  const totalMs = typeof extra.totalMs === 'number' ? extra.totalMs : 0;

  if (totalMs > 0) {
    state.latencySumMs += totalMs;
    state.recentLatencies.push(totalMs);
    if (state.recentLatencies.length > RECENT_MAX) {
      state.recentLatencies.shift();
    }
  }

  if (path.includes('mcp:tool') || (path.includes('mcp>') && extra.toolName && action === 'answer')) {
    state.mcpTool += 1;
    state.tool += 1;
  } else if (path.includes('mcp:clarify') || path.includes('mcp:deny')) {
    if (path.includes('deny') || action === 'deny') {
      state.mcpDeny += 1;
      state.deny += 1;
    } else {
      state.mcpClarify += 1;
      state.askUser += 1;
      state.clarify += 1;
    }
  } else if (path.includes('greeting') || action === 'greeting') {
    state.greeting += 1;
  } else if (action === 'deny' || path.includes('denied') || extra.denyReason) {
    state.deny += 1;
  } else if (action === 'ask_user' || path.includes('clarify') || path.includes('ambiguous')) {
    state.askUser += 1;
    state.clarify += 1;
  } else if (extra.toolName || path.includes('tool:')) {
    state.tool += 1;
  } else if (path.includes('free_form')) {
    state.freeForm += 1;
  }

  if (path.includes('retry') || path.includes('judge:retry')) {
    state.retry += 1;
  }

  if (extra.error) {
    state.error += 1;
  } else if (typeof extra.rowCount === 'number' && extra.rowCount === 0 && action !== 'ask_user') {
    state.empty += 1;
  } else if (!extra.error && action !== 'deny' && action !== 'ask_user') {
    state.success += 1;
  }
}

/**
 * @returns {object}
 */
export function getMetricsSnapshot() {
  const n = state.total || 1;
  const sorted = [...state.recentLatencies].sort((a, b) => a - b);
  const p50 =
    sorted.length === 0
      ? 0
      : sorted[Math.floor(sorted.length * 0.5)] || sorted[sorted.length - 1];

  return {
    total: state.total,
    greeting: state.greeting,
    tool: state.tool,
    mcpTool: state.mcpTool,
    mcpClarify: state.mcpClarify,
    mcpDeny: state.mcpDeny,
    freeForm: state.freeForm,
    clarify: state.clarify,
    askUser: state.askUser,
    deny: state.deny,
    retry: state.retry,
    empty: state.empty,
    error: state.error,
    success: state.success,
    avgLatencyMs: state.total ? Math.round(state.latencySumMs / state.total) : 0,
    p50LatencyMs: p50 || 0,
    toolRate: state.total ? Math.round((state.tool / n) * 1000) / 10 : 0,
    uptimeMs: Date.now() - state.startedAt,
  };
}

/**
 * Test helper — reset counters.
 */
export function resetMetrics() {
  state.total = 0;
  state.greeting = 0;
  state.tool = 0;
  state.mcpTool = 0;
  state.mcpClarify = 0;
  state.mcpDeny = 0;
  state.freeForm = 0;
  state.clarify = 0;
  state.deny = 0;
  state.askUser = 0;
  state.retry = 0;
  state.empty = 0;
  state.error = 0;
  state.success = 0;
  state.latencySumMs = 0;
  state.recentLatencies = [];
  state.startedAt = Date.now();
}
