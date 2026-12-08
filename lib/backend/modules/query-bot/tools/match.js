/**
 * Rule-based tool matcher (Phase 3).
 * Phase 4 may replace/augment with an LLM router; this stays as a reliable baseline.
 */

import {
  getAllowedTools,
  buildToolSlots,
  hasRequiredSlots,
} from './registry.js';
import { extractSlots } from '../slot-extract.js';

/**
 * @typedef {Object} ToolMatch
 * @property {import('./registry.js').ToolSpec} tool
 * @property {number} score
 * @property {Record<string, unknown>} slots
 * @property {boolean} slotsReady
 */

/**
 * @param {string} question
 * @param {import('./registry.js').ToolSpec} tool
 * @returns {number}
 */
function scoreTool(question, tool) {
  const q = question.toLowerCase();
  let score = 0;

  for (const re of tool.patterns || []) {
    if (re.test(question)) score += 4;
  }

  for (const phrase of tool.examplePhrases || []) {
    const tokens = phrase.toLowerCase().split(/\s+/).filter((t) => t.length > 2);
    let hit = 0;
    for (const t of tokens) {
      if (q.includes(t)) hit += 1;
    }
    if (tokens.length) {
      const ratio = hit / tokens.length;
      if (ratio >= 0.6) score += 2 * ratio;
    }
  }

  for (const kw of tool.keywords || []) {
    if (q.includes(kw.toLowerCase())) score += 0.6;
  }

  return score;
}

/**
 * Prefer more specific tools when scores are close.
 * @param {string} a
 * @param {string} b
 */
function specificityRank(id) {
  const order = [
    'student_attendance_summary',
    'section_attendance_on_date',
    'pending_fees_for_student',
    'fee_payments_above_amount',
    'exam_marks_for_student',
    'student_by_admission',
    'teachers_for_section',
    'students_in_section',
    'attendance_today_count',
    'fees_this_month',
    'count_students_by_grade',
    'pending_leave_requests',
    'transport_assignments',
  ];
  const i = order.indexOf(id);
  return i === -1 ? 99 : i;
}

/**
 * Match a natural language question to an allowed tool.
 *
 * @param {import('../context.js').ZaiContext} context
 * @param {string} question
 * @param {Record<string, import('../types.js').EntityMatch>} [resolved]
 * @returns {ToolMatch|null}
 */
export function matchTool(context, question, resolved = {}) {
  const allowed = getAllowedTools(context);
  if (!allowed.length) return null;

  const extractedSlots = extractSlots(question);
  const slots = buildToolSlots({ question, resolved, extractedSlots });

  /** @type {ToolMatch[]} */
  const scored = [];

  for (const tool of allowed) {
    let score = scoreTool(question, tool);

    // Boost when required entities already resolved
    if (tool.requiredSlots?.includes('studentId') && slots.studentId) score += 1.5;
    if (tool.requiredSlots?.includes('sectionId') && slots.sectionId) score += 1.5;
    if (tool.id === 'student_by_admission' && (slots.studentId || slots.admissionNumber)) {
      score += 1.2;
    }
    if (tool.id === 'fee_payments_above_amount' && slots.amount) score += 1;

    // Penalize tools that can't run yet (missing slots) — still may return ask later
    const ready = hasRequiredSlots(tool, slots);
    if (!ready) score -= 0.8;

    if (score >= 2.5) {
      scored.push({ tool, score, slots, slotsReady: ready });
    }
  }

  if (!scored.length) return null;

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    // Prefer ready tools
    if (a.slotsReady !== b.slotsReady) return a.slotsReady ? -1 : 1;
    return specificityRank(a.tool.id) - specificityRank(b.tool.id);
  });

  const best = scored[0];
  const second = scored[1];

  // Ambiguous top two → free-form unless clear margin
  if (second && best.score - second.score < 0.6 && best.tool.id !== second.tool.id) {
    // If one is ready and other isn't, keep ready
    if (best.slotsReady && !second.slotsReady) return best;
    if (!best.slotsReady && second.slotsReady) return second;
    // attendance: student summary vs today count — person name → student summary
    if (extractedSlots.personName || extractedSlots.admissionNumber) {
      const studentish = scored.find(
        (s) =>
          s.tool.id === 'student_attendance_summary' ||
          s.tool.id === 'pending_fees_for_student' ||
          s.tool.id === 'exam_marks_for_student' ||
          s.tool.id === 'student_by_admission'
      );
      if (studentish && studentish.score >= 2.5) return studentish;
    }
  }

  // Minimum confidence
  if (best.score < 3) return null;

  return best;
}

/**
 * @param {import('../context.js').ZaiContext} context
 * @param {import('./registry.js').ToolSpec} tool
 * @param {Record<string, unknown>} slots
 * @param {string} question
 */
export async function executeTool(context, tool, slots, question) {
  return tool.execute(context, slots, question);
}
