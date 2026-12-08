/**
 * JSON-RPC MCP over stdio (Content-Length or newline JSON).
 * Local agents only. Context is process env, never tool arguments.
 */

import { listTools, callTool, sanitizeToolArgs } from './server.js';

const PROTOCOL_VERSION = '2024-11-05';

export function writeMcpMessage(stream, message) {
  const json = JSON.stringify(message);
  const header = `Content-Length: ${Buffer.byteLength(json, 'utf8')}\r\n\r\n`;
  stream.write(header + json);
}

/**
 * Parse stdin into JSON-RPC messages (LSP-style headers or NDJSON).
 * @param {NodeJS.ReadableStream} stdin
 */
export async function* readMcpMessages(stdin) {
  let buf = Buffer.alloc(0);
  for await (const chunk of stdin) {
    buf = Buffer.concat([buf, Buffer.from(chunk)]);
    while (buf.length) {
      const headerEnd = buf.indexOf('\r\n\r\n');
      if (headerEnd !== -1) {
        const header = buf.slice(0, headerEnd).toString('utf8');
        const match = header.match(/Content-Length:\s*(\d+)/i);
        if (!match) {
          buf = buf.slice(headerEnd + 4);
          continue;
        }
        const len = Number(match[1]);
        const start = headerEnd + 4;
        if (buf.length < start + len) break;
        const body = buf.slice(start, start + len).toString('utf8');
        buf = buf.slice(start + len);
        yield JSON.parse(body);
        continue;
      }

      const nl = buf.indexOf('\n');
      if (nl === -1) break;
      const line = buf.slice(0, nl).toString('utf8').replace(/\r$/, '').trim();
      buf = buf.slice(nl + 1);
      if (!line || line[0] !== '{') continue;
      yield JSON.parse(line);
    }
  }
}

/**
 * @param {import('../context.js').ZaiContext} ctx
 * @param {object} message
 */
export async function handleMcpRequest(ctx, message) {
  const { id, method, params } = message || {};
  if (!method) return null;

  if (method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: { name: 'zai-school-data', version: '0.1.0' },
        instructions:
          'School operations lookups for one local tenant. Do not pass tenantId; the host already bound the school.',
      },
    };
  }

  if (method === 'notifications/initialized' || method === 'initialized') {
    return null;
  }

  if (method === 'ping') {
    return { jsonrpc: '2.0', id, result: {} };
  }

  if (method === 'tools/list') {
    const tools = listTools(ctx).map((t) => ({
      name: t.name,
      description: t.description,
      inputSchema: t.inputSchema || { type: 'object', properties: {} },
    }));
    return { jsonrpc: '2.0', id, result: { tools } };
  }

  if (method === 'tools/call') {
    const name = params?.name;
    const args = sanitizeToolArgs(params?.arguments);

    const result = await callTool(name, ctx, args);
    return {
      jsonrpc: '2.0',
      id,
      result: {
        content: [{ type: 'text', text: JSON.stringify(result) }],
        isError: result?.ok === false,
      },
    };
  }

  return {
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Method not found: ${method}` },
  };
}

export async function serveMcpStdio(ctx, { stdin = process.stdin, stdout = process.stdout, stderr = process.stderr } = {}) {
  stderr.write(
    `[zai-mcp-stdio] ready tenant=${ctx.tenantId} tools=${listTools(ctx).length} (local-dev)\n`
  );

  for await (const message of readMcpMessages(stdin)) {
    try {
      const response = await handleMcpRequest(ctx, message);
      if (response && message?.id !== undefined) {
        writeMcpMessage(stdout, response);
      }
    } catch (err) {
      if (message?.id !== undefined) {
        writeMcpMessage(stdout, {
          jsonrpc: '2.0',
          id: message.id,
          error: { code: -32000, message: err?.message || 'Internal error' },
        });
      } else {
        stderr.write(`[zai-mcp-stdio] ${err?.message || err}\n`);
      }
    }
  }
}
