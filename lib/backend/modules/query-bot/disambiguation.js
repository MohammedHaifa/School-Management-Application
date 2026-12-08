/**
 * Disambiguation protocol + pending-state helpers for multi-match entities.
 */

import { parseSelectionReply } from './slot-extract.js';

export const PENDING_MARKER = '_zaiPending';

/**
 * @param {'student'|'section'|'grade'|'teacher'} type
 * @param {import('./types.js').EntityMatch[]} matches
 * @returns {string}
 */
export function formatDisambiguationMessage(type, matches) {
  const noun =
    type === 'student'
      ? 'students'
      : type === 'teacher'
        ? 'staff members'
        : type === 'section'
          ? 'sections'
          : 'grades';

  const lines = [
    `I found **${matches.length}** matching ${noun}. Which one did you mean?`,
    '',
  ];

  matches.forEach((m, i) => {
    const n = i + 1;
    if (type === 'student') {
      const adm = m.meta?.admissionNumber ? `Adm ${m.meta.admissionNumber}` : '';
      const roll = m.meta?.rollNumber ? `Roll ${m.meta.rollNumber}` : '';
      const gs = [m.meta?.gradeName, m.meta?.sectionName].filter(Boolean).join('-');
      const bits = [m.label.split(' · ')[0] || m.label, adm, gs, roll].filter(Boolean);
      lines.push(`${n}. ${bits.join(' · ')}`);
    } else {
      lines.push(`${n}. ${m.label}`);
    }
  });

  lines.push('');
  lines.push('Reply with the **number** (e.g. `2`), or an admission / employee code.');

  return lines.join('\n');
}

/**
 * Build pending payload stored on the assistant message (queryUsed JSON).
 *
 * @param {object} opts
 * @param {string} opts.type
 * @param {string} opts.originalQuestion
 * @param {import('./types.js').EntityMatch[]} opts.candidates
 * @param {Record<string, import('./types.js').EntityMatch>} [opts.resolved]
 * @param {object} [opts.slots]
 */
export function buildPendingState(opts) {
  return {
    [PENDING_MARKER]: {
      type: `disambiguate_${opts.type}`,
      entityType: opts.type,
      originalQuestion: opts.originalQuestion,
      candidates: opts.candidates.map((c, i) => ({
        index: i + 1,
        id: c.id,
        label: c.label,
        type: c.type,
        meta: c.meta || {},
        score: c.score,
      })),
      resolved: opts.resolved || {},
      slots: opts.slots || {},
      createdAt: new Date().toISOString(),
    },
  };
}

/**
 * Extract pending state from last assistant message queryUsed / result blob.
 * @param {object|null|undefined} queryUsed
 * @returns {object|null}
 */
export function readPendingState(queryUsed) {
  if (!queryUsed || typeof queryUsed !== 'object') return null;
  if (queryUsed[PENDING_MARKER]) return queryUsed[PENDING_MARKER];
  // Nested under meta
  if (queryUsed.meta?.[PENDING_MARKER]) return queryUsed.meta[PENDING_MARKER];
  return null;
}

/**
 * Apply a user selection reply against pending candidates.
 *
 * @param {object} pending
 * @param {string} reply
 * @returns {{ ok: true, match: import('./types.js').EntityMatch } | { ok: false, message: string }}
 */
export function applySelection(pending, reply) {
  if (!pending?.candidates?.length) {
    return { ok: false, message: 'There is nothing to select. Please ask your question again.' };
  }

  const parsed = parseSelectionReply(reply);
  const candidates = pending.candidates;

  if (parsed.kind === 'index') {
    const idx = parsed.value;
    const found = candidates.find((c) => c.index === idx);
    if (!found) {
      return {
        ok: false,
        message: `Please pick a number between 1 and ${candidates.length}.`,
      };
    }
    return {
      ok: true,
      match: {
        type: found.type || pending.entityType,
        id: found.id,
        label: found.label,
        score: 1,
        meta: found.meta || {},
      },
    };
  }

  if (parsed.kind === 'admission') {
    const code = String(parsed.value).toUpperCase();
    const found = candidates.find((c) => {
      const adm = (c.meta?.admissionNumber || c.meta?.employeeCode || '').toUpperCase().replace(/\s+/g, '');
      const label = (c.label || '').toUpperCase();
      return adm === code || adm.replace(/^ADM-?/, '') === code.replace(/^ADM-?/, '') || label.includes(code);
    });
    if (!found) {
      return { ok: false, message: `No option matches \`${code}\`. Reply with a list number.` };
    }
    return {
      ok: true,
      match: {
        type: found.type || pending.entityType,
        id: found.id,
        label: found.label,
        score: 1,
        meta: found.meta || {},
      },
    };
  }

  if (parsed.kind === 'name') {
    const q = String(parsed.value).toLowerCase();
    const found = candidates.filter((c) => (c.label || '').toLowerCase().includes(q));
    if (found.length === 1) {
      const f = found[0];
      return {
        ok: true,
        match: {
          type: f.type || pending.entityType,
          id: f.id,
          label: f.label,
          score: 1,
          meta: f.meta || {},
        },
      };
    }
    if (found.length > 1) {
      return {
        ok: false,
        message: `Several options match "${parsed.value}". Please reply with a number from the list.`,
      };
    }
  }

  return {
    ok: false,
    message: `Please reply with a number from 1 to ${candidates.length}, or an admission code.`,
  };
}

/**
 * Map entity type to resolved key.
 * @param {string} entityType
 */
export function resolvedKeyForType(entityType) {
  if (entityType === 'student') return 'student';
  if (entityType === 'teacher') return 'teacher';
  if (entityType === 'section') return 'section';
  if (entityType === 'grade') return 'grade';
  return entityType;
}
