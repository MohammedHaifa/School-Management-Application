/**
 * Lightweight rule-based slot extraction from natural language questions.
 * No LLM required — good enough for names, sections, grades, admission codes.
 */

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'of', 'in', 'on', 'at', 'to', 'for', 'from', 'by',
  'with', 'about', 'show', 'list', 'get', 'find', 'give', 'tell', 'me', 'please',
  'how', 'many', 'much', 'what', 'which', 'who', 'whose', 'when', 'where', 'is',
  'are', 'was', 'were', 'all', 'any', 'some', 'this', 'that', 'these', 'those',
  'student', 'students', 'teacher', 'teachers', 'staff', 'attendance', 'present',
  'absent', 'fee', 'fees', 'payment', 'payments', 'pending', 'paid', 'mark',
  'marks', 'exam', 'exams', 'result', 'results', 'section', 'sections', 'grade',
  'grades', 'class', 'classes', 'roll', 'number', 'admission', 'details', 'info',
  'information', 'today', 'month', 'year', 'this', 'last', 'current', 'active',
  'enrolled', 'total', 'count', 'above', 'below', 'over', 'under', 'their', 'my',
  'our', 'his', 'her', 'name', 'named', 'called', 'sec', 'std', 'standard',
  // Verbs / fillers that must never become person names
  'i', 'we', 'you', 'they', 'want', 'need', 'like', 'would', 'could', 'should',
  'can', 'will', 'may', 'might', 'do', 'does', 'did', 'have', 'has', 'had',
  'am', 'be', 'been', 'there', 'here', 'just', 'only', 'also', 'then', 'than',
  'into', 'onto', 'among', 'between', 'each', 'every', 'per', 'via', 'using',
  'please', 'pls', 'kindly', 'help', 'see', 'view', 'display', 'fetch', 'return',
  'those', 'these', 'them', 'him', 'she', 'he', 'it', 'its', 'vs', 'versus',
  'available', 'entire', 'full', 'complete', 'whole',
]);

/**
 * Questions that list/filter groups — do not extract a person name.
 * @param {string} lower
 */
export function isListOrAggregateIntent(lower) {
  return (
    /\b(list|show|display|get|fetch|all|every|each|how many|count|total|enrolled)\b/.test(
      lower
    ) ||
    /\bstudents?\s+(in|of|from|for)\s+(section|grade|class|sec)\b/.test(lower) ||
    /\b(section|grade|class)\s+[a-z0-9]+\b.*\bstudents?\b/.test(lower) ||
    /\bstudents?\s+present\b/.test(lower) ||
    /\bpresent\s+in\s+(the\s+)?(section|grade|class)\b/.test(lower)
  );
}

/**
 * True when the user is clearly asking about one named person.
 * @param {string} lower
 * @param {ExtractedSlots} [slots]
 */
export function isPersonLookupIntent(lower, slots) {
  if (slots?.admissionNumber || slots?.rollNumber || slots?.employeeCode) return true;
  if (isListOrAggregateIntent(lower)) return false;
  if (
    /\b(attendance|marks?|fees?|pending|results?|details)\b.*\b(of|for)\b/.test(lower) ||
    /\b(of|for)\s+[a-z][a-z'-]+(\s+[a-z][a-z'-]+)?\b/.test(lower)
  ) {
    return true;
  }
  // "Rahul fee details" / "rahul attendance this month" — name then domain noun
  if (
    /^[a-z][a-z'-]{2,}(\s+[a-z][a-z'-]{2,}){0,2}\s+(fee|fees|attendance|marks?|results?|details|profile)\b/.test(
      lower
    )
  ) {
    return true;
  }
  // Explicit "student Rahul" without list words
  if (/\bstudent\s+[a-z][a-z'-]{2,}\b/i.test(lower) && !/\bstudents\b/.test(lower)) {
    return true;
  }
  return false;
}

/**
 * @typedef {Object} ExtractedSlots
 * @property {string|null} personName
 * @property {string|null} admissionNumber
 * @property {string|null} rollNumber
 * @property {string|null} sectionLabel
 * @property {string|null} gradeLabel
 * @property {string|null} employeeCode
 * @property {string} raw
 * @property {boolean} listIntent
 * @property {boolean} personIntent
 */

/**
 * @param {string} text
 * @returns {string}
 */
export function normalizeText(text) {
  return String(text || '')
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * @param {string} question
 * @returns {ExtractedSlots}
 */
export function extractSlots(question) {
  const raw = normalizeText(question);
  const lower = raw.toLowerCase();

  /** @type {ExtractedSlots} */
  const slots = {
    personName: null,
    admissionNumber: null,
    rollNumber: null,
    sectionLabel: null,
    gradeLabel: null,
    employeeCode: null,
    raw,
    listIntent: isListOrAggregateIntent(lower),
    personIntent: false,
  };

  // Admission numbers: ADM-1024, ADM1024, admission number 1024
  const admMatch =
    raw.match(/\b(ADM[- ]?[A-Za-z0-9]{2,})\b/i) ||
    raw.match(/\badmission\s*(?:no|number|#)?\s*[:#]?\s*([A-Za-z0-9-]{3,})\b/i);
  if (admMatch) {
    slots.admissionNumber = admMatch[1].replace(/\s+/g, '').toUpperCase();
  }

  // Employee code: EMP-001
  const empMatch = raw.match(/\b(EMP[- ]?[A-Za-z0-9]{2,})\b/i);
  if (empMatch) {
    slots.employeeCode = empMatch[1].replace(/\s+/g, '').toUpperCase();
  }

  // Roll number
  const rollMatch = raw.match(/\broll\s*(?:no|number|#)?\s*[:#]?\s*([A-Za-z0-9-]{1,10})\b/i);
  if (rollMatch) {
    slots.rollNumber = rollMatch[1];
  }

  // Section: "section A", "sec B", "secion A" (typo), "A section"
  const secMatch =
    lower.match(/\bsec(?:tion|ion)?\s*([a-z0-9]{1,4})\b/i) ||
    lower.match(/\b([a-z0-9]{1,3})\s*section\b/i);
  if (secMatch) {
    slots.sectionLabel = secMatch[1].toUpperCase();
  }

  // Grade / class: "grade 10", "class 10", "10th grade", "std 5"
  const gradeMatch =
    lower.match(/\b(?:grade|class|std|standard)\s*([0-9]{1,2})(?:th|st|nd|rd)?\b/i) ||
    lower.match(/\b([0-9]{1,2})(?:th|st|nd|rd)?\s*(?:grade|class|std)\b/i);
  if (gradeMatch) {
    slots.gradeLabel = String(parseInt(gradeMatch[1], 10));
  }

  // Person names: only when not a list/aggregate question
  if (!slots.listIntent) {
    const quoted = raw.match(/["'“”]([A-Za-z][A-Za-z .'-]{1,40})["'“”]/);
    if (quoted) {
      slots.personName = quoted[1].trim().replace(/\s+/g, ' ');
    } else {
      // Prefer "for Rahul", "of Rahul Sharma", "student Rahul" — but NOT "of the students"
      const forMatch = raw.match(
        /\b(?:for|named|called)\s+([A-Za-z][A-Za-z'-]+(?:\s+[A-Za-z][A-Za-z'-]+){0,2})\b/i
      );
      const studentMatch = raw.match(
        /\bstudent\s+([A-Za-z][A-Za-z'-]+(?:\s+[A-Za-z][A-Za-z'-]+){0,2})\b/i
      );
      // "of <Name>" only if next token is not a stop word (blocks "of the students")
      const ofMatch = raw.match(
        /\bof\s+([A-Za-z][A-Za-z'-]+(?:\s+[A-Za-z][A-Za-z'-]+){0,2})\b/i
      );
      // Leading name: "Rahul fee details", "rahul attendance this month"
      const leadingName = raw.match(
        /^([A-Za-z][A-Za-z'-]+(?:\s+[A-Za-z][A-Za-z'-]+){0,2})\s+(?:fee|fees|attendance|marks?|results?|details|profile)\b/i
      );

      let candidate = null;
      if (forMatch && !STOP_WORDS.has(forMatch[1].toLowerCase().split(/\s+/)[0])) {
        candidate = cleanNameCandidate(forMatch[1]);
      } else if (
        studentMatch &&
        !STOP_WORDS.has(studentMatch[1].toLowerCase().split(/\s+/)[0])
      ) {
        candidate = cleanNameCandidate(studentMatch[1]);
      } else if (
        ofMatch &&
        !STOP_WORDS.has(ofMatch[1].toLowerCase().split(/\s+/)[0])
      ) {
        candidate = cleanNameCandidate(ofMatch[1]);
      } else if (
        leadingName &&
        !STOP_WORDS.has(leadingName[1].toLowerCase().split(/\s+/)[0])
      ) {
        candidate = cleanNameCandidate(leadingName[1]);
      } else if (isPersonLookupIntent(lower, slots)) {
        // Conservative token scan only for person-intent questions
        const tokens = raw.split(/[^A-Za-z'-]+/).filter(Boolean);
        const nameTokens = [];
        for (const t of tokens) {
          const low = t.toLowerCase();
          if (STOP_WORDS.has(low) || low.length < 2) {
            if (nameTokens.length) break;
            continue;
          }
          if (/^\d+$/.test(t)) continue;
          nameTokens.push(t);
          if (nameTokens.length >= 3) break;
        }
        if (nameTokens.length >= 1) {
          candidate = cleanNameCandidate(nameTokens.join(' '));
        }
      }

      if (candidate && candidate.length > 1 && !/^[A-Z]$/i.test(candidate)) {
        if (!slots.sectionLabel || candidate.toUpperCase() !== slots.sectionLabel) {
          slots.personName = candidate;
        }
      }
    }
  }

  slots.personIntent =
    isPersonLookupIntent(lower, slots) || !!(slots.personName || slots.admissionNumber);
  // List intent wins over accidental person intent
  if (slots.listIntent && !slots.admissionNumber && !slots.rollNumber) {
    slots.personName = null;
    slots.personIntent = false;
  }

  return slots;
}

/**
 * @param {string} name
 * @returns {string|null}
 */
function cleanNameCandidate(name) {
  if (!name) return null;
  const parts = name
    .split(/\s+/)
    .map((p) => p.trim())
    .filter((p) => p && !STOP_WORDS.has(p.toLowerCase()));
  if (!parts.length) return null;
  // Reject single very short tokens / pure verbs
  if (parts.length === 1 && parts[0].length < 3) return null;
  return parts.join(' ');
}

/**
 * Whether the user reply looks like a disambiguation pick (number / code / short name).
 * @param {string} text
 * @returns {{ kind: 'index'|'admission'|'name'|'unknown', value: string|number|null }}
 */
export function parseSelectionReply(text) {
  const raw = normalizeText(text);
  if (!raw) return { kind: 'unknown', value: null };

  // "2", "#2", "2.", "option 2", "number 2"
  const indexMatch = raw.match(/^(?:#|option\s*|number\s*|no\.?\s*)?(\d{1,2})(?:[.)])?$/i);
  if (indexMatch) {
    return { kind: 'index', value: parseInt(indexMatch[1], 10) };
  }

  const adm = raw.match(/^(ADM[- ]?[A-Za-z0-9]{2,})$/i);
  if (adm) {
    return { kind: 'admission', value: adm[1].replace(/\s+/g, '').toUpperCase() };
  }

  // Short free-text name / code — but not full sentences
  if (raw.length <= 40 && !/[?]/.test(raw) && raw.split(/\s+/).length <= 3) {
    const low = raw.toLowerCase();
    if (!isListOrAggregateIntent(low) && !STOP_WORDS.has(low)) {
      return { kind: 'name', value: raw };
    }
  }

  return { kind: 'unknown', value: null };
}
