/**
 * Tenant-safe successful Q → path logging for later few-shot mining.
 * Never logs student names, admission numbers, or row payloads.
 */

import logger from '../../utils/logger.js';

/**
 * Normalize a question for pattern mining (no free-text names kept raw if long).
 * @param {string} question
 */
function redactQuestion(question) {
  let q = String(question || '').trim().slice(0, 160);
  // Redact admission-like tokens
  q = q.replace(/\bADM[- ]?[A-Za-z0-9]+\b/gi, 'ADM-***');
  // Redact long capitalized name sequences (keep first letter class)
  q = q.replace(/\b[A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,}){0,2}\b/g, (m) => {
    // Keep common domain words
    if (
      /^(Section|Grade|Class|Student|Students|Teacher|Teachers|Attendance|Fee|Fees|Exam|Exams|Today|Month)$/i.test(
        m
      )
    ) {
      return m;
    }
    return '<NAME>';
  });
  return q;
}

/**
 * @param {object} opts
 * @param {string} opts.tenantId
 * @param {string} opts.question
 * @param {import('./types.js').PipelineResult} opts.result
 */
export function logSuccessfulPair({ tenantId, question, result }) {
  if (!result || result.error || result.action === 'deny' || result.action === 'ask_user') {
    return;
  }
  // Only log successful data answers (or empty but clean tool answers)
  if (result.action !== 'answer' && result.action !== 'ANSWER') {
    // Pipeline uses 'answer'
  }
  if (result.action !== 'answer') return;

  const path = String(result.meta?.path || '');
  const toolName = result.meta?.toolName || null;
  const kind = toolName ? 'tool' : path.includes('free_form') ? 'free_form' : 'other';

  logger.info(
    `[ZAI] success_pair ${JSON.stringify({
      tenantId,
      kind,
      toolName,
      path: path.slice(0, 200),
      rowCount: typeof result.rowCount === 'number' ? result.rowCount : null,
      q: redactQuestion(question),
      domains: path.includes('schema_slice:')
        ? path.match(/schema_slice:([^>]+)/)?.[1] || null
        : null,
    })}`
  );
}
