/**
 * DeepSeek write-up for Academics — same key as school ZAI.
 * Never invents NCERT facts beyond the retrieved chunks.
 */

const DEEPSEEK_BASE_URL = process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com/v1';
const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY || '';
const DEEPSEEK_MODEL = process.env.DEEPSEEK_MODEL || 'deepseek-chat';

export function isDeepSeekConfigured() {
  return Boolean(DEEPSEEK_API_KEY);
}

function chunkBlock(hits) {
  return hits
    .map((h, i) => {
      const where = [
        h.grade != null ? `Grade ${h.grade}` : null,
        h.subject,
        h.chapter != null ? `Chapter ${h.chapter}` : null,
        h.topic,
      ]
        .filter(Boolean)
        .join(' · ');
      const body = String(h.text || h.highlight || '').slice(0, 900);
      return `SOURCE ${i + 1}${where ? ` (${where})` : ''}:\n${body}`;
    })
    .join('\n\n');
}

function systemFor(intent) {
  const base =
    'You are ZAI Learn. Teach from NCERT/CBSE using ONLY the provided textbook excerpts. ' +
    'If the excerpts are not enough, say so and ask a narrower question. ' +
    'Do not invent page numbers, marks, or facts that are not in the excerpts. ' +
    'Write clear Markdown for a school teacher or student.';

  if (intent === 'question') {
    return `${base} Write 5 practice questions (mix of MCQ and short answer) with answers, grounded in the excerpts. Tag each with Bloom's level when you can.`;
  }
  if (intent === 'paper') {
    return `${base} Draft a short weekly-test outline (about 20 marks) from the excerpts: section A MCQs, section B short answers. Include a brief answer key.`;
  }
  if (intent === 'path') {
    return `${base} List a prerequisite learning path (numbered topics) a student should cover before this topic, using only the excerpts.`;
  }
  if (intent === 'images') {
    return (
      `${base} The student asked whether the NCERT textbook has images/figures for this topic. ` +
      'From the excerpts, list every figure/diagram/activity that is mentioned (Figure 2.1, Activity 1.2, etc.) and briefly say what each shows. ' +
      'Be explicit that you cannot display the printed picture here — only describe what the book refers to. ' +
      'If the excerpts do not mention any figure, say so.'
    )
  }
  return `${base} Explain the topic in NCERT style for the given grade. Use short headings, one worked example if the excerpts support it, and a 3-bullet recap.`;
}

export async function writeFromChunks({
  intent,
  question,
  topic,
  grade,
  subject,
  hits,
}) {
  if (!DEEPSEEK_API_KEY) {
    const err = new Error('DEEPSEEK_API_KEY is not set.');
    err.code = 'DEEPSEEK_MISSING';
    throw err;
  }
  if (!hits.length) {
    return 'I could not find matching NCERT excerpts for that topic.';
  }

  const user = [
    grade != null ? `Grade: ${grade}` : null,
    subject ? `Subject: ${subject}` : null,
    topic ? `Topic: ${topic}` : null,
    `Teacher question: ${question}`,
    '',
    'Textbook excerpts:',
    chunkBlock(hits),
  ]
    .filter(Boolean)
    .join('\n');

  const response = await fetch(`${DEEPSEEK_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${DEEPSEEK_API_KEY}`,
    },
    body: JSON.stringify({
      model: DEEPSEEK_MODEL,
      messages: [
        { role: 'system', content: systemFor(intent) },
        { role: 'user', content: user },
      ],
      temperature: 0.2,
      max_tokens: 1400,
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    const err = new Error(`DeepSeek error ${response.status}: ${text.slice(0, 180)}`);
    err.code = 'DEEPSEEK_UPSTREAM';
    throw err;
  }

  const json = await response.json();
  const text = (json.choices?.[0]?.message?.content || '').trim();
  return text || 'I retrieved the chapter excerpts but could not draft a reply.';
}
