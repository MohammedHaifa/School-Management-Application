# ZAI MCP redesign

Status: shipped on `main` (PR #93). The text-to-Prisma generator and `ZAI_MCP=false` / `ZAI_PIPELINE_V2` fallbacks were removed. Chat always uses allow-listed MCP tools.

## Why change

Today ZAI is a **multi-step text-to-Prisma** pipeline:

```text
question
  → greeting?
  → entity resolve (students/sections/…)
  → hybrid router (regex tools OR LLM)
  → tool execute  OR  free-form:
        LLM reads sliced Prisma schema
        → invents { model, operation, args }
        → validator (tenant / domain / scope)
        → prisma[model][operation](args)
        → judge / retry (regenerate Prisma)
        → LLM summary
```

That free-form path is the reliability problem:

- The model invents queries against a large schema.
- Validation is after the fact; retries re-invent SQL/Prisma.
- New domains mean more schema in the prompt, not more product tools.
- Security depends on a sanitizer catching a generated query, not on a closed tool list.

The existing **tool catalog** (13 fixed tools in `tools/registry.js`) is the right idea. MCP makes that catalog the **only** way the model can touch data.

## Target shape

```text
Browser (existing /zai UI)
  → POST /api/query-bot   (auth, chat persistence, company block)
      → ZAI host (orchestrator)
          → MCP client
              → school-data MCP server
                  → tool implementations (Prisma, already scoped)
      → answer | ask_user | deny
```

| Layer | Owns |
|---|---|
| **UI** | Unchanged chat, tables, disambiguation |
| **Next route** | Cookie/JWT, `query-bot:ask`, company forbid, chat save |
| **Host** | Turn loop: expose allowed MCP tools to the LLM, run tool calls, summarize |
| **MCP server** | Tool schemas + execute. No SQL generation. |
| **Tool impl** | Same Prisma as today. Inject `tenantId` + RBAC + scope in **code**. |

The LLM never sees the Prisma schema and never produces a query object.

**MCP is not a per-tenant process.** The catalog is the same for every school. On each call the **host** injects context:

| Host | Where tenant comes from |
|---|---|
| In-app ZAI (`POST /api/query-bot`) | JWT / httpOnly cookie on that request |
| HTTP MCP (`POST /api/query-bot/mcp`) | Same cookie — `tools/list` and `tools/call` |
| Local stdio (`pnpm zai:mcp`) | No HTTP request, so `ZAI_MCP_TENANT_ID` stands in for a session |

Tool arguments must never include `tenantId`. The model cannot choose the school.

## MCP in this repo (not a Python sidecar)

Keep one Node process (Next already runs the bot). A separate Python MCP (like `ncert-mcp`) does not help school **data** — our source of truth is Prisma + JWT.

```text
lib/backend/modules/query-bot/
  mcp/
    server.js          # MCP tool list + call
    tools/*.js         # one file per tool, JSON Schema + execute
    catalog.js         # permission-filtered tool list for this user
  host/
    mcp-client.js      # in-process client (same event loop)
    llm-loop.js        # DeepSeek (or other) native tool calling
  orchestrator.js      # greeting → entity hint → host loop
```

**In-process MCP** for v1 (host imports `server.callTool`). Same contracts as MCP (`tools/list`, `tools/call`) so we can later expose stdio/HTTP if Cursor/Claude need it.

Do **not** start with a remote MCP HTTP server. Auth and tenant context are request-scoped; a separate process only adds hops.

## Tool contract

Each tool is a closed function, not a query builder:

```text
name: students_in_section
description: List students in a grade/section for this school
inputSchema: { sectionId?: string, sectionName?: string, gradeName?: string }
requiredPermissions: [students:read]
execute(ctx, args) → { rows, columns, summaryHint }
```

Rules:

1. **Allow-list only.** If no tool fits, ask a clarifying question or say you cannot answer. No free-form Prisma fallback in the experiment.
2. **Context is host-injected.** `tenantId`, `userId`, permissions, scopes never come from the model.
3. **Re-check RBAC inside `execute`.** Same gates as `permissions-gate.js` / `scope-inject.js`.
4. **Read-only.** No create/update/delete tools in this experiment.
5. **Entity resolve stays in code** (typos, “which Rahul?”) before or inside tools — not in the LLM inventing IDs.

Start by wrapping the current 13 tools:

`students_in_section`, `student_by_admission`, `count_students_by_grade`, `attendance_today_count`, `student_attendance_summary`, `section_attendance_on_date`, `fee_payments_above_amount`, `pending_fees_for_student`, `fees_this_month`, `teachers_for_section`, `exam_marks_for_student`, `pending_leave_requests`, `transport_assignments`.

Add tools only when a real question fails (e.g. `students_absent_today`, `fee_due_for_section`).

## LLM host loop

Replace `query-generator.js` + schema prompt with native tool calling (DeepSeek already speaks OpenAI tools):

```text
1. Filter MCP tools by this user's permissions
2. Send: system (product rules, no schema) + history + question + tools[]
3. If assistant.tool_calls → MCP callTool (with ctx) → append tool result → step 2
4. Bound the loop (e.g. max 4 tool rounds)
5. Final text + last tabular payload → existing formatter / UI
```

System prompt becomes short: what ZAI is, when to ask vs call a tool, never guess IDs. **No Prisma models.**

Keep:

- Greetings
- Disambiguation (`ask_user` + pending state)
- Company users blocked
- Chat persistence
- Result tables in the existing UI

Dropped:

- `schema-context.js`, `query-generator.js`, `query-executor.js`, `query-validator.js`
- Judge retries that regenerate queries
- Hybrid router / domain schema slicing
- `ZAI_MCP` and `ZAI_PIPELINE_V2` flags

## Security (non-negotiable)

Same product rules as #13 / #11:

- Company JWT → 403, no school MCP tools
- Every tool query includes `tenantId` from JWT, never from the model
- Scope (section/student/…) applied in execute
- Tool missing permission → omit from the tool list **and** deny if called
- Log tool name + timings, not row dumps

## GitHub tracking

| Item | Issue |
|---|---|
| **Epic** | [#87](https://github.com/yaseen-ui/school-management-application/issues/87) |
| M0 server + client | [#91](https://github.com/yaseen-ui/school-management-application/issues/91) |
| M1 host loop | [#88](https://github.com/yaseen-ui/school-management-application/issues/88) |
| M2 all 13 tools | [#89](https://github.com/yaseen-ui/school-management-application/issues/89) |
| M3 remove query-gen | [#92](https://github.com/yaseen-ui/school-management-application/issues/92) |
| M4 optional stdio | [#90](https://github.com/yaseen-ui/school-management-application/issues/90) |

## Phases on this branch

| Phase | Outcome | Issue |
|---|---|---|
| **M0** | MCP server + in-process client. `tools/list` and `tools/call` for 2–3 tools. No UI change. | #91 |
| **M1** | Host loop uses MCP tools only. Flag `ZAI_MCP=true` on this branch (can default on here). Free-form Prisma off when flag on. | #88 |
| **M2** | Port all 13 tools to MCP schemas. Entity resolve + clarify still work. | #89 |
| **M3** | Remove dead schema-prompt / query-gen from the MCP path. Metrics: tool vs clarify vs deny. | #92 |
| **M4** | Optional: stdio MCP for local agents. Only after in-app chat is good. | #90 |

Do not merge to `main` until M2 answers the same smoke questions as `docs/zai-reliability-epic.md` (students in section, fee due, attendance today, exam marks) **without** inventing Prisma.

### Implemented on this branch

- `lib/backend/modules/query-bot/mcp/` — catalog (13 tools), `listTools` / `callTool`, name→id resolve
- `host/mcp-client.js` + `host/llm-loop.js` — in-process client; DeepSeek tools or rules fallback
- MCP is the only chat path. There is no Prisma-generation fallback.
- M2: all 13 tools; ambiguous student names return “which one?” (pending pick).
- M3: live path never imports query-gen / schema prompt (those files are deleted). Metrics: `mcpTool` / `mcpClarify` / `mcpDeny`.
- Smoke: `node scripts/zai-mcp-smoke.mjs` (or `pnpm test:zai-mcp`)
- M4: local stdio MCP — `ZAI_MCP_TENANT_ID=<school-uuid> pnpm zai:mcp`
- Hardening: chat and `POST /api/query-bot/mcp` share `http-auth.ts` (JWT tenant). Tool args cannot carry tenant/RBAC identity.

## HTTP MCP (same school session)

Logged-in staff on the school host:

```bash
curl -s -X POST https://<school-host>/api/query-bot/mcp \
  -H 'Content-Type: application/json' \
  --cookie 'auth_token=...' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

`tools/call` uses the same body shape. Tenant and permissions are taken from the cookie, not from `params.arguments`.

## Local stdio MCP (M4)

Only for Cursor / Claude Desktop, which spawn a process and **have no cookie**. That is the one place env is used. The in-app bot does not read `ZAI_MCP_TENANT_ID`.

```bash
# required
export ZAI_MCP_TENANT_ID="<tenant uuid from the database>"
# optional — default is admin:super
export ZAI_MCP_PERMISSIONS="students:read,attendance:read,fees:read,query-bot:ask"

pnpm zai:mcp
```

Claude Desktop / Cursor `mcpServers` entry:

```json
{
  "mcpServers": {
    "zai-school": {
      "command": "node",
      "args": ["/absolute/path/to/school-management-application/scripts/zai-mcp-stdio.mjs"],
      "env": {
        "ZAI_MCP_TENANT_ID": "<tenant uuid>",
        "ZAI_MCP_PERMISSIONS": "admin:super"
      }
    }
  }
}
```

Refuses to start when `NODE_ENV=production` unless `ZAI_MCP_STDIO_ALLOW_PROD=1`. Logs go to stderr so they do not break the MCP stream.

## What we are not doing

- Replacing the chat UI
- Vector search over the database
- Letting the model write SQL or Prisma
- Teaching ZAI NCERT content (`ncert-mcp` is a later, separate content MCP)
- Company-user school workspace

## Files likely to change (later, this branch only)

- Add: `lib/backend/modules/query-bot/mcp/**`, `host/llm-loop.js`
- Change: `orchestrator.js`, `app/api/query-bot/route.ts` (thin)
- Quarantine from live path: `query-generator.js`, `schema-context.js`, free-form in orchestrator
- Reuse: `tools/implementations.js`, `context.js`, `entity-resolver.js`, `permissions-gate.js`, UI

## Success criteria

- “Students in section A” → `students_in_section` → same table UI
- “Rahul’s pending fees” → resolve / ask which Rahul → `pending_fees_for_student`
- No tool → clarify or polite deny, **not** a generated `prisma.student.findMany`
- Teacher without `fees:read` never sees fee tools
- Company login still cannot open ZAI school data
