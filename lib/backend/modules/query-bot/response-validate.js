/**
 * Final gate: validate assistant reply against the original question
 * before it is shown to the user. Catches nonsense like treating "want"
 * as a student name, or asking for a section the user already gave.
 */

import { extractSlots, isListOrAggregateIntent } from './slot-extract.js';

/**
 * @param {string} question
 * @param {import('./types.js').PipelineResult} result
 * @returns {import('./types.js').PipelineResult}
 */
export function validateResponseAgainstQuestion(question, result) {
  if (!result || !question) return result;

  const q = String(question).trim();
  const lower = q.toLowerCase();
  const summary = String(result.summary || '');
  const summaryLower = summary.toLowerCase();
  const slots = extractSlots(q);

  // 1) Never claim we searched for a stop-word / garbage "student name"
  const badNameMatch = summary.match(
    /student matching ["“']([^"”']+)["”']/i
  );
  if (badNameMatch) {
    const claimed = badNameMatch[1].trim().toLowerCase();
    const junk =
      claimed.length < 3 ||
      /^(want|list|need|show|get|the|a|an|of|in|for|present|students?)$/i.test(
        claimed
      );
    if (junk || slots.listIntent) {
      return rewriteAsSectionListHelp(q, slots, result, 'spurious_person_match');
    }
  }

  // 2) Asking for section when user already specified one
  if (
    slots.sectionLabel &&
    /share.*(section|admission|full name)|narrow it down/i.test(summary) &&
    (result.rowCount === 0 || result.action === 'ask_user')
  ) {
    return rewriteAsSectionListHelp(q, slots, result, 'redundant_section_ask');
  }

  // 3) List students in section → empty → honest empty, not "give me a name"
  if (
    slots.listIntent &&
    slots.sectionLabel &&
    (result.rowCount === 0 || /didn't find matching|no matches|no student match/i.test(summaryLower)) &&
    /admission number|full name/i.test(summaryLower)
  ) {
    return rewriteAsSectionListHelp(q, slots, result, 'list_empty_wrong_ask');
  }

  // 4) List intent but answer talks about a single unmatched person token
  if (
    isListOrAggregateIntent(lower) &&
    /couldn't find a student matching/i.test(summaryLower)
  ) {
    return rewriteAsSectionListHelp(q, slots, result, 'list_intent_person_error');
  }

  return result;
}

/**
 * @param {string} question
 * @param {ReturnType<typeof extractSlots>} slots
 * @param {import('./types.js').PipelineResult} result
 * @param {string} reason
 */
function rewriteAsSectionListHelp(question, slots, result, reason) {
  const sec = slots.sectionLabel ? `**section ${slots.sectionLabel}**` : 'that section';
  const grade = slots.gradeLabel ? ` (grade ${slots.gradeLabel})` : '';

  let summary;
  if (slots.sectionLabel) {
    summary = `## 🔍 No students found

I looked for students in ${sec}${grade}, but **no matching records** were returned for your access scope.

### What you can try
- Confirm section **${slots.sectionLabel}** exists and has enrollments this year
- Try another section (e.g. *list students in section B*)
- Or look up one student with an admission number (e.g. *student ADM-1024*)

> Your question was already clear about the section — I won't ask for a name unless you want a single student.`;
  } else {
    summary = `## 🔍 Need a bit more detail

I understood a **list** request, but not which section/grade to use.

### Try
- *List students in section A*
- *How many students in each grade?*
- *Student ADM-1024* for one person`;
  }

  return {
    ...result,
    action: 'answer',
    summary,
    data: result.data ?? null,
    rowCount: result.rowCount ?? 0,
    error: null,
    meta: {
      ...(result.meta || {}),
      path: `${result.meta?.path || 'answer'}>validate:${reason}`,
      validated: true,
      validateReason: reason,
    },
  };
}
