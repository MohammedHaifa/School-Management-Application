#!/usr/bin/env node
/**
 * Local-dev MCP stdio server for ZAI school tools.
 *
 *   ZAI_MCP_TENANT_ID=<school-uuid> node scripts/zai-mcp-stdio.mjs
 *
 * Optional:
 *   ZAI_MCP_USER_ID
 *   ZAI_MCP_PERMISSIONS=students:read,attendance:read   (default admin:super)
 *   ZAI_MCP_ACADEMIC_YEAR_ID
 *
 * Never pass tenantId in tool arguments. stdout is the MCP stream — logs go to stderr.
 */
import { config as loadEnv } from 'dotenv';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
loadEnv({ path: resolve(root, '.env') });

const { buildLocalStdioContext } = await import(
  '../lib/backend/modules/query-bot/mcp/local-context.js'
);
const { serveMcpStdio } = await import('../lib/backend/modules/query-bot/mcp/stdio-server.js');

try {
  const ctx = buildLocalStdioContext();
  await serveMcpStdio(ctx);
} catch (err) {
  process.stderr.write(`[zai-mcp-stdio] ${err?.message || err}\n`);
  process.exit(1);
}
