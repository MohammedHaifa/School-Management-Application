/**
 * In-process MCP client — same event loop as the Next query-bot.
 */

import { listTools as serverListTools, callTool as serverCallTool } from '../mcp/server.js';

export function createMcpClient() {
  return {
    /**
     * @param {import('../context.js').ZaiContext} ctx
     */
    listTools(ctx) {
      return serverListTools(ctx);
    },

    /**
     * @param {string} name
     * @param {import('../context.js').ZaiContext} ctx
     * @param {Record<string, unknown>} [args]
     */
    callTool(name, ctx, args) {
      return serverCallTool(name, ctx, args);
    },
  };
}

export const mcpClient = createMcpClient();
