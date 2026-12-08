/**
 * ZAI query-bot public surface.
 */

export { buildZaiContext } from './context.js';
export { getPipelineVersion, PIPELINE_VERSION } from './feature-flags.js';
export { listTools as listMcpTools, callTool as callMcpTool } from './mcp/server.js';
export { mcpClient } from './host/mcp-client.js';
export { runZaiPipeline, getConversationalReply } from './orchestrator.js';
export {
  PIPELINE_ACTIONS,
  ENTITY_STATUS,
  createPipelineResult,
  emptyTimings,
} from './types.js';
export {
  extractSlots,
  parseSelectionReply,
  normalizeText,
  isListOrAggregateIntent,
  isPersonLookupIntent,
} from './slot-extract.js';
export { validateResponseAgainstQuestion } from './response-validate.js';
export {
  stringSimilarity,
  levenshtein,
  resolveStudents,
  resolveSections,
  resolveGrades,
  resolveTeachers,
  resolveEntitiesFromQuestion,
  buildResolvedEntityHint,
} from './entity-resolver.js';
export {
  formatDisambiguationMessage,
  buildPendingState,
  readPendingState,
  applySelection,
  PENDING_MARKER,
} from './disambiguation.js';
export {
  TOOL_CATALOG,
  getAllowedTools,
  getToolById,
  buildToolSlots,
  hasRequiredSlots,
  matchTool,
  executeTool,
} from './tools/index.js';
export { sanitizeConversationHistory } from './history.js';
export {
  recordPipelineMetrics,
  getMetricsSnapshot,
  resetMetrics,
} from './metrics.js';
export { logSuccessfulPair } from './success-log.js';
