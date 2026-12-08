/**
 * Permission smoke for the in-process MCP server (no DB calls).
 *   node scripts/zai-mcp-smoke.mjs
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listTools, callTool, sanitizeToolArgs } from '../lib/backend/modules/query-bot/mcp/server.js';
import { recordPipelineMetrics, getMetricsSnapshot, resetMetrics } from '../lib/backend/modules/query-bot/metrics.js';
import { handleMcpRequest } from '../lib/backend/modules/query-bot/mcp/stdio-server.js';
import { buildLocalStdioContext } from '../lib/backend/modules/query-bot/mcp/local-context.js';

function assert(cond, msg) {
  if (!cond) {
    console.error('FAIL', msg);
    process.exitCode = 1;
  } else {
    console.log('ok ', msg);
  }
}

const company = { userType: 'company', tenantId: null, permissions: ['admin:super'] };
assert(listTools(company).length === 0, 'company sees no school tools');

const none = { userType: 'tenant', tenantId: 't1', permissions: [] };
assert(listTools(none).length === 0, 'no perms → no tools');

const studentsOnly = {
  userType: 'tenant',
  tenantId: 't1',
  permissions: ['students:read', 'query-bot:ask'],
};
const studentNames = listTools(studentsOnly).map((t) => t.name);
assert(studentNames.includes('students_in_section'), 'students:read sees roster tool');
assert(!studentNames.includes('pending_fees_for_student'), 'students:read hides fee tools');
assert(
  studentNames.every((n) => !String(n).toLowerCase().includes('prisma')),
  'tool names are not prisma'
);

const stripped = sanitizeToolArgs({
  tenantId: 'other-school',
  userId: 'attacker',
  permissions: ['admin:super'],
  roleIds: ['x'],
  userType: 'company',
  sectionName: 'A',
});
assert(
  stripped.sectionName === 'A' &&
    !stripped.tenantId &&
    !stripped.userId &&
    !stripped.permissions &&
    !stripped.roleIds &&
    !stripped.userType,
  'tool args cannot carry tenant or RBAC identity'
);

const denied = await callTool('pending_fees_for_student', studentsOnly, { studentId: 'x' });
assert(denied.ok === false, 'fee tool denied without fees:read');

const unknown = await callTool('drop_all_tables', studentsOnly, {});
assert(unknown.ok === false, 'unknown tool denied');

const admin = { userType: 'tenant', tenantId: 't1', permissions: ['admin:super'] };
const allNames = listTools(admin).map((t) => t.name).sort();
const expected = [
  'attendance_today_count',
  'count_students_by_grade',
  'exam_marks_for_student',
  'fee_payments_above_amount',
  'fees_this_month',
  'pending_fees_for_student',
  'pending_leave_requests',
  'section_attendance_on_date',
  'student_attendance_summary',
  'student_by_admission',
  'students_in_section',
  'teachers_for_section',
  'transport_assignments',
];
assert(allNames.join(',') === expected.join(','), `admin sees all 13 tools (${allNames.length})`);

const here = dirname(fileURLToPath(import.meta.url));
const liveFiles = [
  'lib/backend/modules/query-bot/orchestrator.js',
  'lib/backend/modules/query-bot/host/llm-loop.js',
  'lib/backend/modules/query-bot/mcp/server.js',
  'lib/backend/modules/query-bot/mcp/catalog.js',
];
for (const rel of liveFiles) {
  const src = readFileSync(join(here, '..', rel), 'utf8');
  assert(!src.includes("from './query-generator"), `${rel} has no static query-generator import`);
  assert(!src.includes("from './schema-context"), `${rel} has no static schema-context import`);
  assert(!src.includes('getSystemPrompt('), `${rel} does not dump schema prompt`);
  assert(!src.includes('isMcpEnabled'), `${rel} has no MCP fallback flag`);
  assert(!src.includes('generateQuery'), `${rel} does not generate Prisma`);
}

const removed = [
  'lib/backend/modules/query-bot/query-generator.js',
  'lib/backend/modules/query-bot/schema-context.js',
  'lib/backend/modules/query-bot/query-executor.js',
  'lib/backend/modules/query-bot/query-validator.js',
  'lib/backend/modules/query-bot/judge.js',
  'lib/backend/modules/query-bot/router.js',
  'lib/backend/modules/query-bot/domain-detect.js',
  'lib/backend/modules/query-bot/domain-map.js',
  'lib/backend/modules/query-bot/permissions-gate.js',
  'lib/backend/modules/query-bot/scope-inject.js',
  'lib/backend/modules/query-bot/response-formatter.js',
];
for (const rel of removed) {
  assert(!existsSync(join(here, '..', rel)), `${rel} is deleted`);
}

resetMetrics();
recordPipelineMetrics({ action: 'answer', toolName: 'students_in_section', path: 'mcp>entity>mcp:tool:students_in_section', rowCount: 3 });
recordPipelineMetrics({ action: 'ask_user', path: 'mcp>entity>mcp:clarify', rowCount: 2 });
recordPipelineMetrics({ action: 'deny', path: 'mcp>entity>mcp:deny', denyReason: 'mcp_deny' });
const snap = getMetricsSnapshot();
assert(snap.mcpTool === 1 && snap.tool === 1, 'metrics count mcp tool');
assert(snap.mcpClarify === 1 && snap.clarify === 1, 'metrics count mcp clarify');
assert(snap.mcpDeny === 1 && snap.deny === 1, 'metrics count mcp deny');
assert(snap.freeForm === 0, 'metrics freeForm stays 0 on MCP path');

const listed = await handleMcpRequest(admin, { jsonrpc: '2.0', id: 1, method: 'tools/list' });
assert(listed.result.tools.length === 13, 'stdio tools/list returns 13 tools');
assert(
  listed.result.tools.every((t) => t.inputSchema && t.name),
  'stdio tools have name + schema'
);

const init = await handleMcpRequest(admin, { jsonrpc: '2.0', id: 0, method: 'initialize', params: {} });
assert(init.result.serverInfo.name === 'zai-school-data', 'stdio initialize handshake');

const prevProd = process.env.NODE_ENV;
const prevTenant = process.env.ZAI_MCP_TENANT_ID;
process.env.NODE_ENV = 'production';
delete process.env.ZAI_MCP_STDIO_ALLOW_PROD;
delete process.env.ZAI_MCP_TENANT_ID;
let refused = false;
try {
  buildLocalStdioContext();
} catch {
  refused = true;
}
process.env.NODE_ENV = prevProd;
if (prevTenant) process.env.ZAI_MCP_TENANT_ID = prevTenant;
assert(refused, 'stdio refuses production without override');

if (process.exitCode) {
  console.error('zai-mcp smoke failed');
  process.exit(1);
}
console.log('zai-mcp smoke passed');
