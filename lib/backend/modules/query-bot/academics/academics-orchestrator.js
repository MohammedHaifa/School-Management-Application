/**
 * Academics surface — ncert-mcp for retrieval, DeepSeek for the write-up.
 * Isolated from the school-data MCP host. Does not call Gemini generate APIs.
 */

import {
  PIPELINE_ACTIONS,
  createPipelineResult,
} from '../types.js';
import {
  isNcertConfigured,
  ncertBaseUrl,
  searchContent,
  getChapter,
  getLearningPath,
  normalizeHits,
} from './ncert-client.js';
import { isDeepSeekConfigured, writeFromChunks } from './academics-llm.js';

const SUBJECTS = [
  'science',
  'mathematics',
  'maths',
  'math',
  'english',
  'hindi',
  'social science',
  'social',
  'history',
  'geography',
  'civics',
  'physics',
  'chemistry',
  'biology',
  'economics',
  'political science',
  'accountancy',
  'business studies',
];

const SUBJECT_CANON = {
  maths: 'Mathematics',
  math: 'Mathematics',
  mathematics: 'Mathematics',
  science: 'Science',
  english: 'English',
  hindi: 'Hindi',
  social: 'Social Science',
  'social science': 'Social Science',
  history: 'History',
  geography: 'Geography',
  civics: 'Political Science',
  physics: 'Physics',
  chemistry: 'Chemistry',
  biology: 'Biology',
  economics: 'Economics',
  'political science': 'Political Science',
  accountancy: 'Accountancy',
  'business studies': 'Business Studies',
};

const TOPIC_HINTS = [
  { re: /q[ua]adratic|quardatic|quadritic/i, subject: 'Mathematics', grade: 10, topic: 'quadratic equations' },
  { re: /pythagor/i, subject: 'Mathematics', grade: 10, topic: 'pythagoras theorem' },
  { re: /trigonometr|sine|cosine|tangent/i, subject: 'Mathematics', grade: 10, topic: 'trigonometry' },
  { re: /polynomial/i, subject: 'Mathematics', grade: 10, topic: 'polynomials' },
  { re: /linear equation/i, subject: 'Mathematics', grade: 10, topic: 'linear equations' },
  { re: /acid|base|salt/i, subject: 'Science', grade: 10, topic: 'acids bases and salts' },
  { re: /photosynth/i, subject: 'Science', grade: 9, topic: 'photosynthesis' },
  { re: /electricity|ohm|resistor/i, subject: 'Science', grade: 10, topic: 'electricity' },
  { re: /carbon.*compound|organic/i, subject: 'Science', grade: 10, topic: 'carbon and its compounds' },
  { re: /life process|nutrition/i, subject: 'Science', grade: 10, topic: 'life processes' },
  { re: /atom|molecule|mole\b/i, subject: 'Science', grade: 9, topic: 'atoms and molecules' },
]

function correctTypos(text) {
  return String(text || '')
    .replace(/quardatic/gi, 'quadratic')
    .replace(/quadritic/gi, 'quadratic')
    .replace(/pythogoras/gi, 'pythagoras')
}

function inferHint(text) {
  const raw = correctTypos(text)
  return TOPIC_HINTS.find((h) => h.re.test(raw)) || null
}

function parseHistoryContext(history = []) {
  let grade = null
  let subject = null
  let topic = null
  for (const m of history || []) {
    const text = String(m?.content || '')
    if (!text) continue
    grade = parseGrade(text) || grade
    subject = parseSubject(text) || subject
    const hint = inferHint(text)
    if (hint) {
      subject = subject || hint.subject
      grade = grade || hint.grade
      if (m.role === 'user') topic = hint.topic
    }
    if (m.role !== 'user') continue
    if (isFollowUp(text)) continue
    const extracted = topicFromQuestion(text, subject)
    if (extracted && extracted.length > 3) topic = extracted
  }
  return { grade, subject, topic }
}

function isFollowUp(question) {
  const q = question.toLowerCase()
  if (/\b(this|that|same|it)\b/.test(q) && q.split(/\s+/).length <= 16) return true
  if (/\b(image|images|figure|figures|diagram|diagrams|picture|pictures|illustration)\b/.test(q)) {
    return true
  }
  if (/\b(same (text ?)?book|this (chapter|topic|lesson|book))\b/.test(q)) return true
  return false
}

function greeting(question) {
  const normalized = question.trim().toLowerCase().replace(/[!.?]+$/g, '');
  if (/^(hi|hello|hey|hii|good morning|good afternoon|good evening)$/.test(normalized)) {
    return "You're in **Learn**. I look up NCERT excerpts, then explain or quiz you with DeepSeek. Try “Explain photosynthesis for Grade 9 Science”.";
  }
  return null;
}

function parseGrade(question) {
  const m =
    question.match(/\b(?:grade|class|std)\s*[-:]?\s*(\d{1,2})\b/i) ||
    question.match(/\b(\d{1,2})(?:th|st|nd|rd)\s*(?:grade|class|std)\b/i);
  if (!m) return null;
  const n = Number(m[1]);
  if (n < 7 || n > 12) return null;
  return n;
}

function parseSubject(question) {
  const lower = question.toLowerCase();
  const hit = SUBJECTS.find((s) => lower.includes(s));
  return hit ? SUBJECT_CANON[hit] : null;
}

function parseIntent(question) {
  const q = question.toLowerCase();
  if (/\b(image|images|figure|figures|diagram|diagrams|picture|pictures|illustration)\b/.test(q)) {
    return 'images';
  }
  if (/\b(paper|question paper|weekly test|pre-?board|board exam|class test)\b/.test(q)) {
    return 'paper';
  }
  if (/\b(mcq|saq|laq|quiz|practice question|generate (a )?question|give me .*question)\b/.test(q)) {
    return 'question';
  }
  if (/\b(prerequisite|prerequisites|learning path|what should .+ (know|learn) before)\b/.test(q)) {
    return 'path';
  }
  if (/\b(explain|teach|what is|what are|describe|summar(y|ise|ize))\b/.test(q)) {
    return 'explain';
  }
  return 'explain';
}

function topicFromQuestion(question, subject) {
  let t = question
    .replace(/\b(?:grade|class|std)\s*[-:]?\s*\d{1,2}\b/gi, ' ')
    .replace(/\b\d{1,2}(?:th|st|nd|rd)\s*(?:grade|class|std)\b/gi, ' ')
  if (subject) {
    t = t.replace(new RegExp(subject.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), ' ')
  }
  t = t
    .replace(/\b(explain|teach|describe|summar(?:y|ise|ize)|what is|what are|generate|give me|write|create|make)\b/gi, ' ')
    .replace(/\b\d+\s*(?:mcqs?|saqs?|laqs?|questions?|quizzes|quiz)\b/gi, ' ')
    .replace(/\b(?:mcqs?|saqs?|laqs?|quiz|quizzes|practice questions?|question papers?|weekly tests?|pre-?boards?|board exams?|class tests?|learning paths?|prerequisites?)\b/gi, ' ')
    .replace(/\b(?:on|for|about|from|in|of|the|a|an)\s+/gi, ' ')
    .replace(/[?!.:,]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return t || question.trim()
}

function missingPrompt(grade, subject) {
  const bits = [];
  if (!grade) bits.push('the **grade** (7–12)');
  if (!subject) bits.push('the **subject** (e.g. Science, Mathematics)');
  return `I can look that up in NCERT. Please include ${bits.join(' and ')} — for example, “Explain photosynthesis for Grade 9 Science”.`;
}

function formatSearchHits(hits) {
  if (!hits.length) return 'I could not find that topic in the NCERT index.';
  const lines = hits.slice(0, 5).map((h, i) => {
    const title = h.topic || h.highlight || 'Topic';
    const where = [
      h.grade != null ? `Grade ${h.grade}` : null,
      h.subject,
      h.chapter != null ? `Ch. ${h.chapter}` : null,
    ]
      .filter(Boolean)
      .join(' · ');
    return `${i + 1}. **${title}**${where ? ` — ${where}` : ''}`;
  });
  return `Here’s what I found in NCERT:\n\n${lines.join('\n')}`;
}

function formatPath(path, topic, subject, grade) {
  const steps = Array.isArray(path) ? path : path?.topics || path?.path || [];
  if (!steps.length) return null;
  return `Learning path for **${topic}** (${subject}, Grade ${grade}):\n\n${steps
    .map((s, i) => `${i + 1}. ${s.topic || s.name || s}`)
    .join('\n')}`;
}

export async function runAcademicsPipeline({ question, conversationHistory = [] }) {
  const hello = greeting(question);
  if (hello) {
    return createPipelineResult({
      action: PIPELINE_ACTIONS.ANSWER,
      summary: hello,
      data: null,
      columns: [],
      rowCount: 0,
      meta: { surface: 'academics', path: 'greeting' },
    });
  }

  if (!isNcertConfigured()) {
    return createPipelineResult({
      action: PIPELINE_ACTIONS.ANSWER,
      summary:
        "You're in **Learn**, but this app is not pointed at a content server.\n\nAdd `NCERT_MCP_URL=http://127.0.0.1:8000` to `.env` and run ncert-mcp on your laptop. No new DeepSeek key is required.",
      data: null,
      columns: [],
      rowCount: 0,
      meta: { surface: 'academics', path: 'not_configured' },
    });
  }

  const cleaned = correctTypos(question)
  const prior = parseHistoryContext(conversationHistory)
  const hint = inferHint(cleaned)
  const followUp = isFollowUp(cleaned)

  let grade = parseGrade(cleaned) || prior.grade || hint?.grade || null
  let subject = parseSubject(cleaned) || prior.subject || hint?.subject || null
  const intent = parseIntent(cleaned)
  let topic = followUp
    ? prior.topic || hint?.topic || topicFromQuestion(cleaned, subject)
    : hint?.topic || topicFromQuestion(cleaned, subject) || prior.topic

  if (!subject) {
    return createPipelineResult({
      action: PIPELINE_ACTIONS.ASK_USER,
      summary: missingPrompt(grade, subject),
      data: null,
      columns: [],
      rowCount: 0,
      meta: { surface: 'academics', path: 'need_grade_subject' },
    });
  }

  try {
    if (intent === 'path') {
      try {
        const path = await getLearningPath({ grade, subject, topic });
        const text = formatPath(path, topic, subject, grade);
        if (text) {
          return createPipelineResult({
            action: PIPELINE_ACTIONS.ANSWER,
            summary: text,
            data: path,
            columns: [],
            rowCount: 0,
            meta: { surface: 'academics', path: 'learning_path' },
          });
        }
      } catch {
        // Fall through to search + DeepSeek.
      }
    }

    const raw = await searchContent({
      query: topic || cleaned,
      grade,
      subject,
      topK: 5,
    });
    let hits = normalizeHits(raw);

    if (intent === 'images' && hits[0]?.chapter != null && grade) {
      try {
        const chapter = await getChapter({
          grade: hits[0].grade || grade,
          subject: hits[0].subject || subject,
          chapter: hits[0].chapter,
        });
        const chapterText =
          chapter?.text || chapter?.content || chapter?.chapter_text || '';
        if (chapterText) {
          hits = [
            {
              ...hits[0],
              text: String(chapterText).slice(0, 6000),
              topic: hits[0].topic || topic,
            },
            ...hits.slice(1),
          ];
        }
      } catch {
        // Snippets are enough to say whether figures are mentioned.
      }
    }

    if (!hits.length) {
      return createPipelineResult({
        action: PIPELINE_ACTIONS.ANSWER,
        summary: `No NCERT excerpts matched **${topic}** for Grade ${grade} ${subject}. Try another topic or check that ncert-mcp has finished indexing.`,
        data: [],
        columns: [],
        rowCount: 0,
        meta: { surface: 'academics', path: 'search_empty' },
      });
    }

    if (!isDeepSeekConfigured()) {
      return createPipelineResult({
        action: PIPELINE_ACTIONS.ANSWER,
        summary: `${formatSearchHits(hits)}\n\nI can list sources, but \`DEEPSEEK_API_KEY\` is missing so I cannot write an explanation.`,
        data: hits,
        columns: ['Topic', 'Grade', 'Subject'],
        rowCount: hits.length,
        meta: { surface: 'academics', path: 'search_only' },
      });
    }

    const summary = await writeFromChunks({
      intent,
      question,
      topic,
      grade,
      subject,
      hits,
    });

    return createPipelineResult({
      action: PIPELINE_ACTIONS.ANSWER,
      summary,
      data: hits,
      columns: ['Topic', 'Grade', 'Subject'],
      rowCount: hits.length,
      meta: {
        surface: 'academics',
        path: `deepseek:${intent}`,
        ncert: ncertBaseUrl(),
      },
    });
  } catch (error) {
    return createPipelineResult({
      action: PIPELINE_ACTIONS.ANSWER,
      summary:
        error?.code === 'NCERT_NOT_CONFIGURED'
          ? 'Learn is not connected. Set `NCERT_MCP_URL=http://127.0.0.1:8000` and start ncert-mcp.'
          : `I couldn't reach the NCERT content server at \`${ncertBaseUrl()}\`. ${error?.message || ''}`.trim(),
      error: error?.message || 'Learn unavailable',
      data: null,
      columns: [],
      rowCount: 0,
      meta: { surface: 'academics', path: 'error' },
    });
  }
}
