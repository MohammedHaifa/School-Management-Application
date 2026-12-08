/**
 * Optional local stdio host only (Cursor/Claude Desktop have no HTTP cookie).
 *
 * The MCP catalog itself is tenant-agnostic. In the app, tenant comes from the
 * signed-in request (`POST /api/query-bot` and `POST /api/query-bot/mcp`).
 * Env is a stand-in for that request when there is no session.
 */

/**
 * @returns {import('../context.js').ZaiContext}
 */
export function buildLocalStdioContext() {
  if (process.env.NODE_ENV === 'production' && process.env.ZAI_MCP_STDIO_ALLOW_PROD !== '1') {
    throw new Error(
      'stdio MCP is local-dev only. Refusing to start when NODE_ENV=production (set ZAI_MCP_STDIO_ALLOW_PROD=1 to override).'
    );
  }

  const tenantId = String(process.env.ZAI_MCP_TENANT_ID || '').trim();
  if (!tenantId) {
    throw new Error(
      'ZAI_MCP_TENANT_ID is required. This is the school id for local lookups; the model cannot supply it.'
    );
  }

  const rawPerms = String(process.env.ZAI_MCP_PERMISSIONS || 'admin:super').trim();
  const permissions = rawPerms
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  return {
    userId: String(process.env.ZAI_MCP_USER_ID || 'local-stdio').trim(),
    tenantId,
    userType: 'tenant',
    email: null,
    roleIds: [],
    permVersion: 0,
    permissions,
    scopes: {
      teacherId: null,
      sectionIds: null,
      studentIds: null,
      unrestrictedStudents: true,
      unrestrictedSections: true,
    },
    academicYearId: process.env.ZAI_MCP_ACADEMIC_YEAR_ID || null,
    pipelineVersion: 2,
  };
}
