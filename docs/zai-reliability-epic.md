# Epic: ZAI Reliability — Tool-First Assistant

> **Superseded.** The text-to-Prisma fallback described here was removed. ZAI now only uses allow-listed MCP tools (see `docs/zai-mcp-redesign.md` and PR #93). This document is historical.

## Goal

Replace single-shot “natural language → invent Prisma query” with a **tool-first, multi-step assistant** that:

1. Routes the question (tool / free-form / clarify / greeting)
2. Resolves entities against live tenant data (fix typos, pick correct student)
3. Prefers **fixed, permission-checked tools** for common school questions
4. Falls back to free-form Prisma only when needed (sliced schema + bounded retry)
5. Judges results before answering (answer / ask user / retry once)
6. Enforces **RBAC + tenant + scope in code on every execute and retry**

AI is used for routing, judgment, and summaries. **Code owns security, execution, and entity matching.**

---

## Out of scope (for this epic)

- Full intent-workflow engine for every possible question
- Vector DB / RAG over the entire Prisma schema dump
- Write operations via the bot (create/update/delete)
- Company-user school workspace for ZAI (already forbidden)

---

## Architecture (target)

```
User question
  → Gate 0: query-bot:ask + tenant
  → AI #1 Router (allowed tools only)
  → Code: entity resolve (scoped)
  → ambiguous? → ask user
  → Gate 1–2: domain permission + scope
  → Tool execute OR free-form Prisma (validate + execute)
  → AI #2 Result judge → answer | ask_user | retry (max 1–2)
  → Retry: re-run gates + execute
  → Summarize + return
```

Current code base:

| Piece | Path |
|--------|------|
| API orchestration | `app/api/query-bot/route.ts` |
| Schema prompt | `lib/backend/modules/query-bot/schema-context.js` |
| Query gen | `lib/backend/modules/query-bot/query-generator.js` |
| Validate / tenant | `lib/backend/modules/query-bot/query-validator.js` |
| Execute | `lib/backend/modules/query-bot/query-executor.js` |
| Format / summary | `lib/backend/modules/query-bot/response-formatter.js` |
| UI | `app/(dashboard)/zai/*`, `hooks/use-zai-chat.ts` |

---

## GitHub tracking

| Item | Issue |
|------|-------|
| **Epic** | [#70](https://github.com/yaseen-ui/school-management-application/issues/70) |
| Phase 0 Foundations | [#71](https://github.com/yaseen-ui/school-management-application/issues/71) |
| Phase 1 Permissions | [#76](https://github.com/yaseen-ui/school-management-application/issues/76) |
| Phase 2 Entity resolve | [#74](https://github.com/yaseen-ui/school-management-application/issues/74) |
| Phase 3 Tools MVP | [#75](https://github.com/yaseen-ui/school-management-application/issues/75) |
| Phase 4 Router + free-form | [#72](https://github.com/yaseen-ui/school-management-application/issues/72) |
| Phase 5 Judge + retry | [#73](https://github.com/yaseen-ui/school-management-application/issues/73) |
| Phase 6 Hardening | [#77](https://github.com/yaseen-ui/school-management-application/issues/77) |

## Phase overview

| Phase | Name | Outcome | Depends on | Issue |
|-------|------|---------|------------|-------|
| **0** | Foundations & contracts | Shared types, orchestrator skeleton, logging | — | #71 |
| **1** | Permissions & scope gates | Domain + scope enforced on every query | 0 | #76 |
| **2** | Entity resolution & disambiguation | Typos fixed; multi-Rahul → ask user | 0, 1 | #74 |
| **3** | Tool catalog (MVP tools) | Top school questions use fixed tools | 0, 1, 2 | #75 |
| **4** | Router + free-form fallback | Hybrid path; schema slicing | 3 | #72 |
| **5** | Result judge & bounded retry | Inspect results; ask / answer / retry | 4 | #73 |
| **6** | Hardening, telemetry, polish | Metrics, tests, UI for clarify picks | 5 | #77 |

Implement **phase by phase**. Do not start Phase N+1 until Phase N acceptance criteria pass.

---

## Phase 0 — Foundations & contracts

**Objective:** Define the pipeline shape without changing user-visible behavior much. Make later phases plug-in cleanly.

### Subtasks

| ID | Task | Details |
|----|------|---------|
| **0.1** | Pipeline types & status model | Define structured types: `RouteDecision`, `EntityMatch`, `ToolSpec`, `JudgeDecision`, `PipelineResult`. Actions: `answer` \| `ask_user` \| `retry` \| `deny`. |
| **0.2** | Orchestrator skeleton | Extract orchestration from `route.ts` into `lib/backend/modules/query-bot/orchestrator.js` (or `.ts`). Route still does auth + persistence; orchestrator runs the steps. Keep current single-shot path as default implementation behind a feature flag or version field. |
| **0.3** | Request context object | Build one `ZaiContext`: `{ userId, tenantId, permissions[], scopes (sectionIds, studentIds, teacherId), academicYearId? }`. Resolve permissions once per request (already partly done). |
| **0.4** | Structured logging | Log phase timings: route_ms, entity_ms, execute_ms, judge_ms; decision path; tool name; deny reason. No sensitive row dumps in logs. |
| **0.5** | Feature flag | e.g. `ZAI_PIPELINE_V2=true` so Phase 1–5 can ship incrementally without breaking production default. |
| **0.6** | Epic acceptance checklist doc | Short “how to test ZAI” section in this file for manual checks per phase. |

### Acceptance criteria

- [x] Chat still works with current behavior when flag off
- [x] Orchestrator entry point exists; route thinner
- [x] Context includes permissions for later gates
- [x] Logs show request path without PII overload

### Delivered files (Phase 0)

| File | Role |
|------|------|
| `lib/backend/modules/query-bot/types.js` | Pipeline contracts (`PipelineResult`, actions, timings) |
| `lib/backend/modules/query-bot/feature-flags.js` | `ZAI_PIPELINE_V2` / `getPipelineVersion()` |
| `lib/backend/modules/query-bot/context.js` | `buildZaiContext` — permissions + scopes + academic year |
| `lib/backend/modules/query-bot/pipeline-log.js` | Structured phase timings (no row dumps) |
| `lib/backend/modules/query-bot/orchestrator.js` | `runZaiPipeline` — greeting + free-form; V2 shell hooks |
| `lib/backend/modules/query-bot/index.js` | Public exports |
| `app/api/query-bot/route.ts` | Auth + chat persistence only; calls orchestrator |

### Env

```bash
# Optional — default off (classic free-form via orchestrator)
ZAI_PIPELINE_V2=true
```

When `ZAI_PIPELINE_V2=true`, responses include the same answers but `pipeline.path` is prefixed with `v2>` and route/entity/judge timing slots are recorded (placeholders until later phases).

### Manual checks

1. **Flag off (default)**  
   - Log in as tenant user with `query-bot:ask`.  
   - Open AI Assistant, send `hello` → friendly greeting, no DB query.  
   - Send a real data question (e.g. students / fees) → table + summary as before.  
   - Response JSON may include `pipeline.version: 1` and `pipeline.path`.  
   - Server log line: `[ZAI] pipeline complete {...}` without row data.

2. **Flag on**  
   - Set `ZAI_PIPELINE_V2=true`, restart.  
   - Same questions still answer.  
   - `pipeline.version: 2`, path like `v2>v2_shell>route:free_form>entity:skip>free_form_v1>judge:passthrough`.

3. **Auth gates**  
   - Company user → 403 `COMPANY_TENANT_FORBIDDEN`.  
   - Unauthenticated → 401.

4. **Chat history**  
   - New chat, multi-turn, list chats, open chat, delete chat — all still work.

5. **Unit (no DB)**  
   ```bash
   node -e "import { getConversationalReply } from './lib/backend/modules/query-bot/orchestrator.js'; console.log(getConversationalReply('hi'))"
   ```

---

## Phase 1 — Permissions & scope gates

**Objective:** `query-bot:ask` only opens the bot. Each data access checks domain permission + scope. Never trust the LLM for security.

### Subtasks

| ID | Task | Details |
|----|------|---------|
| **1.1** | Domain permission map | Map Prisma models / future tools → required permission codes from `permissions.js` (e.g. `student` → `students:read*`, `feePayment` → `student-fees:read*`, `attendanceMark` → `attendance:read*`). |
| **1.2** | Gate helper | `assertCanQueryDomain(context, domainOrModel)` — supports exact + scoped codes (`:section`, `:own`) via existing RBAC helpers. |
| **1.3** | Scope injection | Integrate `scope-resolver` (or equivalent) so every query gets forced filters: tenantId always; sectionIds for section-scoped teachers; studentIds for parents (`:own`). |
| **1.4** | Harden `query-validator.js` | Before execute: domain gate + tenant inject + strip sensitive fields + max rows. Remove incomplete stub that only sets `_scopeTeacherId` without filtering. |
| **1.5** | Deny UX | Friendly assistant message when domain denied (no stack traces, no model names if sensitive). Persist as normal chat message. |
| **1.6** | Free-form model allowlist | Only models with a domain map entry are queryable; others rejected. |
| **1.7** | Tests | Unit tests: principal can fees; teacher section-scoped cannot other sections; parent cannot unrelated student; missing domain perm → deny. |

### Acceptance criteria

- [x] User with only `query-bot:ask` and no domain reads cannot pull restricted data
- [x] Section teacher queries cannot return other sections’ students
- [x] Parent queries only linked children
- [x] Tenant isolation unchanged / stronger
- [x] Company users still blocked

### Delivered files (Phase 1)

| File | Role |
|------|------|
| `lib/backend/modules/query-bot/domain-map.js` | Model → domain perms + scope strategy (allowlist) |
| `lib/backend/modules/query-bot/permissions-gate.js` | `assertCanUseBot`, `assertCanQueryDomain` |
| `lib/backend/modules/query-bot/scope-inject.js` | Force student/section filters on Prisma args |
| `lib/backend/modules/query-bot/query-validator.js` | Domain gate + tenant + scope + omit secrets + row cap |

### How gates work

```
query-bot:ask          → may open ZAI
+ domain read perm     → may query that model (e.g. students:read / :section / :own)
+ ZaiContext.scopes    → forced where filters (studentIds / sectionIds)
+ tenantId             → always injected
```

Unmapped models (audit logs, tokens, etc.) are **always** rejected.

### Manual checks (with server)



1. User with **only** `query-bot:ask` → ask for students → friendly **deny** (no data).
2. Section teacher → student list → only assigned sections’ students (check logs / row content).
3. Parent → student/fees → only linked children.
4. Principal with full reads → fees/attendance still work.
5. Company user → still 403.

---

## Phase 2 — Entity resolution & disambiguation

**Objective:** Resolve names/codes against live tenant data **within scope**. Unique match → IDs. Multiple matches → ask user. Zero matches → soft fail or broaden once.

### Subtasks

| ID | Task | Details |
|----|------|---------|
| **2.1** | Entity resolver module | `entity-resolver.js`: resolve students, sections, grades, teachers, admission numbers within `ZaiContext` scope. |
| **2.2** | Matching strategy | Normalize (trim, case); exact admission/roll first; full name; first name fuzzy (trigram or simple Levenshtein / `contains` + rank). Prefer active enrollment + current academic year. |
| **2.3** | Slot extraction | Lightweight extraction from question (regex + optional small LLM JSON): names, section labels, grade labels, dates, admission nos. Can start rule-based; improve later. |
| **2.4** | Disambiguation protocol | If 2+ candidates: return `ask_user` with numbered table (name, admission, roll, grade-section). Do **not** pick randomly. |
| **2.5** | Pending resolve state | Store pending disambiguation on chat (DB field or structured assistant metadata): `{ type: 'disambiguate_student', candidates: [...] }`. Next user message “2” / “ADM-1180” continues. |
| **2.6** | Wire into orchestrator | After router (or before tools when slots present): resolve → attach `resolvedEntities` to context. |
| **2.7** | Tests | Multiple Rahuls same section → ask; one Rahul → id; parent sees only their Rahul; typo “secion A” → Section A when unique. |

### Acceptance criteria

- [x] Multi-match never auto-picks a student
- [x] Selection in next turn runs the intended query with `studentId`
- [x] Entity search never escapes RBAC scope
- [x] Clear message when no match found

### Delivered files (Phase 2)

| File | Role |
|------|------|
| `slot-extract.js` | Rule-based slots: name, admission, section, grade |
| `entity-resolver.js` | Scoped DB resolve + fuzzy score + entity hints for LLM |
| `disambiguation.js` | Ask-user message, pending state, selection apply |
| `orchestrator.js` | Entity phase before free-form; continue original Q after pick |
| `app/api/query-bot/route.ts` | Loads pending from last assistant `queryUsed` |

### Pending state (no schema migration)

Stored on assistant message `queryUsed`:

```json
{
  "_zaiPending": {
    "type": "disambiguate_student",
    "originalQuestion": "rahul attendance in section A",
    "candidates": [{ "index": 1, "id": "...", "label": "..." }],
    "resolved": {},
    "slots": {}
  }
}
```

Next user reply (`2` / `ADM-…`) resumes with the original question + chosen `studentId`.

### Manual checks (with `ZAI_PIPELINE_V2=true`)

1. Ask `rahul attendance in secion A` with 2+ Rahuls in A → numbered list, **no auto-pick**.
2. Reply `2` → runs original attendance intent for that student.
3. Parent user → only sees their children in the candidate list.
4. Unknown name → clear “couldn't find” message.
5. `list all students` → passthrough (no entity block).

---

## Phase 3 — Tool catalog (MVP)

**Objective:** Top ~15–25 school questions use fixed tools (safe Prisma / existing services). No free-form joins for these paths.

### Subtasks

| ID | Task | Details |
|----|------|---------|
| **3.1** | Tool registry | `tools/registry.js`: each tool has `id`, `description`, `examplePhrases[]`, `requiredPermissions[]`, `slots[]`, `execute(ctx, slots)`. |
| **3.2** | Tool permission filter | `getAllowedTools(context)` — only tools user can run. |
| **3.3** | MVP tools — Students | `students_in_section`, `student_by_admission`, `count_students_by_grade` |
| **3.4** | MVP tools — Attendance | `attendance_today_count`, `student_attendance_summary`, `section_attendance_on_date` |
| **3.5** | MVP tools — Fees | `fee_payments_above_amount`, `pending_fees_for_student`, `fees_this_month` |
| **3.6** | MVP tools — Staff / exams | `teachers_for_section`, `exam_marks_for_student` (extend as needed) |
| **3.7** | Tool execute path | Orchestrator: if tool matched + slots filled → execute tool → format table/summary. Skip free-form. |
| **3.8** | Glossary alignment | Reuse / extend `BUSINESS_GLOSSARY` as tool descriptions + synonyms, not full-schema dump. |
| **3.9** | Tests | Happy path per tool; permission deny; scoped teacher; empty data. |

### Suggested first tool set (priority order)

1. Students in grade/section  
2. Student by admission / name (with disambiguation)  
3. Count enrolled by grade  
4. Attendance today (school / section)  
5. Student attendance % or summary (month)  
6. Fee pending for student  
7. Fee payments this month / above amount  
8. Teachers assigned to section  
9. Exam marks for student / exam  

### Acceptance criteria

- [x] At least **8 tools** live behind flag  
- [x] Common phrasing hits tools without free-form  
- [x] Tools respect Phase 1 gates  
- [x] Results render in existing ZAI table UI  

### Delivered files (Phase 3)

| File | Role |
|------|------|
| `tools/registry.js` | 11 tools, permissions, slots, execute wiring |
| `tools/implementations.js` | Scoped Prisma for each tool |
| `tools/match.js` | Rule-based matcher (score + required slots) |
| `tools/helpers.js` | Tenant/scope where, dates, amount extract |
| `orchestrator.js` | Prefer tool when match + slots ready; else free-form |

### Tools (MVP)

1. `students_in_section`  
2. `student_by_admission`  
3. `count_students_by_grade`  
4. `attendance_today_count`  
5. `student_attendance_summary`  
6. `section_attendance_on_date`  
7. `fee_payments_above_amount`  
8. `pending_fees_for_student`  
9. `fees_this_month`  
10. `teachers_for_section`  
11. `exam_marks_for_student`  

### Pipeline (with V2 flag)

```text
entity resolve → match tool?
  yes + slots ready → fixed Prisma tool → table + summary
  no → free-form Prisma (Phase 0/1)
```

### Manual examples (permissions required)


- `how many students in each grade` → `count_students_by_grade`  
- `students in section A` → resolve section → `students_in_section`  
- `fee payments above 5000` → `fee_payments_above_amount`  
- `attendance today` → `attendance_today_count`  
- `rahul attendance this month` → entity (+ maybe disambiguate) → `student_attendance_summary`  
- Odd questions still free-form  

Response `pipeline.path` includes `tool:<id>` when a tool ran.

---

## Phase 4 — Router + free-form fallback

**Objective:** Hybrid routing. Prefer tools. Free-form only when no tool fits. Reduce schema noise.

### Subtasks

| ID | Task | Details |
|----|------|---------|
| **4.1** | Router AI #1 | Structured JSON: `{ action: 'tool'|'free_form'|'clarify'|'greeting', toolId?, slots?, clarifyQuestion?, confidence }`. Pass only **allowed** tool list. |
| **4.2** | Confidence threshold | Low confidence → `clarify` rather than wrong tool. |
| **4.3** | Domain schema slicing | For free-form: inject only models related to detected domain (students/fees/attendance/exams/staff), not full ~13k-token prompt. |
| **4.4** | Keep free-form pipeline | Existing generate → validate → execute; but always after domain gate + entity IDs preferred in filters. |
| **4.5** | Prefer IDs over strings | When entities resolved, force free-form / tools to use IDs in where clauses. |
| **4.6** | Conversation history hygiene | Pass short history; strip huge `resultData` from LLM context (already partly done). |
| **4.7** | Tests | Known phrases → correct tool; odd question → free-form; greeting → no DB query. |

### Acceptance criteria

- [x] Tool path preferred for MVP phrases  
- [x] Free-form still works for novel questions  
- [x] Free-form prompt size materially smaller on domain questions  
- [x] Router cannot select tools user is not allowed to use  

### Delivered files (Phase 4)

| File | Role |
|------|------|
| `domain-detect.js` | Keyword domain detection + model allow sets |
| `router.js` | Hybrid route: rules first, optional LLM, clarify |
| `history.js` | Conversation truncation / role filter |
| `schema-context.js` | Domain-sliced system prompts (cached) |
| `query-generator.js` | Accepts `domains` + sanitized history |
| `orchestrator.js` | Uses `routeQuestion` before tool/free-form |

### Routing behaviour

```text
entity resolve
  → routeQuestion
       strong rule match + slots → tool
       optional LLM (allowed tools only) → tool | free_form | clarify
       fallback free_form with domain slice
  → free-form generate uses sliced schema (~26% of full for fees)
```

Measured: full prompt ~52k chars; fees slice ~14k (~26%).

---

## Phase 5 — Result judge & bounded retry

**Objective:** Before showing the user, inspect outcome. Answer, ask, or retry (max 1–2). No infinite loops.

### Subtasks

| ID | Task | Details |
|----|------|---------|
| **5.1** | Judge AI #2 | Input: question, path taken, rowCount, error?, sample columns (not full sensitive dump). Output: `{ action, reason, questionToUser?, retryHint? }`. |
| **5.2** | Rule shortcuts (no LLM) | Zero rows + ambiguous slots → ask; Prisma validation error → retry; multi-entity already handled in Phase 2; permission deny → answer deny (no judge). |
| **5.3** | Retry budget | Max **1** automatic free-form repair (or 2 total executes). Counter on request. |
| **5.4** | Retry re-gates | Every retry re-runs permission + scope + validate. |
| **5.5** | Clarify turns | Judge `ask_user` uses same chat pending-state pattern as disambiguation. |
| **5.6** | Summary only on final answer | Don’t double-summarize intermediate retries. |
| **5.7** | Tests | Empty → ask or one retry; error field → repair once then fail clear; success → summarize. |

### Acceptance criteria

- [x] Never more than configured max executes per user message  
- [x] Ambiguous people still force user pick (judge must not override)  
- [x] Retries cannot access denied domains  
- [x] Latency acceptable (judge is small/structured) |

### Delivered files (Phase 5)

| File | Role |
|------|------|
| `judge.js` | Rules + optional LLM; `answer` / `ask_user` / `retry` |
| `orchestrator.js` | `runFreeFormWithJudge` — max 2 executes, 1 repair; re-validates each time |

### Judge behaviour

| Outcome | Decision |
|---------|----------|
| Permission deny | Answer (no retry) |
| Entity disambiguation / clarify | Answer as-is (never override) |
| Free-form Prisma/field error, budget left | Retry once with repair hint |
| Free-form 0 rows (first try) | Retry once (broaden) |
| Free-form 0 rows + person name, no student id | Ask user for admission/full name |
| Free-form 0 rows after retry | Ask user to refine |
| Tool empty / success | Answer |
| Success with rows | Answer (+ summary only on final) |

Budget: `MAX_FREE_FORM_EXECUTES = 2`, `MAX_FREE_FORM_RETRIES = 1`.

---

## Phase 6 — Hardening, telemetry, polish

**Objective:** Production readiness: observability, eval set, UI for picks, glossary growth.

### Subtasks

| ID | Task | Details |
|----|------|---------|
| **6.1** | Metrics | Counts: tool vs free-form vs clarify; deny; retry; empty results; avg latency. |
| **6.2** | Golden question set | 30–50 fixed questions with expected tool/path (manual checklist). |
| **6.3** | UI disambiguation | Optional: clickable candidate buttons in ZAI chat (not only “type 2”). |
| **6.4** | Expand tools | Second wave: leave, transport, timetable, hostel as needed from real usage. |
| **6.5** | Successful pair logging | Store anonymized successful Q→tool/query for few-shot improvement (tenant-safe). |
| **6.6** | Flag default on | Flip `ZAI_PIPELINE_V2` default after soak; remove dead v1 path later. |
| **6.7** | Docs | Update this epic status; short user-facing “how to ask ZAI” help text. |

### Acceptance criteria

- [x] Metrics visible in logs or simple admin view  
- [x] Golden set pass rate agreed threshold (e.g. ≥80% tool hit on catalog questions)  
- [x] Flag ready for default-on  
- [x] No open P0 security gaps from Phases 1–2 |

### Delivered (Phase 6)

| Item | Detail |
|------|--------|
| Metrics | `metrics.js` + `GET /api/query-bot/metrics` + log snapshot every 25 reqs |
| UI picks | Clickable options when ZAI asks “which one?” |
| Success pairs | Redacted `[ZAI] success_pair` logs |
| Tools | +`pending_leave_requests`, +`transport_assignments` (13 total) |
| Flag | `ZAI_PIPELINE_V2` **defaults ON** |
| Help | Welcome copy + suggested prompts aligned to tools |

### How to ask ZAI (user-facing)

- Prefer short school questions: *students in section A*, *fees this month*, *attendance today*
- For a person: add **admission number** or pick from the list if several match
- Answers follow your **role permissions** (read-only)
- Metrics (staff): `GET /api/query-bot/metrics`

---

## Dependency graph

```text
Phase 0 Foundations
    │
    ▼
Phase 1 Permissions ──────────────┐
    │                             │
    ▼                             │
Phase 2 Entity resolve            │
    │                             │
    ▼                             │
Phase 3 Tools ◄───────────────────┘
    │
    ▼
Phase 4 Router + free-form
    │
    ▼
Phase 5 Judge + retry
    │
    ▼
Phase 6 Hardening
```

Phases 1 and 2 both need 0; tools need both gates and entities for best results. Router (4) needs tools to choose from.

---

## Suggested implementation order for first sprint

If only one phase is implemented first after foundations:

1. **Phase 0** (skeleton)  
2. **Phase 1** (security — do not ship tools without this)  
3. **Phase 2** (biggest UX win for typos / multi-Rahul)  
4. **Phase 3** (reliability for daily questions)  

Phases 4–5 unlock the full “multi-level AI” behavior. Phase 6 after soak.

---

## Non-goals / anti-patterns (reminders)

| Do | Don’t |
|----|--------|
| Code gates every execute | Ask LLM if user is allowed |
| Bound retries | Infinite self-query loops |
| Disambiguate people | Auto-pick first Rahul |
| Slice schema for free-form | Dump full schema into a vector KB as the core design |
| Tools for top 80% | Full workflow engine for every edge case |

---

## Status tracker

| Phase | Status | Issue | Notes |
|-------|--------|-------|-------|
| 0 Foundations | **Done** | #71 | Orchestrator, context, flags, logging |
| 1 Permissions | **Done** | #76 | Domain map, gates, scope inject, validator |
| 2 Entity resolve | **Done** | #74 | Slots, resolve, disambiguate, pending |
| 3 Tools MVP | **Done** | #75 | 11 fixed tools + matcher |
| 4 Router + free-form | **Done** | #72 | Hybrid router + schema slice |
| 5 Judge + retry | **Done** | #73 | Bounded retry + result judge |
| 6 Hardening | **Done** | #77 | Metrics, UI picks, V2 default |

---

## Related code & docs

- Current ZAI: `lib/backend/modules/query-bot/*`
- RBAC: `lib/backend/rbac/*`, `docs/rbac-api-map.md`
- UI: `app/(dashboard)/zai/`, `hooks/use-zai-chat.ts`
