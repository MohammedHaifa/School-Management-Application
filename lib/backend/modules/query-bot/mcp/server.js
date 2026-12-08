/**
 * In-process school-data MCP server.
 * listTools / callTool — same contract as MCP tools/list + tools/call.
 */

import { hasAnyPermission, hasPermission } from '../../../rbac/engine.js';
import { MCP_TOOLS, getMcpTool } from './catalog.js';
import { toolFail } from '../tools/helpers.js';
import { findModuleByZaiTool } from '../../../../modules/product-modules.js';

function permSet(permissions) {
  if (!permissions) return new Set();
  if (permissions instanceof Set) return permissions;
  return new Set(permissions);
}

function canRunTool(ctx, tool) {
  if (ctx?.userType === 'company' || !ctx?.tenantId) return false;
  const productModule = findModuleByZaiTool(tool.name);
  if (productModule) {
    const enabled = ctx.enabledModules;
    if (Array.isArray(enabled) && !enabled.includes(productModule.key)) return false;
  }
  const perms = permSet(ctx.permissions);
  if (hasPermission(perms, 'admin:super')) return true;
  return hasAnyPermission(perms, tool.requiredPermissions || []);
}

/**
 * Tools this user may see (permission + tenant). Never includes Prisma schema.
 * @param {import('../context.js').ZaiContext} ctx
 */
export function listTools(ctx) {
  if (!ctx || ctx.userType === 'company' || !ctx.tenantId) return [];

  return MCP_TOOLS.filter((tool) => canRunTool(ctx, tool)).map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema || { type: 'object', properties: {} },
  }));
}

/**
 * Execute a tool. Context is host-injected; args come from the model.
 * @param {string} name
 * @param {import('../context.js').ZaiContext} ctx
 * @param {Record<string, unknown>} [args]
 */
export async function callTool(name, ctx, args = {}) {
  if (!ctx || ctx.userType === 'company') {
    return toolFail('Company users cannot look up school data.');
  }
  if (!ctx.tenantId) {
    return toolFail('No school is bound to this session.');
  }

  const tool = getMcpTool(name);
  if (!tool) {
    return toolFail(`Unknown lookup "${name}".`);
  }
  if (!canRunTool(ctx, tool)) {
    return toolFail("You don't have access to that information with your current role.");
  }

  const cleanArgs = sanitizeToolArgs(args);
  return tool.execute(ctx, cleanArgs);
}

/** Drop identity fields the model must not control. */
export function sanitizeToolArgs(args) {
  const clean = args && typeof args === 'object' && !Array.isArray(args) ? { ...args } : {};
  delete clean.tenantId;
  delete clean.userId;
  delete clean.permissions;
  delete clean.roleIds;
  delete clean.userType;
  return clean;
}

export { MCP_TOOLS };
