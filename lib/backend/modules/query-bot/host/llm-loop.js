/**
 * MCP host loop: model may only call allow-listed tools.
 * No Prisma schema. No generated queries.
 */

import { mcpClient } from './mcp-client.js';
import { matchTool } from '../tools/match.js';
import { sanitizeConversationHistory } from '../history.js';

const DEEPSEEK_BASE_URL = process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com/v1';
const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY || '';
const DEEPSEEK_MODEL = process.env.DEEPSEEK_MODEL || 'deepseek-chat';
const MAX_TOOL_ROUNDS = 4;

const SYSTEM_PROMPT = `You are ZAI, an assistant for school operations (students, attendance, fees, exams, staff, transport).

You may only use the provided tools to look up data.
Never invent student IDs, section IDs, admission numbers, or counts.
If a tool needs a section or student and you have a name but no id, pass the name fields.
If the known-ids hint includes an id, use that id in the matching field only: section ids → sectionId, grade/class ids → gradeId, student ids → studentId.
Never pass a grade or class id as sectionId. For “Class 6” / “Grade 6” without a section letter, omit sectionId and pass gradeId or gradeName.
If exam_marks_for_student returns topics or topicBreakdown, list those topic scores under each subject. Do not stop at the subject total.
If no tool can answer, ask one short clarifying question or say you cannot look that up.
Do not claim you ran a database query. Do not invent tables or SQL.`;

const PARENT_SYSTEM_PROMPT = `You are ZAI for a parent. You may only talk about this parent's linked children — never other students or school-wide rosters.

If a child is already selected (known-ids includes studentId), use that studentId on every lookup.
If several children are linked and none is selected, ask the parent which child they mean.
You may look up that child's attendance, fees, results, timetable-related facts, and leave.
Never invent marks, balances, or attendance.
If no tool can answer, ask one short clarifying question.`;

/**
 * @param {Record<string, import('../types.js').EntityMatch>} resolved
 */
export function mergeResolvedArgs(args, resolved = {}) {
  const next = { ...(args || {}) };
  if (!next.sectionId && resolved.section?.id) next.sectionId = resolved.section.id;
  if (!next.studentId && resolved.student?.id) next.studentId = resolved.student.id;
  if (!next.gradeId && resolved.grade?.id) next.gradeId = resolved.grade.id;
  if (!next.teacherId && resolved.teacher?.id) next.teacherId = resolved.teacher.id;
  if (!next.admissionNumber && resolved.student?.meta?.admissionNumber) {
    next.admissionNumber = resolved.student.meta.admissionNumber;
  }
  if (!next.studentName && resolved.student?.label) {
    next.studentName = resolved.student.label;
  }
  return next;
}

function knownIdsHint(resolved = {}) {
  const parts = [];
  if (resolved.section?.id) {
    parts.push(`sectionId ${resolved.section.label || ''} → ${resolved.section.id}`.trim());
  }
  if (resolved.student?.id) {
    parts.push(`studentId ${resolved.student.label || ''} → ${resolved.student.id}`.trim());
  }
  if (resolved.grade?.id) {
    parts.push(`gradeId ${resolved.grade.label || ''} → ${resolved.grade.id} (not a sectionId)`.trim());
  }
  if (resolved.teacher?.id) {
    parts.push(`teacher ${resolved.teacher.label || ''} → ${resolved.teacher.id}`.trim());
  }
  if (!parts.length) return '';
  return `Known ids from this school (use these, do not invent others): ${parts.join('; ')}.`;
}

function toOpenAiTools(mcpTools) {
  return mcpTools.map((t) => ({
    type: 'function',
    function: {
      name: t.name,
      description: t.description,
      parameters: t.inputSchema || { type: 'object', properties: {} },
    },
  }));
}

function parseToolArgs(raw) {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

/**
 * Rule-based tool pick when no LLM key (still MCP execute, never Prisma-gen).
 */
async function runRulesFallback({ question, context, resolvedEntities }) {
  const match = matchTool(context, question, resolvedEntities);
  if (!match?.tool) {
    return {
      kind: 'clarify',
      summary:
        "I can look up students, attendance, fees, exams, staff, leave, or transport. Try something like “students in section A” or “today's attendance”.",
      toolName: null,
      toolResult: null,
    };
  }
  if (!match.slotsReady) {
    return {
      kind: 'clarify',
      summary:
        match.tool.id.includes('student')
          ? 'Which student should I look up? Give a name or admission number.'
          : match.tool.id.includes('section')
            ? 'Which section should I use? For example: section A.'
            : 'I need a bit more detail to run that lookup.',
      toolName: match.tool.id,
      toolResult: null,
    };
  }
  const args = mergeResolvedArgs(match.slots, resolvedEntities);
  const toolResult = await mcpClient.callTool(match.tool.id, context, args);
  if (toolResult?.askUser) {
    return {
      kind: 'clarify',
      summary: toolResult.summary,
      toolName: match.tool.id,
      toolResult,
    };
  }
  return {
    kind: toolResult?.ok ? 'tool' : 'tool_fail',
    summary: toolResult?.summary || 'That lookup could not be completed.',
    toolName: match.tool.id,
    toolResult,
  };
}

async function deepSeekChat({ messages, tools }) {
  const response = await fetch(`${DEEPSEEK_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${DEEPSEEK_API_KEY}`,
    },
    body: JSON.stringify({
      model: DEEPSEEK_MODEL,
      messages,
      tools,
      tool_choice: 'auto',
      temperature: 0.1,
      max_tokens: 1200,
    }),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`LLM error ${response.status}: ${text.slice(0, 200)}`);
  }
  const json = await response.json();
  return json.choices?.[0]?.message || {};
}

/**
 * @returns {Promise<{
 *   kind: 'tool'|'tool_fail'|'clarify'|'deny',
 *   summary: string,
 *   toolName: string|null,
 *   toolResult: object|null,
 *   rounds?: number,
 * }>}
 */
export async function runMcpHostLoop({
  question,
  conversationHistory = [],
  context,
  resolvedEntities = {},
}) {
  const tools = mcpClient.listTools(context);
  if (!tools.length) {
    return {
      kind: 'deny',
      summary:
        "You don't have access to school lookups with this account, or no school is bound to the session.",
      toolName: null,
      toolResult: null,
    };
  }

  if (!DEEPSEEK_API_KEY) {
    return runRulesFallback({ question, context, resolvedEntities });
  }

  const hint = knownIdsHint(resolvedEntities);
  const history = sanitizeConversationHistory(conversationHistory, {
    maxMessages: 8,
    maxChars: 400,
  });
  const isParentAudience = (context.permissions || []).includes('parent-portal:access');
  const basePrompt = isParentAudience ? PARENT_SYSTEM_PROMPT : SYSTEM_PROMPT;
  const scopedHint =
    !context.scopes?.unrestrictedStudents && context.scopes?.studentIds?.length === 1
      ? `${hint ? `${hint}\n` : ''}Use studentId ${context.scopes.studentIds[0]} for this parent's selected child.`
      : hint;

  /** @type {Array<{role: string, content?: string, tool_calls?: any, tool_call_id?: string, name?: string}>} */
  const messages = [
    { role: 'system', content: scopedHint ? `${basePrompt}\n\n${scopedHint}` : basePrompt },
    ...history,
    { role: 'user', content: question },
  ];

  const oaTools = toOpenAiTools(tools);
  let lastToolResult = null;
  let lastToolName = null;

  for (let round = 1; round <= MAX_TOOL_ROUNDS; round += 1) {
    const assistant = await deepSeekChat({ messages, tools: oaTools });
    const calls = assistant.tool_calls || [];

    if (!calls.length) {
      const text = (assistant.content || '').trim();
      if (lastToolResult?.ok) {
        return {
          kind: 'tool',
          summary: text || lastToolResult.summary,
          toolName: lastToolName,
          toolResult: lastToolResult,
          rounds: round,
        };
      }
      return {
        kind: 'clarify',
        summary:
          text ||
          'I can look up students, attendance, fees, exams, staff, leave, or transport. What should I check?',
        toolName: lastToolName,
        toolResult: lastToolResult,
        rounds: round,
      };
    }

    messages.push({
      role: 'assistant',
      content: assistant.content || null,
      tool_calls: calls,
    });

    for (const call of calls) {
      const name = call.function?.name || call.name;
      const args = mergeResolvedArgs(parseToolArgs(call.function?.arguments), resolvedEntities);
      const toolResult = await mcpClient.callTool(name, context, args);
      lastToolResult = toolResult;
      lastToolName = name;
      if (toolResult?.askUser) {
        return {
          kind: 'clarify',
          summary: toolResult.summary,
          toolName: name,
          toolResult,
          rounds: round,
        };
      }
      messages.push({
        role: 'tool',
        tool_call_id: call.id,
        name,
        content: JSON.stringify({
          ok: !!toolResult?.ok,
          summary: toolResult?.summary || '',
          rowCount: toolResult?.rowCount ?? 0,
          columns: toolResult?.columns || [],
          data: Array.isArray(toolResult?.data) ? toolResult.data.slice(0, 25) : toolResult?.data,
        }),
      });
    }
  }

  if (lastToolResult?.ok) {
    return {
      kind: 'tool',
      summary: lastToolResult.summary,
      toolName: lastToolName,
      toolResult: lastToolResult,
      rounds: MAX_TOOL_ROUNDS,
    };
  }

  return {
    kind: 'clarify',
    summary: lastToolResult?.summary || 'I could not finish that lookup. Try a simpler question.',
    toolName: lastToolName,
    toolResult: lastToolResult,
    rounds: MAX_TOOL_ROUNDS,
  };
}
