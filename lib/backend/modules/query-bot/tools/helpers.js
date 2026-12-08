/**
 * Shared helpers for ZAI fixed tools.
 */

/**
 * @param {import('../context.js').ZaiContext} ctx
 * @returns {object}
 */
export function tenantWhere(ctx) {
  return { tenantId: ctx.tenantId };
}

/**
 * @param {import('../context.js').ZaiContext} ctx
 * @param {object} [extra]
 */
export function studentWhere(ctx, extra = {}) {
  const where = { ...tenantWhere(ctx), status: 'active', deletedAt: null, ...extra };
  if (ctx.scopes?.unrestrictedStudents === false) {
    where.id = { in: ctx.scopes.studentIds || [] };
  }
  return where;
}

/**
 * @param {import('../context.js').ZaiContext} ctx
 * @param {object} [extra]
 */
export function sectionWhere(ctx, extra = {}) {
  const where = { ...tenantWhere(ctx), ...extra };
  if (ctx.scopes?.unrestrictedSections === false) {
    where.id = { in: ctx.scopes.sectionIds || [] };
  }
  return where;
}

/**
 * @returns {{ gte: Date, lte: Date }}
 */
export function currentMonthRange() {
  const now = new Date();
  const gte = new Date(now.getFullYear(), now.getMonth(), 1);
  const lte = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
  return { gte, lte };
}

/**
 * @returns {{ gte: Date, lte: Date }}
 */
export function todayRange() {
  const now = new Date();
  const gte = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const lte = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  return { gte, lte };
}

/**
 * Wrap a plain tool line into polished markdown for the chat UI.
 * @param {string} title
 * @param {string} body
 * @param {{ emoji?: string, empty?: boolean, tips?: string[] }} [opts]
 */
export function markdownSummary(title, body, opts = {}) {
  const emoji = opts.emoji || (opts.empty ? '🔍' : '✨');
  const tips = opts.tips || [];
  let md = `## ${emoji} ${title}\n\n${body}\n`;
  if (tips.length) {
    md += `\n### Tips\n${tips.map((t) => `- ${t}`).join('\n')}\n`;
  }
  return md.trim();
}

/**
 * Build a small markdown table from row objects.
 * @param {object[]} rows
 * @param {string[]} columns - display labels
 * @param {string[]} [keys] - object keys (defaults to keys of first row)
 * @param {number} [maxRows]
 */
export function markdownTable(rows, columns, keys, maxRows = 6) {
  if (!Array.isArray(rows) || !rows.length) return '';
  const ks = keys || Object.keys(rows[0]).slice(0, columns?.length || 4);
  const headers = columns?.length ? columns.slice(0, ks.length) : ks;
  const lines = [
    `| ${headers.join(' | ')} |`,
    `| ${headers.map(() => '---').join(' | ')} |`,
  ];
  for (const row of rows.slice(0, maxRows)) {
    lines.push(
      `| ${ks
        .map((k) => {
          const v = row[k];
          if (v == null) return '—';
          return String(v).replace(/\|/g, '/').replace(/\n/g, ' ').slice(0, 40);
        })
        .join(' | ')} |`
    );
  }
  return lines.join('\n');
}

/**
 * Standard tool success payload for the orchestrator / UI table.
 * @param {object} opts
 */
export function toolSuccess(opts) {
  const rowCount =
    opts.rowCount ?? (Array.isArray(opts.data) ? opts.data.length : opts.data != null ? 1 : 0);
  let summary = opts.summary || '';
  // If caller passed plain text, wrap as a simple markdown card
  if (summary && !/^#/m.test(summary) && !opts.rawMarkdown) {
    const empty = rowCount === 0;
    summary = markdownSummary(
      opts.title || (empty ? 'No results' : 'Results ready'),
      summary,
      {
        emoji: opts.emoji || (empty ? '🔍' : '✨'),
        empty,
        tips: opts.tips,
      }
    );
    let tableMd = opts.tableMarkdown;
    if (
      !tableMd &&
      Array.isArray(opts.data) &&
      opts.data.length > 0 &&
      typeof opts.data[0] === 'object'
    ) {
      const keys = Object.keys(opts.data[0]).slice(0, 5);
      const cols = (opts.columns || keys).slice(0, keys.length);
      tableMd = markdownTable(opts.data, cols, keys, 6);
    }
    if (tableMd) {
      summary += `\n\n### Preview\n\n${tableMd}\n`;
      if (rowCount > 6) {
        summary += `\n> Showing 6 of **${rowCount}** rows — open the full table below.\n`;
      }
    }
  }
  return {
    ok: true,
    summary,
    data: opts.data ?? null,
    columns: opts.columns || [],
    rowCount,
    queryTimeMs: opts.queryTimeMs ?? null,
    queryUsed: opts.queryUsed ?? null,
    warnings: opts.warnings || [],
  };
}

/**
 * @param {string} message
 */
export function toolFail(message) {
  const summary = /^#/m.test(message)
    ? message
    : `## ⚠️ Couldn't complete that\n\n${message}\n\n### Tips\n- Check the name, section, or admission number\n- Try a simpler question like *students in section A*`;
  return {
    ok: false,
    summary,
    data: null,
    columns: [],
    rowCount: 0,
    error: message,
    warnings: [],
  };
}

/**
 * Extract a rupee/number amount from free text (e.g. "above 5000").
 * @param {string} question
 * @returns {number|null}
 */
export function extractAmount(question) {
  const m = String(question || '').match(
    /(?:above|over|greater than|more than|>=|>)\s*(?:rs\.?|₹)?\s*([0-9]{3,7})/i
  ) || String(question || '').match(/(?:rs\.?|₹)\s*([0-9]{3,7})/i);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  return Number.isFinite(n) ? n : null;
}
