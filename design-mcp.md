# EduX Learn — production learning chatbot + book ingest

| Field | Value |
|---|---|
| **Author** | TBD |
| **Date** | 2026-09-16 |
| **Status** | Draft |
| **Repos** | `school-management-application` (this Next.js ERP) + **new** Learn backend repo |
| **Audience** | Senior engineers shipping Learn With Zai |

---

## Overview

EduX already has a school-data chatbot (ZAI) in this Next.js app: JWT session, in-process MCP tools, DeepSeek, Prisma-scoped school records. A second surface, **Learn With Zai**, was sketched as an HTTP client to a third-party Python `ncert-mcp` (`NCERT_MCP_URL`). That MCP is incomplete, is not a production ingest/retrieval system, and is **paused**.

This design introduces **EduX Learn**: a dedicated Python service that explains NCERT (and later other) textbooks. Company admins upload PDFs from the existing EduX company host. Objects land in GCS under a hierarchical key. A Cloud Run Job extracts, splits by TOC/chapter, embeds, and writes Cloud SQL + pgvector. Students and staff ask questions through the existing ZAI UI; Next.js stays a thin BFF that forwards the EduX JWT. Retrieval always filters **grade + subject** first, then chapter or topic, and the model may explain **only** from retrieved chunks.

School ZAI (fees, attendance, students) is unchanged. Learn never sees school ERP rows. Vectors and ingest never live in this Vercel app.

---

## Background & Motivation

### What exists today

| Piece | Where | State |
|---|---|---|
| School ZAI | `POST /api/query-bot` → `runZaiPipeline` → in-process MCP | Shipped (`docs/zai-mcp-redesign.md`) |
| Learn With Zai UI | `ZaiSurfaceSwitch`, `ZAI_ACADEMICS_ENABLED = false` | Built, hidden |
| Academics pipeline | `lib/backend/modules/query-bot/academics/academics-orchestrator.js` | Calls `ncert-client.js` |
| ncert HTTP client | `lib/backend/modules/query-bot/academics/ncert-client.js` | `GET /search/content`, `/search/chapters`, `/books/{grade}/{subject}/chapters/{n}` — no auth, no ingest |
| DeepSeek write-up | `academics-llm.js` `writeFromChunks` | Grounded in hits; same `DEEPSEEK_API_KEY` as school ZAI |
| Platform syllabus | `/curriculum`, `PlatformSyllabus*` models, `/api/platform/syllabi` | **Titles only** (subject / unit / topic). Grade-wise XLSX import. Not textbooks. |
| GCS uploads | `lib/backend/lib/gcs-config.js`, `uploads.service.js` `getPresignedUrl` | Browser PUT via signed URL. Company prefix `company/{category}/…` |
| Auth | `auth.service.js` JWT: `userId`, `email`, `userType`, `tenantId`, `roleIds`, `permVersion` | `tenantId` never taken from the body (`http-auth.ts`) |
| Company boundary | `lib/backend/auth/company-boundary.js` | Company may call `/api/platform/**`, `/api/uploads`, `/api/gcs`. Company is **403** on `/api/query-bot`. |

`ZAI_ACADEMICS_ENABLED` is hard-coded `false` in both `lib/zai/surfaces.ts` and `lib/backend/modules/query-bot/feature-flags.js`. `runZaiPipeline` only enters academics when the flag is on **and** `surface === 'academics'`. The UI switch returns `null` when the flag is off.

### Pain points

1. **`ncert-mcp` is not a product.** It has no signed ingest, no JWT, no catalog hierarchy we own, no Cloud Run Job, no pgvector store we operate. Pointing production chat at `NCERT_MCP_URL` would couple SLA to an incomplete sidecar.
2. **No upload UX.** Operators cannot get a textbook from a browser into a retrieval index. GCS + signed PUT already exist; they are used for logos and entity files, not books.
3. **`/curriculum` is the wrong object.** It stores unit/topic **titles** for schools to import later (`ImportGradeDialog` accepts `.xlsx/.xls/.csv` with columns `subject, unit, topic`). Overloading it with 50–100 MB PDFs and ingest job state would mix two products.
4. **Vectors do not belong on Vercel/Neon.** Ingest is CPU/RAM heavy and must not run inside a chat request or a Next.js serverless function. School Prisma stays the ERP source of truth.
5. **Grade/subject segregation is a product requirement**, not a nice-to-have. “Explain photosynthesis” without Class 9 Science is incomplete; mixing Class 10 chunks into a Class 9 answer is a correctness bug.

### Current academics flow (to be replaced, not patched)

```text
Browser (surface=academics)
  → POST /api/query-bot
      → requireTenantQueryBotUser   // company 403
      → runZaiPipeline
          → runAcademicsPipeline
              → parse grade/subject/topic from question + history
              → ncert-client searchContent(NCERT_MCP_URL)
              → academics-llm writeFromChunks(DeepSeek)
```

Useful logic to **port** into Learn (Python): `parseGrade`, `parseSubject`, `parseIntent`, `isFollowUp`, `parseHistoryContext`, `missingPrompt`, `TOPIC_HINTS` in `academics-orchestrator.js`. The HTTP client and the `NCERT_MCP_URL` dependency go away.

---

## Goals & Non-Goals

### Goals (v1)

- Production **learning chatbot** that explains **English** NCERT textbooks (grades 7–12, CBSE first) from retrieved passages only. Hindi-medium is out of v1; `books.language` stays on the schema (`en` only at ingest).
- Content hierarchy: **Board → Grade → Subject → Book → Chapter → passages**.
- Company-admin **upload UI in this Next.js app** (company host). PDF → GCS hierarchical key → Learn ingest job. **Signed GET preview (1 h), company host only.**
- Anyone who can open school ZAI can open Learn With Zai in v1: `query-bot:ask` **or** `parent-portal:access` (parents included).
- Retrieval always constrained by grade + subject; chapter when known; topic search when not; follow-ups reuse last scope. If the question omits grade, the **BFF** supplies the current enrollment grade (overridable). Learn still refuses to retrieve without grade+subject.
- Cite **Grade / Subject / Chapter** on every explanation.
- Auth is the existing EduX JWT, forwarded only by the **EduX BFFs** (tenant `/api/learn/ask`, company `/api/platform/learn/*`). Other hosts do not call Learn. `tenantId` is never taken from the request body.
- School ZAI remains the in-process MCP path in this repo.
- Staging Cloud Run may scale to zero. Production keeps `minScale ≥ 1` if the SLA forbids cold start.
- Learn app code always reads `DATABASE_URL` (local TCP, optional Supabase, or Cloud Run unix socket — three shapes, one var). Prod is Cloud SQL.

### Non-goals (v1)

- Tenant staff uploading **school notes / worksheets** (later phase).
- Replacing or merging school ZAI with Learn. No ERP rows in the vector store. No textbook chunks in Prisma.
- Using `hatchedland/ncert-mcp` as the product retrieval API (paused).
- LangChain / LangGraph as the architecture (optional later **inside** the Learn service only; they do not replace JWT, MCP-for-school, or this RAG path).
- A standalone Cloud Run admin site or asking teachers to use `gsutil` / SSH (ops escape hatch is fine).
- Image/figure rendering from the PDF (today `intent === 'images'` only describes figures mentioned in text; keep that).
- Multi-board marketplace, ICSE/state boards at launch (schema must allow them; ingest CBSE NCERT first).
- Streaming tokens in v1 (add after the BFF contract is stable).
- Storing embeddings or chapter text in EduX Neon/Prisma.
- Company users asking student questions (always reject; QA uses a tenant login).
- Hindi-medium (or non-`en`) textbook ingest and retrieve.
- Tenant-host PDF preview (CORS would need every school origin).

---

## Key Decisions

| # | Decision | Rationale |
|---|---|---|
| K1 | **New git repo** for Learn (Python). This Next.js repo stays UI + school ZAI + thin BFF. | Ingest/vectors do not belong on Vercel. School Prisma and textbook pgvector have different SLOs, IAM, and failure domains. Matches `docs/zai-mcp-redesign.md`: a Python sidecar does not help school **data**. |
| K2 | **Pause `ncert-mcp`.** Do not call `NCERT_MCP_URL` in production. | Incomplete, unauthenticated, no owned ingest. Leave the client files in tree until Learn ask is live, then delete. |
| K3 | **Cloud Run service + Cloud Run Jobs + GCS + Cloud SQL/pgvector + Secret Manager.** | Agreed production stack. Jobs never run inside the chat request. Staging may scale API to 0; prod `minScale=1` if needed. |
| K4 | **Supabase (or any hosted Postgres) is local/staging only.** Prod is Cloud SQL. App code reads `DATABASE_URL` only; the URL *shape* differs by host (TCP vs Cloud SQL unix socket). Pool: API 2–5, Job 1. | Cloud SQL has no always-free tier (~$8–10 f1-micro; real prod ~$50–80). f1-micro ≈ 25 connections — default SQLAlchemy pools would exhaust it. |
| K5 | **Upload UI lives in EduX company host as a sibling of Curriculum: `/textbooks`.** | `/curriculum` is a syllabus **index** (titles). Textbooks are binary + ingest jobs. See [Upload UI](#upload-ui--why-not-curriculum). |
| K6 | **Company APIs under `/api/platform/learn/**`. Student ask under `POST /api/learn/ask`.** | Reuses `company-boundary.js`: `/api/platform` is already company-only. `/api/learn/ask` stays a tenant route so company users cannot “open a school workspace” the way they are blocked on `/api/query-bot`. |
| K7 | **Reuse GCS signed PUT** (`createStorage`, `getSignedUrl` action `write`). New path builder for hierarchical keys; do not reuse the flat `company/{category}/{file}_{ts}.ext` as the only key. | Existing upload works from `company.edzul.com` once bucket CORS lists that origin (`docs/gcs-cors.md`). Hierarchy is required for ops and for Learn to reject paths outside `company/learn/`. |
| K8 | **Learn verifies the EduX JWT (`algorithms=["HS256"]` only).** Payload from `auth.service.js`: `userId`, `email`, `userType`, `tenantId`, `roleIds`, `permVersion`. Require `userId` + `userType`; require non-null `tenantId` on `/v1/ask`. Never trust `tenantId` in JSON. Do **not** port the `http-auth.ts` Prisma fallback. Ignore `email` / `permVersion` / `roleIds` on Learn (RBAC stays on the BFF — K15). | Matches production tokens. Clock skew 60 s. `alg=none` is rejected because the algorithm list is explicit. |
| K9 | **Company users never ask from the EduX UI.** `/api/learn/ask` stays off `PLATFORM_API_PREFIXES` so `requireTenantQueryBotUser` + `assertCompanyNotOnTenantApi` 403 company sessions. `useIsCompanySession()` already no-ops `use-zai-chat.ts`. There is **no** `LEARN_COMPANY_ASK` product path. QA dogfoods with a **tenant** login on a school host (Playwright hits the BFF). Direct curl at Cloud Run is not a v1 path (K15 requires a Google ID token). Local: `LEARN_API_URL=http://127.0.0.1:8000` with `LEARN_REQUIRE_OIDC=false`. | The old “flip a flag so company can ask” cannot work without rewriting company-boundary and the client skip. Stage 3 is school logins. |
| K10 | **EduX BFF is thin.** Parse, retrieve, generate happen in Learn. Next.js forwards JWT + question + last scope + short history, persists chat rows. | Keeps Vercel functions short. Ports `academics-orchestrator.js` parsing into Python so Node does not drift. |
| K11 | **Chat threads stay in EduX `ZaiChat` / `ZaiMessage` (tenant-scoped).** Scope (board/grade/subject/chapter) stored in `queryUsed`. | UI already lists chats. `ZaiChat.tenantId` is required — company users have no thread, which is correct because they cannot ask. |
| K12 | **Global NCERT catalog is platform content.** No `tenant_id` on books/chunks in v1. | School notes are a later phase and would be a separate `scope=tenant` row, never mixed into a global retrieve without an explicit filter. |
| K13 | **Explain only from retrieved chunks.** Cite Grade / Subject / Chapter. Empty retrieve → say so, do not invent. | Already the contract of `academics-llm.js`. Move the same system prompt into Learn. |
| K14 | **LangChain/LangGraph optional later, inside Learn only.** | They must not replace JWT auth, pgvector filters, or school MCP. |
| K15 | **Learn is invoked only by EduX BFFs via Cloud Run IAM, not via Vercel egress IPs.** This repo already rejects IP-restricting Vercel (`docs/vercel-deployment.md`, `docs/transport-google-maps-integration.md`: egress IPs change; Secure Compute is not in the stack). v1: `--no-allow-unauthenticated` + `roles/run.invoker` on a dedicated caller SA. Ingress stays `all` so Vercel can reach the URL. BFF mints a Google OIDC ID token (`audience` = Learn service URL) and sends it as `Authorization`. ERP JWT goes in `X-EdZul-Authorization` (Cloud Run consumes `Authorization`). Learn verifies the ERP JWT as defense-in-depth (`algorithms=["HS256"]`). RBAC stays on the Next.js `Guard`. Local: `LEARN_REQUIRE_OIDC=false`. Do **not** ship public unauthenticated Cloud Run + a raw 24400h cookie. | Identity, not IPs. Alternative G (public Learn + short-lived `aud=edzul-learn`) stays deferred. IAP + HTTPS LB is a later hardening if we drop the caller JSON key. |
| K16 | **Publish is an explicit catalog action.** Ingest never sets `books.status='published'`. It writes **one** draft revision of **chapters + chunks** together (`books.draft_revision`). Ask joins `chapters.revision = books.revision` and `chunks.live`. Publish promotes that single revision; rollback republishes `N-1`. At most one unpublished draft per book. | Auto-publish + unversioned chapters made re-ingest and rollback unsafe. |
| K17 | **v1 embeddings are 768-d Google `text-embedding-004`.** Bake-off vs OpenAI only if it happens **before L3**. Schema in L1 uses `VECTOR(768)`. Changing provider later is a new column + reindex Job, not an in-place ALTER. | Closes Open Question 2 so L1 does not bake an undecided dimension. |

---

## Proposed Design

### System context

```mermaid
flowchart LR
  subgraph CompanyHost["Company host (Vercel)"]
    TB["/textbooks UI"]
    PlatAPI["/api/platform/learn/*"]
  end

  subgraph TenantHost["School host (Vercel)"]
    ZUI["ZAI UI · Learn With Zai"]
    AskBFF["POST /api/learn/ask"]
    SchoolZAI["POST /api/query-bot · MCP · Prisma"]
  end

  GCS["GCS bucket<br/>school-management-uploads"]
  SM["Secret Manager<br/>JWT_SECRET, DB URL, LLM keys"]

  subgraph LearnSvc["Learn repo · Cloud Run"]
    API["FastAPI /v1/*"]
    Job["Cloud Run Job · ingest"]
    SQL["Cloud SQL Postgres + pgvector"]
  end

  LLM["DeepSeek (generate)"]
  EMB["Embedding API"]

  TB -->|signed PUT| GCS
  TB --> PlatAPI
  PlatAPI -->|OIDC + X-EdZul-Authorization| API
  ZUI --> AskBFF
  AskBFF -->|OIDC + X-EdZul-Authorization| API
  ZUI -.->|School surface only| SchoolZAI
  API --> SQL
  API --> LLM
  API -->|enqueue| Job
  Job --> GCS
  Job --> EMB
  Job --> SQL
  API --> SM
  Job --> SM
```

School ZAI (`/api/query-bot`) never calls Learn. Learn never calls Prisma.

### Upload + ingest sequence

```mermaid
sequenceDiagram
  actor Admin as Company admin
  participant UI as /textbooks
  participant BFF as /api/platform/learn
  participant GCS as GCS
  participant API as Learn Cloud Run
  participant Job as Cloud Run Job
  participant DB as Cloud SQL

  Admin->>UI: Open existing book (or create catalog row) + PDF
  UI->>BFF: POST .../uploads/presigned-url (JWT cookie)
  BFF->>BFF: Guard company + tenants:write
  BFF-->>UI: uploadUrl, gcsUri, resumable session if size > 8 MB
  UI->>GCS: PUT or resumable chunked upload (Content-Type: application/pdf, length-range 0-150MB)
  UI->>BFF: POST .../ingest {bookId, gcsUri, chapterMap?}
  BFF->>API: POST /v1/ingest (Authorization OIDC; X-EdZul-Authorization ERP JWT)
  API->>API: Verify ERP JWT, userType=company, prefix allow-list, bookId required
  API->>DB: insert ingest_jobs queued (idempotency key)
  API->>Job: jobs.run --args=--job-id=uuid
  alt jobs.run fails
    API->>DB: mark ingest_jobs failed
  end
  API-->>BFF: {jobId, status: queued, bookId}
  BFF-->>UI: jobId
  Job->>GCS: download object
  Job->>Job: extract, split, chunk, embed chunks + chapter titles
  Job->>DB: write revision N+1 as draft/indexing; leave published revision in place
  UI->>BFF: GET .../ingest/{jobId} (poll)
  BFF->>API: GET /v1/ingest/{jobId}
  API-->>UI: status + chapter counts (still draft)
  Admin->>UI: QA then Publish
  UI->>BFF: POST .../catalog/books/{id}/publish
  BFF->>API: POST /v1/catalog/books/{id}/publish
  API->>DB: swap live revision; archive older chunks
```

### Ask sequence

```mermaid
sequenceDiagram
  actor User as Tenant student/staff/parent
  participant UI as ZAI · Learn With Zai
  participant BFF as POST /api/learn/ask
  participant DB as EduX Prisma
  participant API as Learn /v1/ask
  participant SQL as pgvector
  participant LLM as DeepSeek

  User->>UI: "Explain photosynthesis, Class 9 Science"
  UI->>BFF: question, chatId
  BFF->>BFF: getQueryBotUser + requireTenantQueryBotUser
  BFF->>DB: persist user ZaiMessage; load learnScope + _learnPending
  BFF->>API: Authorization Google ID token; X-EdZul-Authorization ERP JWT
  Note over BFF,API: body {question, history, scope, pending}
  API->>API: 403 if userType=company (always)
  API->>API: Resolve grade/subject/chapter (parse + prior scope + pending)
  alt missing grade or subject
    API-->>BFF: action=ask_user
  else chapter known
    API->>SQL: vector search WHERE chapter_id = ? AND live
  else topic only
    API->>SQL: chapter-title search then chunks in grade+subject
  end
  API->>LLM: write from chunks only
  API-->>BFF: answer, citations[], resolved scope, action, data?
  BFF->>DB: persist summary + queryUsed.learnScope + learnCitations + _learnPending?
  BFF-->>UI: summary, action, citations, data (picker rows on ask_user)
```

### Upload UI — why not `/curriculum`

`app/(dashboard)/curriculum/page.tsx` is explicit: *“Board syllabus indexes (unit and topic titles). Upload is grade-wise.”* The import path (`platformSyllabusApi.importGrade`) posts an XLSX to `/api/platform/grades/{id}/import`. Prisma models (`PlatformSyllabus` → `Grade` → `Subject` → `Unit` → `Topic`) have **no file URL, no chapter number, no ingest status**.

Putting textbook PDFs there would:

- Confuse operators (“is this the index schools import, or the book ZAI reads?”).
- Force ingest job UI onto a titles CRUD page.
- Couple school-import workflows to a global RAG corpus.

**v1 placement:** sibling company page **`/textbooks`** (“Textbooks” / Learn library), same Management nav group as Curriculum in `hooks/use-nav-groups.ts` `companyNavGroups`.

```text
Management
  Tenants
  Billing
  Referrals
  Company Users
  Curriculum          ← syllabus indexes (unchanged)
  Textbooks           ← NEW: NCERT PDF catalog + ingest
  Walkthroughs
```

Permission: same as Curriculum for v1 (`tenants:read` view, `tenants:write` mutate) so we do not block on a new RBAC seed. Follow-up can split `learn:catalog` / `learn:ingest`. Company-boundary: `/api/platform/learn/*` is already company-only via `/api/platform` in `PLATFORM_API_PREFIXES`. E1 also updates the stale allow-list in `docs/company-vs-tenant.md` (`/api/platform/**` company; `/api/learn/ask` tenant-only).

Route gate: add `/textbooks` (and `/textbooks/[bookId]`) to `lib/rbac/route-permissions.ts` next to `/curriculum`.

**Not a Cloud Run UI.** Cloud Run has no first-class admin site in this design. Ops may still `gcloud run jobs execute` or `gsutil` as an escape hatch.

### Hierarchical GCS keys

Existing `getPresignedUrl` in `uploads.service.js`:

```text
{company|tenantId}/{category}/{filename}_{timestamp}.{ext}
```

That is too flat for books. New signer under `/api/platform/learn/uploads/presigned-url` builds:

```text
company/learn/{boardSlug}/{grade}/{subjectSlug}/{bookSlug}/{object}
```

Examples:

```text
company/learn/cbse/9/science/ncert-science-2024/full_1710500000.pdf
company/learn/cbse/9/science/ncert-science-2024/ch-06_1710500000.pdf
```

Rules:

- Prefix **must** start with `company/learn/`. Learn ingest rejects anything else (no `../`, no other buckets, no tenant prefixes).
- MIME `application/pdf` only. Max **150 MB** (`157286400` bytes). The signer sets `extensionHeaders['x-goog-content-length-range'] = '0,157286400'` so GCS rejects a larger object at write time — not only later in the Job `Head-object`.
- **Resumable vs simple PUT.** `lib/api/uploads.ts` `uploadToGCS` is a single PUT (fine for logos). For Learn: simple signed PUT when `file.size ≤ 8 MB` (single-chapter PDFs); **GCS resumable upload** (initiate + chunked `Content-Range`) when larger. `scripts/gcs-cors.json` already allows `x-goog-resumable` and `x-goog-content-length-range`. Signed URL TTL **30 minutes**.
- Object is **not** world-readable. Chat never returns a public `storage.googleapis.com` URL.
- Reuse `createStorage()` from `lib/backend/lib/gcs-config.js` and the same bucket (`GCS_BUCKET_NAME`, today `school-management-uploads`). Signing today is **local HMAC with the JSON key** (`GCS_SERVICE_ACCOUNT_JSON` on Vercel, `GCS_SERVICE_ACCOUNT_PATH` locally) — **not** IAM `iam.serviceAccounts.signBlob`. Keep that for v1 (see IAM below).
- **CORS:** company-host PUT and **preview GET** are covered by the **exact** origin `https://company.edzul.com` (and local `http://localhost:3000`). Do **not** rely on `https://*.edzul.com` — `docs/gcs-cors.md` correctly warns GCS does not honor that wildcard. v1 preview is a **signed GET, 1 hour TTL**, company host only. Tenant-host preview is out of scope.

EduX may optionally write an `Upload` row (`tenantId=null`, `entityType='learn-textbook'`, `entityId=bookId`) for “what did we send?”, but **Learn Cloud SQL is the catalog source of truth**. Do not invent Prisma models for chunks.

### Learn service layout (new repo)

Suggested layout:

```text
edzul-learn/
  app/main.py                 # FastAPI
  app/auth/jwt.py             # HS256, JWT_SECRET, claims
  app/api/ask.py              # POST /v1/ask
  app/api/ingest.py           # POST /v1/ingest, GET /v1/ingest/{id}
  app/api/catalog.py          # boards/grades/subjects/books/chapters
  app/retrieve/scope.py       # port of parseGrade/parseSubject/follow-up
  app/retrieve/search.py      # filtered pgvector + title search
  app/retrieve/generate.py    # DeepSeek, chunks-only prompt
  app/ingest/extract.py       # PDF text
  app/ingest/split.py         # TOC / page-map chapter split
  app/ingest/chunk.py
  app/ingest/embed.py
  jobs/ingest_job.py          # Cloud Run Job entry
  db/migrations/              # Alembic
  infra/                      # Cloud Run YAML / Terraform later
```

Framework: **FastAPI + SQLAlchemy or psycopg + Alembic**. LangChain is not required for v1; a 40-line embed + `<=>` query is enough.

Env (Secret Manager in GCP, `.env` locally):

| Name | Purpose |
|---|---|
| `DATABASE_URL` | Postgres — see URL shapes below |
| `JWT_SECRET` | **Same value** as EduX Vercel `JWT_SECRET` (defense-in-depth; callers still need `run.invoker`) |
| `LEARN_REQUIRE_OIDC` | `true` on Cloud Run (reject missing/invalid identity is Cloud Run’s job; app still only reads `X-EdZul-Authorization`). `false` locally. |
| `GCS_BUCKET_NAME` | Same bucket as EduX (`school-management-uploads`) |
| `GOOGLE_CLOUD_PROJECT_ID` | **`compact-gadget-449609-h1`** (v1 reuses the existing GCS project; no dedicated Learn project) |
| `CLOUD_SQL_INSTANCE` | `compact-gadget-449609-h1:REGION:edzul-learn` (staging/prod instance names differ) |
| `DEEPSEEK_API_KEY` / `DEEPSEEK_BASE_URL` / `DEEPSEEK_MODEL` | Generate |
| `EMBEDDING_PROVIDER` / `EMBEDDING_MODEL` | `google` / `text-embedding-004` (768-d) — K17 |
| `ALLOWED_GCS_PREFIX` | `company/learn/` |
| `INGEST_JOB_NAME` | `edzul-learn-ingest` |
| `INGEST_JOB_REGION` | same region as Cloud SQL (pick in L5; default `asia-south1`) |

`DATABASE_URL` examples (app code always reads this one var; do not branch on `NODE_ENV` for DSN parsing beyond Cloud SQL socket):

| Env | Example |
|---|---|
| Local TCP (Cloud SQL Auth Proxy or Postgres.app) | `postgresql://learn:pass@127.0.0.1:5432/learn` |
| Optional laptop/staging Supabase | `postgresql://postgres:pass@db.<ref>.supabase.co:5432/postgres?sslmode=require` |
| Cloud Run → Cloud SQL unix socket | `postgresql://learn:pass@/learn?host=/cloudsql/compact-gadget-449609-h1:asia-south1:edzul-learn-staging` |

SQLAlchemy / psycopg pool: **API `pool_size=2`, `max_overflow=3`** (≤ 5). **Job `pool_size=1`, `max_overflow=0`**. Staging `f1-micro` ≈ 25 connections; API `minScale=0` plus one Job must stay under that.

Postgres: **Cloud SQL for PostgreSQL 15+** with `cloudsql.enable_pgvector` / `CREATE EXTENSION vector` and `pg_trgm`. Confirm in L5.

IAM (v1, same GCP project `compact-gadget-449609-h1`):

| Identity | How it authenticates | Roles / conditions |
|---|---|---|
| EduX Vercel (existing) | JSON key in `GCS_SERVICE_ACCOUNT_JSON` — SA email `school-management-application@compact-gadget-449609-h1.iam.gserviceaccount.com`. **Local HMAC sign**, not `signBlob`. | Existing bucket objectCreator / objectAdmin used today. No new `iam.serviceAccounts.signBlob`. Moving to Workload Identity Federation is a later change (then add signBlob and stop shipping the key JSON). |
| Learn Cloud Run SA `edzul-learn-api@…` | Dedicated runtime SA | `roles/cloudsql.client`; Secret Manager secretAccessor on Learn secrets; `run.jobs.run` on job `edzul-learn-ingest`; storage objectViewer **with IAM Condition** (below). |
| Ingest Job SA `edzul-learn-job@…` | Job service account | `roles/cloudsql.client`; secretAccessor (embed key); same storage objectViewer condition. No JWT signing. |
| EduX Learn caller SA `edzul-learn-bff@…` | JSON key in Vercel `LEARN_CALLER_SA_JSON` (separate from the GCS upload key) | **`roles/run.invoker`** on the Learn **service** only. BFF uses it to mint an OIDC ID token (`audience` = `https://learn-…run.app`). Local dev does not need this key. |

IAM Condition CEL on the Learn viewer binding (prefix-conditional object get — not a one-line role):

```
resource.name.startsWith(
  "projects/_/buckets/school-management-uploads/objects/company/learn/"
)
```

Cloud Run **auth (K15) — exact L5 flags** (do not IP-allow-list Vercel):

```bash
gcloud run deploy edzul-learn \
  --ingress=all \
  --no-allow-unauthenticated \
  --region=asia-south1 \
  --service-account=edzul-learn-api@compact-gadget-449609-h1.iam.gserviceaccount.com

gcloud run services add-iam-policy-binding edzul-learn \
  --region=asia-south1 \
  --member=serviceAccount:edzul-learn-bff@compact-gadget-449609-h1.iam.gserviceaccount.com \
  --role=roles/run.invoker
```

- `--ingress=all`: Vercel’s changing egress can reach the URL. `--ingress=internal` would require a VPC connector EduX does not have.
- `--no-allow-unauthenticated`: unauthenticated `curl` → 403 from the Cloud Run front end, before FastAPI.
- `/v1/health` is still behind invoker IAM. Uptime checks use a GCP synthetic monitor that has `run.invoker`, or hit Cloud Run’s built-in health (not a public probe).
- BFF (`lib/backend/modules/learn/learn-client.js`): mint ID token with `LEARN_CALLER_SA_JSON`, set `Authorization: Bearer <id_token>`, set `X-EdZul-Authorization: Bearer <erp-jwt>`.
- Learn FastAPI reads the ERP JWT **only** from `X-EdZul-Authorization` (never from `Authorization` in prod).
- Local: `LEARN_REQUIRE_OIDC=false` and `LEARN_API_URL=http://127.0.0.1:8000`; BFF sends only the ERP JWT as `Authorization` (dev convenience).

#### Cloud Run Job enqueue (L3 + L5 — not “infra later”)

| Knob | Value |
|---|---|
| Job name | `edzul-learn-ingest` |
| Region / project | `asia-south1` / `compact-gadget-449609-h1` |
| Image | **Same image** as the API; Job command overrides to `python -m jobs.ingest_job` |
| Args | `--job-id=<uuid>` (the `ingest_jobs.id` already committed) |
| CPU / memory | **2 vCPU / 2 GiB** minimum (PyMuPDF on a 150 MB / 350-page NCERT) |
| Task timeout | **30 minutes** (Cloud Run Jobs default is 10 min — must set) |
| `maxRetries` | **0**. Idempotency is a lease on the row, not a retry storm. |
| Execute API | Cloud Run Admin v2 `jobs.run` (equivalent `gcloud run jobs execute edzul-learn-ingest --args=--job-id=<uuid> --region=asia-south1`) |

Protocol:

Partial unique index: `UNIQUE (idempotency_key) WHERE status IN ('queued','running')`. Terminal rows (`failed` / `succeeded` / `needs_review`) do **not** block a new insert. Same key after `needs_review` → reindex is a **new job**.

1. Reclaim zombies: `UPDATE ingest_jobs SET status='failed', error='lease expired' WHERE status='running' AND leased_at < now() - interval '35 minutes'`. (Job timeout is 30 min; 35 min is the reclaim.)
2. Compute idempotency key = `sha256(bookId + gcsUri + chapterMapCanonical)`. If a **active** row (`queued`/`running`) with that key exists → return that `jobId` (double-click).
3. Allocate draft revision (see ingest): one unpublished draft per book. `INSERT ingest_jobs (…, status='queued', idempotency_key, requested_by)`. Allowed when the previous row with that key is terminal.
4. **Then** `jobs.run`. If execute fails: `UPDATE … SET status='failed', error='jobs.run failed: …'`. Never leave `queued` forever.
5. Job process:  
   `UPDATE ingest_jobs SET status='running', lease_owner=$task, leased_at=now() WHERE id=$1 AND status='queued'`.  
   If 0 rows, try reclaim: `… WHERE id=$1 AND status='running' AND leased_at < now() - interval '35 minutes'`. Still 0 → exit 0 (another worker owns it). Do **not** take `failed` here; failed is a new insert.
6. On success: `status='succeeded'` or `needs_review`; **`books.status` unchanged**.
7. On exception: `status='failed'`; do not delete the published revision.

### Retrieval design

This is the product core. Search **always** applies `board` (**default CBSE** until a second `boards` row is `published`) + **grade** + **subject** + `language='en'` before any vector lookup. Both grade and subject must be present on the Learn request (question text, lastScope, **BFF enrollment default**, or `ask_user`). Learn does **not** invent grade from `TOPIC_HINTS`. The BFF may fill `scope.grade` from Prisma (below) before calling Learn.

```mermaid
flowchart TD
  Q[Question + history + lastScope] --> P[Parse grade, subject, chapter no/title, topic, intent]
  P --> M{grade and subject resolved?}
  M -->|no| ASK[ask_user: missingPrompt]
  M -->|yes| CH{chapter named or lastScope.chapter and follow-up?}
  CH -->|yes| RC[Resolve chapter in that book/grade/subject]
  RC --> C1{0 / 1 / many?}
  C1 -->|0| NF[No such chapter]
  C1 -->|many| ASK2[ask_user: which chapter?]
  C1 -->|1| VS1[Vector search chunks WHERE chapter_id]
  CH -->|no topic only| CT[Search chapter titles + optional chunk probe in grade+subject]
  CT --> T1{confident single chapter?}
  T1 -->|yes| VS1
  T1 -->|several close| ASK2
  T1 -->|none| VS2[Vector search all chunks in grade+subject, group by chapter]
  VS1 --> GEN[DeepSeek: ONLY these chunks + cite]
  VS2 --> GEN
  GEN --> OUT[answer + citations + resolved scope]
```

**Resolution rules**

| User says | Behavior |
|---|---|
| “Explain Chapter 6, Class 9 Science” | Parse grade=9, subject=Science, chapter number=6 (`parseChapterNumber`). If exactly **one published book** exists for that grade+subject, auto-pick it and retrieve **that chapter’s live chunks only**. If two published books (textbook + exemplar) both have `chapters.number=6`, `ask_user` with labels `{bookTitle} · Ch. {n} · {chapterTitle}`. |
| “Explain photosynthesis, Class 9 Science” | Filter grade+subject. Search chapter titles and a small chunk probe. If one chapter wins by a margin (see scoring), retrieve it. If two are close, ask “which one?” with picker-compatible option rows. |
| “Explain photosynthesis” (no grade/subject, no prior) | BFF may set `scope.grade` from current enrollment. Subject still missing → Learn `ask_user` / `missingPrompt()` for subject only. If enrollment grade is unknown, ask for **both**. Do **not** fill Class 9 Science from `TOPIC_HINTS`. |
| “No, Class 10” / “Explain photosynthesis Class 10” | Explicit `parseGrade` **wins** over the BFF enrollment default and over lastScope. |
| “2” after a which-chapter prompt | Resolve against `_learnPending.candidates[1]` (1-based index the picker sends). Not a new topic parse. |
| “What about the activities?” (follow-up, no pending) | `isFollowUp` true → reuse last grade/subject/**chapter**. |
| Greeting | Short Learn blurb; no retrieve. |

**Parser in `app/retrieve/scope.py` (do not keep a second parser in Node).** Port only what is safe; the rest is new:

| Function | Source | Change vs Node |
|---|---|---|
| `parseGrade` (7–12) | port | Same regexes |
| `parseSubject` + `SUBJECT_CANON` | port | Same |
| `parseIntent` | port | Same |
| `isFollowUp`, `topicFromQuestion`, `missingPrompt` | port | Same |
| `parseHistoryContext` | port **without** applying hint grade/subject | History may refill last explicit grade/subject/chapter, not `TOPIC_HINTS` |
| `inferHint` / `TOPIC_HINTS` | port as **topic-only** | May set `topic` (e.g. photosynthesis). **Must not** set `grade` or `subject`. The live file does `grade = parseGrade(...) \|\| prior.grade \|\| hint?.grade` and only asks when `if (!subject)` — **do not copy that gap**. Require **both** grade and subject before any SQL. Enrollment default is applied **in the EduX BFF**, then sent as `scope.grade` — Learn treats it like any other scope hint (explicit parse still wins). |
| `parseChapterNumber` / `parseChapterTitle` | **new** (nothing to port) | See regexes below |

`parseChapterNumber` / `parseChapterTitle` (L4):

```text
\b(?:ch(?:apter)?\.?\s*|ch\s*)(\d{1,2})\b     → number   # Chapter 6, Ch. 6, ch 6
\bchapter\s+(one|two|…|twelve)\b               → number   # optional word form
\bchapter\s+["“]?([^"”\n]{3,80})["”]?          → title    # Chapter "Tissues"
```

If both number and title are present, resolve by number first, then confirm title trigram; mismatch → `ask_user`.

**When a grade+subject has two published books:** never pick silently unless the user named the book title (`ncert`, `exemplar`, edition year) or lastScope already has `bookId`. Option `name` / `label` **must** include the book title (picker contract below).

**Scoring (topic → chapter)**

1. Embed the topic query once.
2. If the chapter has a non-null `title_embedding` (ingest embeds titles in the same Job; `PATCH` title re-embeds): `chapter_title_score` = cosine(query, title_embedding) among **published-revision** chapters in that grade+subject.
3. `chunk_probe_score` = max cosine among top-3 **live** chunks per chapter (same filter).
4. Combined = `0.6 * title + 0.4 * probe` when a title vector exists; **if TOC failed / `unassigned` / null title embedding, skip title scoring** and use probe only, or skip auto-pick and either run grade+subject chunk search or `ask_user`. Never auto-pick an `unassigned` chapter.
5. If `best - second >= 0.08` **or** `best >= 0.78` and second `< 0.70` → auto-pick.
6. If top-N within 0.08 → `ask_user` (picker rows below).
7. If `best < 0.45` → “I could not find that in Grade {n} {subject}.” Do not retrieve a random chapter.

Thresholds are starting points; log scores and tune after the first 20 NCERT books.

**“Which chapter?” picker — must match live ZAI UI**

`components/zai/zai-chat-area.tsx` `extractDisambiguationOptions` labels a row from `name`, `firstName`/`lastName`, or `label` — **not** `title`. A click calls `onSend(String(n))` (e.g. `"2"`). School ZAI then reads `queryUsed._zaiPending` via `readPendingState` in `app/api/query-bot/route.ts`. Learn **does not** use `_zaiPending`. Instead:

1. Learn `ask_user` `data` rows **must** include:
   - `option`: 1-based index (picker displays this)
   - `name` **and** `label`: `"{bookTitle} · Ch. {n} · {chapterTitle}"` (so the existing renderer works)
   - `chapterId`, `bookId`, `grade`, `subject` (for the BFF to persist)
2. EduX BFF persists on the assistant `ZaiMessage.queryUsed`:

```json
{
  "surface": "academics",
  "learnScope": { "board": "cbse", "grade": 9, "subject": "Science" },
  "_learnPending": {
    "candidates": [
      { "index": 1, "chapterId": "…", "bookId": "…", "title": "Science · Ch. 6 · Tissues" }
    ],
    "originalQuestion": "Explain photosynthesis, Class 9 Science",
    "scope": { "board": "cbse", "grade": 9, "subject": "Science" }
  }
}
```

3. Next turn: BFF loads last assistant `_learnPending`. If the new question is a bare integer / `"option N"` matching `candidates[].index`, it sends `scope.chapterId` (and `bookId`) plus `originalQuestion` as `question` (or sends `pending` to Learn). Learn also accepts a numeric reply against that pending set if the BFF forwards `_learnPending`.
4. GET `/api/query-bot` strips `queryUsed` unless `ZAI_DEBUGGING` — **that is fine**. Pending lives on the last assistant row **in the database**; the BFF reads it server-side the same way `readPendingState` does, not from the browser.
5. Specified in **L4 + E2**, not implied UI magic.

**Vector query shape**

```sql
SELECT c.id, c.text, c.page_start, c.page_end,
       ch.number, ch.title, b.grade, b.subject, b.title AS book_title,
       1 - (c.embedding <=> $query::vector) AS score
FROM chunks c
JOIN chapters ch ON ch.id = c.chapter_id AND ch.revision = c.revision
JOIN books b ON b.id = ch.book_id
WHERE b.status = 'published'
  AND c.live = TRUE
  AND ch.revision = b.revision
  AND b.language = 'en'
  AND b.board_slug = $board
  AND b.grade = $grade
  AND b.subject_canon = $subject
  AND ($chapter_id::uuid IS NULL OR c.chapter_id = $chapter_id)
ORDER BY c.embedding <=> $query::vector
LIMIT 8;
```

Isolation is the **join `WHERE`**, not a filtered/partial HNSW. Grade/subject live on `books`; `chunks_filter_idx` is `(book_id, chapter_id, live)`. pgvector HNSW on `chunks.embedding` is a global ANN; at ~70–100k chunks a post-filter is acceptable. Do **not** claim “partial HNSW” unless a later bake-off pins a pgvector version with iterative index scans and tests it. Optional later: denormalize `grade` / `subject_canon` onto `chunks` for a tighter bitmap. L4 **must** include a two-grade corpus test (Class 10 chunk never returned for Class 9).

**Generation contract** (move from `academics-llm.js`)

- System: *Teach from the excerpts only. If they are not enough, say so. Do not invent page numbers, marks, or facts. Write Markdown for a student at that grade.*
- User payload: grade, subject, topic, question, `SOURCE i (Grade · Subject · Chapter title): text`.
- Temperature 0.2, `max_tokens` 1400.
- **Learn always appends a deterministic Sources block in code** (not the model). Format:

```markdown
### Sources
- Grade 9 · Science · Ch. 6 Tissues (pp. 69–72)
```

- Structured `citations[]` is also returned. The Learn BFF (`/api/learn/ask`) **always** echoes `citations` on answers (unlike `/api/query-bot`, which only echoes `data` when debugging or `ask_user`). Persist `queryUsed.learnCitations`. E5 adds a small citation chip under the assistant bubble; markdown Sources remain the reload-safe channel because GET history drops `resultData` unless `isZaiDisambiguationRows`.
- Intents `question` / `paper` / `path` / `images` keep the same instructions as `systemFor()` today.

**Hard isolation**

- Learn tools/SQL never touch EduX Prisma.
- School MCP tools never accept a textbook id.
- One ZAI thread should not mix surfaces: on `ZaiSurfaceSwitch` change, start a new chat (already hinted in `zai-chat-area.tsx`). BFF `/api/learn/ask` ignores any school-data `queryUsed` Prisma blobs.

### Ingest / split

v1 accepts:

1. **Full-book PDF** on an **existing** `bookId` + optional chapter map `{number, title, startPage, endPage}[]`.
2. **Single-chapter PDF** attached to that same `bookId` (admin already chose the chapter).

The company UI creates the catalog row first (`POST /v1/catalog/books`), then uploads, then ingests with that `bookId`. Ingest does not invent a second book.

**Language (v1):** `books.language` defaults to `'en'`. `POST /v1/ingest` and `POST /v1/catalog/books` **400** if `language` is set and not `en`. The Job refuses non-English objects. Ask always adds `AND b.language = 'en'`. Hindi-medium books are a later ingest pass; do not drop the column.

**Draft revision allocation (one unpublished draft per book):**

- `books.revision` = last **published** revision (`0` = never published).
- `books.draft_revision` = in-flight draft, or `NULL`.
- New ingest when `draft_revision IS NULL`: set `draft_revision = revision + 1` and write chapters/chunks at that revision.
- New ingest when `draft_revision IS NOT NULL`: **409** unless the client sends `replaceDraft=true` (the UI reindex / “replace this draft” path). Replace deletes `chapters` and `chunks` where `revision = draft_revision` (never `live=TRUE` rows) and reuses the same `draft_revision` number.
- Two pre-publish jobs therefore cannot both write `revision=1`.

Job steps:

1. Head-object on GCS; abort if `> 150MB` or not PDF (defense in depth — signer already set `x-goog-content-length-range`).
2. Extract text per page (PyMuPDF preferred for NCERT layout; pypdf fallback).
3. If chapter map provided → slice pages.
4. Else parse TOC (bookmark outline, then a “Contents” page regex). If TOC confidence is low, insert one chapter with `number = 0` (unassigned sentinel, **not** NULL) on `revision = draft_revision` and mark the job `needs_review`. Admin fixes the page map and **reindex** (`replaceDraft=true`). Do not embed a useful title vector for `number=0`; skip title scoring (see retrieval).
5. Chunk ~600–900 tokens, 80-token overlap, never cross chapter boundaries.
6. Embed **chunk texts and chapter titles** in the same Job. Write **new** `chapters` rows with `revision = draft_revision` (do not UPDATE published chapter rows). `PATCH /v1/catalog/chapters/{id}` is allowed only when `chapters.revision = books.draft_revision`; it re-embeds that title only.
7. Write `chunks` rows with `revision = draft_revision`, `live = FALSE`, `chapter_id` pointing at those draft chapter rows. **Do not** change `books.status`. **Do not** delete `live=TRUE` rows.
8. Job ends `succeeded` or `needs_review`. Ask still serves `books.revision` (published), not `draft_revision`.

Never extract inside `POST /v1/ask` or inside the Next.js BFF.

#### Publish and rollback SQL (K16)

`live` marks the currently served **chunks**. Ask joins `chapters` with `ch.revision = b.revision` so draft titles never leak. Unique live pair: `UNIQUE (chapter_id, ordinal) WHERE live`. Chapters are versioned: `UNIQUE (book_id, number, revision)` with `number` default `0` (unassigned), never NULL.

**Publish** (`POST /v1/catalog/books/{id}/publish`) promotes `draft_revision` only (body optional `{ "revision": N }` must equal `draft_revision` or 400):

```sql
BEGIN;
-- require a finished draft (succeeded or needs_review accepted only after QA unblocks)
-- 1. Archive currently live chunks
UPDATE chunks SET live = FALSE
 WHERE book_id = $book AND live = TRUE;

-- 2. Promote this revision's chunks (they already point at this revision's chapter rows)
UPDATE chunks SET live = TRUE
 WHERE book_id = $book AND revision = $N;

UPDATE books
   SET status = 'published',
       revision = $N,
       draft_revision = NULL,
       updated_at = now()
 WHERE id = $book;

-- 3. Keep N and N-1 only
DELETE FROM chunks   WHERE book_id = $book AND revision < $N - 1;
DELETE FROM chapters WHERE book_id = $book AND revision < $N - 1;
COMMIT;
```

**Unpublish** (hide from ask, keep bytes):

```sql
UPDATE books SET status = 'draft' WHERE id = $book;
-- books.revision / chunks.live stay; ask filters books.status = 'published'
```

**Rollback to N-1** (`POST /v1/catalog/books/{id}/rollback`):

```sql
BEGIN;
UPDATE chunks SET live = FALSE WHERE book_id = $book AND live = TRUE;
UPDATE chunks SET live = TRUE  WHERE book_id = $book AND revision = $N - 1;
UPDATE books
   SET status = 'published',
       revision = $N - 1,
       draft_revision = NULL
 WHERE id = $book;
DELETE FROM chunks   WHERE book_id = $book AND revision = $N;
DELETE FROM chapters WHERE book_id = $book AND revision = $N;
COMMIT;
```

If N-1 does not exist, rollback returns 409. First ingest of a new book: publish is still explicit after QA. A bad re-ingest cannot auto-overwrite the live corpus or mutate published chapter titles.

### Capacity (order-of-magnitude)

| Item | Estimate |
|---|---|
| CBSE NCERT 7–12, core subjects | ~80–120 books |
| Pages / book | 150–350 |
| Chunks / book | 300–800 |
| Embedding dims | 768 (text-embedding-004) |
| Vector storage | `120 books × 600 chunks × 768 × 4 B ≈ 220 MB` + HNSW ≈ **< 1 GB** |
| Embed cost (one-time) | `120 × 600 × 700 tokens ≈ 50M tokens` → well under $5 on current Google/OpenAI list prices |
| Ask QPS v1 | tens of schools, **< 5 QPS** sustained |
| Ask p95 budget | retrieve ≤ 400 ms + DeepSeek ≤ 3 s → **p95 < 4 s** warm |
| Cold start | Cloud Run Python 2–6 s → **L6** sets prod `minScale=1`. L5 staging stays `minScale=0`. |
| Ingest wall time | 1–8 min / book (extract bound) |
| Cloud SQL | staging `f1-micro` ~$8–10; prod small dedicated ~$50–80 (no HA in v1 unless SLA says so) |

---

## API / Interface Changes

### Learn service (new repo)

**Auth headers (must match K15 / L1 / E2a):**

| Env | `Authorization` | ERP identity | `/v1/health` |
|---|---|---|---|
| **Prod / staging Cloud Run** | Google OIDC ID token (`run.invoker`, audience = service URL) | `X-EdZul-Authorization: Bearer <EduX JWT>` | Behind invoker IAM — **not** anonymously public |
| **Local** (`LEARN_REQUIRE_OIDC=false`) | EduX JWT (dev convenience) | same `Authorization` header | Open on `127.0.0.1` only |

A raw ERP JWT in `Authorization` against Cloud Run is **403** at the front end (the token is not a Google identity). FastAPI in prod reads the ERP JWT **only** from `X-EdZul-Authorization`.

#### `POST /v1/ask`

Tenant JWT only (`userType === 'tenant'` and non-null `tenantId`). Company is always 403 here (K9). Reachable in prod only via the EduX BFF, which presents a Google ID token (`run.invoker`, K15).

```json
{
  "question": "Explain photosynthesis, Class 9 Science",
  "conversationHistory": [
    { "role": "user", "content": "..." },
    { "role": "assistant", "content": "..." }
  ],
  "scope": {
    "board": "cbse",
    "grade": 9,
    "subject": "Science",
    "bookId": null,
    "chapterId": null,
    "chapterNumber": null
  },
  "pending": {
    "candidates": [
      { "index": 1, "chapterId": "…", "bookId": "…", "title": "Science · Ch. 6 · Tissues" }
    ],
    "originalQuestion": "Explain photosynthesis, Class 9 Science"
  }
}
```

`scope` is a **hint**. Precedence in Learn: (1) grade/subject/chapter parsed from this `question`, (2) else `scope.*` from the BFF (last turn and/or **enrollment default**), (3) else `ask_user`. If `pending` is present and `question` is a bare index (`"2"`), Learn binds `candidates[1]` and retrieves that `chapterId` using `originalQuestion` as the topic. Learn must not read `tenantId` from this body. Optional `scope.gradeSource`: `"question" | "scope" | "enrollment"` is for logs only.

```json
{
  "action": "answer",
  "summary": "Markdown…",
  "citations": [
    {
      "grade": 9,
      "subject": "Science",
      "chapterNumber": 6,
      "chapterTitle": "Tissues",
      "bookTitle": "Science",
      "pageStart": 69,
      "pageEnd": 72,
      "score": 0.84
    }
  ],
  "scope": {
    "board": "cbse",
    "grade": 9,
    "subject": "Science",
    "chapterId": "…",
    "chapterNumber": 6,
    "bookId": "…"
  },
  "data": null,
  "meta": { "path": "retrieve:chapter", "chunkCount": 6, "latencyMs": 1820 }
}
```

`action` is `answer` | `ask_user`. For `ask_user`, `data` is option rows that satisfy `isZaiDisambiguationRows`: each row has `option` (index) **and** `name` (and `label`) equal to `"{bookTitle} · Ch. {n} · {chapterTitle}"`, plus `chapterId` / `bookId`.

On `answer`, `summary` already includes the deterministic Sources block; `citations` is always populated.

Errors: `401` bad/missing JWT, `403` company or missing `tenantId`, `503` index not ready.

#### `POST /v1/ingest`

Company only.

```json
{
  "bookId": "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
  "gcsUri": "gs://school-management-uploads/company/learn/cbse/9/science/ncert-science-2024/full_1710500000.pdf",
  "replaceDraft": false,
  "chapter": { "number": 6, "title": "Tissues" },
  "chapterMap": [
    { "number": 1, "title": "Matter in Our Surroundings", "startPage": 1, "endPage": 18 }
  ]
}
```

- **`bookId` is required** when the catalog row already exists (the v1 UI always creates it first). If a rare metadata-only ingest is added later, upsert on the **non-null** natural key `(board_slug, grade, subject_canon, title, edition, language)` with `edition` default `''` (not NULL — Postgres `UNIQUE` treats NULLs as distinct).
- `replaceDraft` (default false): required `true` to replace an existing `books.draft_revision` (reindex after `needs_review`). Otherwise 409.
- `chapter` XOR full-book: exactly one of (`chapter` set) or (`chapter` omitted = whole PDF). Both set or a single-chapter PDF without `chapter` → **400**.
- `chapterMap` optional (full book only).
- Single-chapter PDF **must** attach to that `bookId`.

Response: `{ "jobId": "…", "status": "queued", "bookId": "…" }`. Does not publish.

Reject if `gcsUri` is not `gs://$GCS_BUCKET_NAME/company/learn/…`.

#### `GET /v1/ingest/{jobId}`

`queued | running | succeeded | failed | needs_review` plus `pages`, `chapters`, `chunks`, `error`.

#### Catalog (company write, tenant read-only for published)

- `GET /v1/catalog/boards`
- `GET /v1/catalog/books?board&grade&subject&status`
- `GET /v1/catalog/books/{id}` (chapters + ingest revisions)
- `POST /v1/catalog/books` (metadata only, no PDF)
- `PATCH /v1/catalog/chapters/{id}` (title, page range → may mark `stale`)
- `POST /v1/catalog/books/{id}/reindex`
- `POST /v1/catalog/books/{id}/publish` | `/unpublish` | `/rollback`

Tenant `/v1/ask` only sees `status='published'`.

#### `GET /v1/health` / `GET /v1/ready`

`health` = process up. `ready` = can `SELECT 1` and embedding dimension matches. On Cloud Run both are **behind `run.invoker`** (K15) — not an anonymous public probe. Uptime uses a GCP synthetic monitor with invoker, or Cloud Run’s built-in probe. Locally they are open on `127.0.0.1`.

### EduX Next.js BFF

#### Tenant: `POST /api/learn/ask`

New `app/api/learn/ask/route.ts`.

```ts
export const maxDuration = 60 // Vercel Pro / Fluid; Hobby default is 10s — Pro is a ship requirement
```

This repo’s `vercel.json` does **not** set `maxDuration` today. Without the export, Pro default is 15 s and Hobby is 10 s. Learn’s own deadline is **45 s**; the BFF must outlive that.

1. If `LEARN_API_URL` is empty → **503** (server-only env; does not hide the client switch).
2. `getQueryBotUser` + `requireTenantQueryBotUser` — company **403** `COMPANY_TENANT_FORBIDDEN`. No company-ask exception.
3. `Guard.anyAction(req, ['query-bot:ask', 'parent-portal:access'])` — **same allow-list as school ZAI**. Parents who can open ZAI get Learn With Zai. No extra permission.
4. Persist user message on `ZaiChat` / `ZaiMessage` (create chat if needed). Learn threads reuse this table; GET/DELETE stay on `/api/query-bot` (same list). Surface-change already calls `createNewChat` on `/zai` and the floating widget so school and Learn turns do not mix in one thread.
5. Load last assistant `queryUsed.learnScope` and `queryUsed._learnPending`.
6. **Enrollment grade default (Prisma, BFF only):** if this question has no parsed grade (simple port of `parseGrade` in the BFF, or “no explicit Class/Grade N”) **and** lastScope has no grade:
   - Student user: current academic-year enrollment for `userId` → map grade name/number to 7–12.
   - Parent: same, for the already-selected `studentId` (school ZAI child picker). If no child selected, skip default.
   - Staff with no student context: skip default.
   - Unmapped grade (KG, Class 5, etc.): skip default.
   Set `scope.grade` and `scope.gradeSource = "enrollment"` when a mapping exists. **Do not** send `studentId` or names to Learn.
7. `learn-client.js`: mint Google ID token with `LEARN_CALLER_SA_JSON` (`audience` = `LEARN_API_URL` origin). `fetch(LEARN_API_URL + '/v1/ask', { headers: { Authorization: 'Bearer ' + idToken, 'X-EdZul-Authorization': 'Bearer ' + erpJwt, 'X-Request-Id': … } })`. Do not mint a new ERP token. Do not send `tenantId` in JSON. Forward `pending` and `scope` (including enrollment grade). Local (`LEARN_REQUIRE_OIDC=false`): send only the ERP JWT as `Authorization`.
8. Persist assistant `summary`, `resultData` (picker rows on `ask_user`), `queryUsed: { surface: 'academics', learnScope, learnCitations, learnMeta, _learnPending? }`.
9. Return JSON: `chatId`, `summary`, `action`, `needsDisambiguation`, `citations` **always** on answer, `data` when `ask_user` (picker) or debug.

Learn still requires grade+subject before retrieve. Explicit “Class 10” / “no, Class 10” in the question overrides the enrollment default (Learn parse wins).

**Do not** send Learn traffic through `runZaiPipeline` / `runAcademicsPipeline`. Those stay dead code until deleted.

#### Company: `/api/platform/learn/*`

| Method | Path | Role |
|---|---|---|
| POST | `/api/platform/learn/uploads/presigned-url` | Sign hierarchical GCS key (length-range + resumable session for >8 MB) |
| GET | `/api/platform/learn/uploads/preview` | Company-only **signed GET**, TTL **1 hour**, `action: "read"`, same `company/learn/` prefix check. Company host only. |
| POST | `/api/platform/learn/ingest` | Proxy `POST /v1/ingest` |
| GET | `/api/platform/learn/ingest/[jobId]` | Proxy job status |
| GET/POST/PATCH | `/api/platform/learn/catalog/...` | Proxy catalog (land in **E2a**, not only E4) |

`company-boundary.js` already treats `/api/platform` as company-only. No allow-list change required if we nest here. Still add an explicit comment in that file.

Guards: `assert` company user + `tenants:write` for mutate, `tenants:read` for GET.

### UI changes (this repo)

| File | Change |
|---|---|
| `hooks/use-nav-groups.ts` | Company item **Textbooks** → `/textbooks` |
| `lib/rbac/route-permissions.ts` | `/textbooks` view/create/edit |
| `app/(dashboard)/textbooks/page.tsx` | Book table: board, grade, subject, status, last ingest |
| `app/(dashboard)/textbooks/[bookId]/page.tsx` | Metadata, chapter list, upload, job poll, publish, **PDF preview** (iframe/new tab via 1 h signed GET) |
| `components/textbooks/*` | Upload dialog (PDF), chapter-map editor |
| `lib/api/learn.ts` | Client for `/api/platform/learn` and `/api/learn/ask` |
| `hooks/use-zai-chat.ts` | If surface is `academics`, `POST /api/learn/ask` instead of `/api/query-bot`. Still lists chats via GET `/api/query-bot`. Company session remains a no-op. |
| `lib/zai/surfaces.ts` | Keep **hard-coded / `NEXT_PUBLIC_ZAI_ACADEMICS_ENABLED`**. Client cannot see `LEARN_API_URL`. Update the comment (today: “until `NCERT_MCP_URL` is ready”) to “until Learn has a published book and the public flag is on.” |
| `lib/backend/modules/query-bot/feature-flags.js` | Server copy of the same public flag for any RSC; do **not** derive from `LEARN_API_URL`. |
| `components/zai/zai-welcome.tsx` | Existing `ACADEMICS_PROMPTS` stay |
| `components/zai/zai-chat-area.tsx` | Citation chips from `citations` on Learn answers (E5). Picker already works if rows have `name`. |
| `.env.example` | `LEARN_API_URL=` (server); `NEXT_PUBLIC_ZAI_ACADEMICS_ENABLED=false`; comment that `NCERT_MCP_URL` is deprecated |

School ZAI files (`orchestrator.js` MCP path, `mcp/**`) are **not** modified except ignoring academics.

### Env changes (EduX)

| Variable | Action |
|---|---|
| `LEARN_API_URL` | New **server** env. Staging/prod Cloud Run URL. Empty = BFF 503. Never `NEXT_PUBLIC_*`. |
| `LEARN_CALLER_SA_JSON` | New **server** env. Base64 JSON key for `edzul-learn-bff@` (OIDC ID token). Required when `LEARN_API_URL` is a Cloud Run URL. Unused locally. |
| `NEXT_PUBLIC_ZAI_ACADEMICS_ENABLED` | New **client** flag. Default `false`. E5 (staging) / E5-prod flips it after that env has ≥1 published book. `surfaces.ts` reads this (or stays a code constant until the first flip). |
| `NCERT_MCP_URL` | Deprecated. Do not set in Vercel. |
| `JWT_SECRET` | Unchanged; must match Learn Secret Manager. |
| GCS vars | Unchanged (`GCS_SERVICE_ACCOUNT_JSON` remains the signer). |

---

## Data Model Changes

### EduX Prisma

**No new tables required for v1** if we persist only `ZaiMessage.queryUsed.learnScope` and optional `Upload` rows.

Optional (only if product wants ingest history when Learn is down):

```prisma
model LearnIngestPointer {
  id        String   @id @default(uuid())
  jobId     String   @unique
  gcsUri    String
  bookId    String?
  status    String
  createdBy String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  @@map("learn_ingest_pointers")
}
```

Prefer **not** adding this until a real ops need appears. Company UI should read job state from Learn.

`ZaiChat.tenantId` stays **required**. Company users do not get Learn chats.

### Learn Cloud SQL (Alembic in the new repo)

```sql
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE boards (
  slug TEXT PRIMARY KEY,          -- 'cbse'
  name TEXT NOT NULL
);

CREATE TABLE books (
  id            UUID PRIMARY KEY,
  board_slug    TEXT NOT NULL REFERENCES boards(slug),
  grade         INT  NOT NULL CHECK (grade BETWEEN 7 AND 12),
  subject       TEXT NOT NULL,           -- display
  subject_canon TEXT NOT NULL,           -- 'Science', matches SUBJECT_CANON
  title         TEXT NOT NULL,
  edition       TEXT NOT NULL DEFAULT '',       -- never NULL; UNIQUE treats NULLs as distinct
  language      TEXT NOT NULL DEFAULT 'en',
  status          TEXT NOT NULL DEFAULT 'draft',  -- draft|published|archived
  revision        INT  NOT NULL DEFAULT 0,        -- last *published* revision; 0 = never published
  draft_revision  INT,                            -- in-flight draft; NULL if none
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (board_slug, grade, subject_canon, title, edition, language)
);

CREATE TABLE chapters (
  id              UUID PRIMARY KEY,
  book_id         UUID NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  revision        INT  NOT NULL,                 -- same number as chunks.revision
  number          INT  NOT NULL DEFAULT 0,       -- 0 = unassigned; never NULL
  title           TEXT NOT NULL,
  start_page      INT,
  end_page        INT,
  title_embedding VECTOR(768),
  UNIQUE (book_id, number, revision)
);

CREATE TABLE chunks (
  id          UUID PRIMARY KEY,
  chapter_id  UUID NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
  book_id     UUID NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  ordinal     INT  NOT NULL,
  text        TEXT NOT NULL,
  token_count INT,
  page_start  INT,
  page_end    INT,
  embedding   VECTOR(768) NOT NULL,
  revision    INT  NOT NULL,
  live        BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE UNIQUE INDEX chunks_live_ord_uidx
  ON chunks (chapter_id, ordinal) WHERE live;
CREATE INDEX chunks_filter_idx ON chunks (book_id, chapter_id, live);
CREATE INDEX chunks_revision_idx ON chunks (book_id, revision);
CREATE INDEX chunks_embedding_hnsw ON chunks
  USING hnsw (embedding vector_cosine_ops);
CREATE INDEX chapters_title_trgm ON chapters USING gin (title gin_trgm_ops);
CREATE INDEX books_gs_idx ON books (board_slug, grade, subject_canon, status);

CREATE TABLE ingest_jobs (
  id               UUID PRIMARY KEY,
  book_id          UUID REFERENCES books(id),
  gcs_uri          TEXT NOT NULL,
  requested_by     TEXT NOT NULL,          -- JWT userId
  status           TEXT NOT NULL,          -- queued|running|succeeded|failed|needs_review
  revision_written INT,                    -- books.draft_revision for this job
  idempotency_key  TEXT NOT NULL,
  lease_owner      TEXT,
  leased_at        TIMESTAMPTZ,
  chapter_map      JSONB,
  stats            JSONB,
  error            TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at      TIMESTAMPTZ
);
-- Only one *active* job per key. Terminal rows do not collide.
CREATE UNIQUE INDEX ingest_jobs_idemp_active_uidx
  ON ingest_jobs (idempotency_key)
  WHERE status IN ('queued', 'running');
```

**No `tenant_id` on books/chunks in v1.** If school notes ship later, add `owner_scope TEXT NOT NULL DEFAULT 'platform'` + nullable `tenant_id` and **require** `owner_scope='platform'` in the student ask query so a forgotten filter cannot mix notes.

### Migration strategy

1. Learn repo: Alembic from empty → this schema. Apply via Cloud SQL on first deploy (Cloud Run Job `alembic upgrade head` or a release step in L5).
2. Seed `boards(cbse)` and subject canon list. Board default for ask is CBSE until a second board is published (OQ 5 closed).
3. EduX: no Prisma migration unless we add `LearnIngestPointer`.
4. Reindex: changing embedding model or dimension is a **new column or new table** + Job, then swap. Do not `ALTER` 768→1536 in place. v1 is locked to `text-embedding-004` / 768 (K17).
5. Confirm Cloud SQL Postgres 15+ and `cloudsql.enable_pgvector` in L5. Set API pool 2–5 and Job pool 1 (K4).

Local/staging: developers may point `DATABASE_URL` at Supabase (enable `vector` in dashboard) or Cloud SQL Auth Proxy TCP. Prod is the unix-socket URL on Cloud Run. See env table for the three DSN shapes.

---

## Alternatives Considered

### A. Keep `ncert-mcp` as the retrieval API

Continue `ncert-client.js` → `NCERT_MCP_URL`, maybe wrap it on Cloud Run.

- **Pros:** Less new code; orchestrator already talks HTTP.
- **Cons:** No JWT, no owned catalog, no ingest job, incomplete product, two Python codebases. Retrieval filters and chapter disambiguation would still be rewritten.
- **Rejected.** Pause it (K2).

### B. Vectors + ingest inside this Next.js / Neon app

pgvector on the existing Neon DB; ingest in a Vercel cron or `app/api` route.

- **Pros:** One repo, one JWT story, no Cloud Run.
- **Cons:** Neon is the ERP database — a bad neighbor for HNSW build and 100-page PDF parse. Vercel payloads/timeouts cannot ingest a 80 MB PDF. Mixes school PII backup/restore with a textbook corpus. Violates the agreed split.
- **Rejected.**

### C. Separate Cloud Run admin site for upload

A small Flask/Next admin on the same Learn service.

- **Pros:** Learn owns its UX; no company-boundary work.
- **Cons:** Second login, second deploy, second design system. Founders asked for the picker **in EduX**. Cloud Run is not a first-class UI host for this company.
- **Rejected** for v1. Ops CLI remains an escape hatch.

### D. Overload `/curriculum` with PDF upload

Add a “textbook file” on `PlatformSyllabusSubject`.

- **Pros:** One company nav item.
- **Cons:** Different artifact (titles vs books), different import (XLSX vs PDF+Job), schools import curriculum into tenant syllabus plans — they must not import 100 MB PDFs into school modules.
- **Rejected** (K5). Sibling **Textbooks** page.

### E. Supabase as production database

- **Pros:** Free tier, dashboard, `vector` extension.
- **Cons:** Agreed: free is **local/staging only**. Prod data gravity, backups, and IAM should sit next to GCS/Jobs on GCP. App still uses `DATABASE_URL` so swapping is config, not a rewrite.
- **Rejected for prod.** Allowed for laptop and optional staging.

### F. LangGraph as the ask orchestrator on day one

- **Pros:** Nice later for multi-step “quiz me then explain”.
- **Cons:** Extra dependency before we have a stable filter+retrieve+cite loop. Does not replace MCP (school) or RAG (books).
- **Deferred.** Optional inside Learn after v1 quality is good.

### G. Public Cloud Run + short-lived `aud=edzul-learn` token (option B)

EduX mints a 15-min RS256/HS256 token; Learn is public.

- **Pros:** Other hosts could call Learn without IP allow-lists.
- **Cons:** Still shares or dual-publishes signing material; more code in the BFF; v1 has only one caller (EduX). A Learn leak of `JWT_SECRET` today forges the ERP if we forward the 24400h cookie to a public URL.
- **Rejected for v1.** Ship **K15**: Cloud Run `--no-allow-unauthenticated` + `roles/run.invoker` for `edzul-learn-bff@` (OIDC ID token). No Vercel IP allow-list (egress IPs change; this repo already documents that). Revisit a short-lived `aud=edzul-learn` mint only if a second non-EduX caller appears.

---

## Security & Privacy Considerations

### Threat model (abridged)

| Threat | Severity | Mitigation |
|---|---|---|
| Caller sends `tenantId` in body to see another school | High | Learn ignores body tenant. Ask requires JWT `userType=tenant` and non-null `tenantId`. Catalog is global anyway. |
| Company user uses Learn as a student | Medium | BFF `requireTenantQueryBotUser` 403s company. Learn `/v1/ask` also 403s `userType=company`. No `LEARN_COMPANY_ASK`. Cloud Run rejects callers without `run.invoker` (K15). |
| Tenant user hits ingest | High | `/v1/ingest` and `/api/platform/learn/*` require `userType=company`. `TenantCompanyForbiddenError` already covers `/api/platform`. A stolen tenant JWT presented directly to Learn still needs a Google ID token (`run.invoker`); Learn also 403s non-company on ingest. |
| Stolen ERP JWT presented to Learn URL | High | **K15:** unauthenticated Cloud Run 403. Only `edzul-learn-bff@` has `run.invoker`. Defense-in-depth ERP JWT check remains. |
| Any company JWT overwrites the NCERT corpus | High | BFF `Guard.action(..., 'tenants:write')` for ingest. Direct `/v1/ingest` still needs `run.invoker` + `userType=company`. Learn does **not** see `tenants:write` (no role catalog). |
| Arbitrary GCS path (`gs://other-bucket/secrets`) | High | Allow-list bucket + prefix `company/learn/`. Verify object exists with Learn SA (which cannot read other prefixes if IAM is tight). |
| JWT_SECRET mismatch / leak | High | One secret in Vercel + Secret Manager. Rotation = dual-publish then invalidate. Never log Authorization headers. |
| Public GCS URLs of copyrighted PDFs | High | No `allUsers` on `company/learn/`. Chat returns text chunks, not file URLs. Company preview is a **1 h signed GET** on the company host only. |
| Prompt injection via textbook text | Medium | Chunks are untrusted content. System prompt: treat excerpts as data. No tool-calling on the Learn generate path (no school MCP). |
| Cross-grade leakage via ANN | High | SQL `WHERE grade=? AND subject_canon=?` is mandatory. Tests must include a negative case (Class 10 chunk never returned for Class 9). |
| Mixing ERP PII into embeddings | High | Learn has no Prisma credentials. Separate `DATABASE_URL`. |
| Oversized PDF / zip bomb | Medium | 150 MB cap, PDF magic-byte check, Job timeout 30 min, page cap (e.g. 600). |
| SSRF from `LEARN_API_URL` | Low | Server-side env only; BFF does not take an upstream URL from the client. |

### Auth matrix

| Actor | Upload / ingest | Catalog write | Ask |
|---|---|---|---|
| Company user | Yes (BFF + `tenants:write`) | Yes (`tenants:write`) | **No** — not from EduX UI, not via a flag |
| Tenant staff / student (`query-bot:ask`) | No | No | Yes (published English books), via BFF. Enrollment grade default when the question omits grade. |
| Parent (`parent-portal:access`) | No | No | **Yes in v1** — same as staff. Same surface switch. Grade default from the selected child’s current enrollment. |
| Anonymous / direct internet | No | No | No (`run.invoker` + ERP JWT) |

JWT verification in Learn (`app/auth/jwt.py`, L1): read ERP JWT from `X-EdZul-Authorization` in prod; `jwt.decode(..., algorithms=["HS256"])` only; require `userId` + `userType`; require non-null `tenantId` on `/v1/ask`; clock skew 60 s. Ignore `email` / `permVersion` / `roleIds`. Do not implement the Prisma tenant fill from `http-auth.ts`. QA dogfood: sign in as a **tenant** user on a school host (Playwright → BFF). Local curl against `127.0.0.1:8000` with `LEARN_REQUIRE_OIDC=false`.

### Data handling

- Textbook PDFs: platform content, private bucket.
- Chat text: stays in EduX `zai_messages` (already tenant-scoped). Learn logs question length + scope, not full essays, at `info`.
- No student names needed for retrieve; do not send `studentId` to Learn (school ZAI only).

### NCERT copyright

Keep PDFs private; use for enrolled-student explanation, not a public download site. Legal review is an Open Question; engineering default is private object + cited excerpts only.

---

## Observability

### Logging

| Service | What | Do not log |
|---|---|---|
| EduX BFF | `userId`, `tenantId`, `chatId`, Learn `jobId` / status, latency, HTTP status | JWT, PDF bytes, full textbook text |
| Learn API | `userId`, `userType`, parsed scope, `path` (chapter vs topic), chunk count, scores of top-2 chapters, DeepSeek status, latency breakdown | Raw JWT, full chunk text at info (debug only) |
| Ingest Job | `jobId`, `gcsUri`, pages, chapters, chunks, embed batch errors | File contents |

Use structured JSON (`severity`, `message`, `jobId`, …) so Cloud Logging can parse it.

### Metrics (Cloud Monitoring)

- `learn.ask.count` {action, path, grade, subject}
- `learn.ask.latency_ms` histogram (parse / retrieve / generate)
- `learn.ask.empty_retrieve`
- `learn.ask.ask_user` {reason: missing_scope | which_chapter}
- `learn.ask.errors` {code}
- `learn.ingest.count` {status}
- `learn.ingest.duration_s`
- `learn.ready` (1/0)

### Alerting

| Condition | Severity | Action |
|---|---|---|
| `ready` failing 5 min (prod) | P1 | Page — ask will 503 |
| Ask 5xx > 5% / 10 min | P1 | Check DeepSeek + Cloud SQL |
| Ask p95 > 8 s warm | P2 | Embed/SQL or LLM timeout |
| Ingest `failed` spike or job OOM | P2 | PDF/split bug |
| Cloud SQL CPU > 80% / connections | P2 | Upsize (this is the $50–80 instance) |
| JWT `401` spike after deploy | P1 | Secret mismatch after rotation |

### Tracing

OpenTelemetry on Learn: one span per ask (parse, sql, embed-query, llm). BFF adds `X-Request-Id` (or uses Vercel’s) and Learn echoes it.

---

## Rollout Plan

### Feature flags

| Flag | Default | Effect |
|---|---|---|
| `LEARN_API_URL` empty | off | BFF returns **503**. Does not hide the client switch. |
| `NEXT_PUBLIC_ZAI_ACADEMICS_ENABLED` (or hard-coded `ZAI_ACADEMICS_ENABLED` in `surfaces.ts`) | `false` until first published book **in that environment** | Hides `ZaiSurfaceSwitch`. Flip in E5 (staging) and again in E5-prod. Never derive from `LEARN_API_URL`. |

Do not enable academics by pointing at `ncert-mcp`. There is no `LEARN_COMPANY_ASK`.

### Stages

1. **Learn repo + empty Cloud SQL (staging)** — `/v1/health`, JWT reject tests.
2. **Company UI + one Science 9 PDF** — ingest `needs_review` then publish. No student UI.
3. **Internal ask on staging tenant** — testers use **school logins** (tenant JWT). Golden questions: Chapter 6 named; “photosynthesis” topic; follow-up; missing grade; picker `"2"` after which-chapter. Flip `NEXT_PUBLIC_ZAI_ACADEMICS_ENABLED` on the **staging** Vercel projects only.
4. **L6: prod Cloud SQL + `minScale=1` API** — ingest CBSE catalog offline (Jobs). Books stay `draft` until QA. Do not treat L5 staging as the production “on” path.
5. **Publish books + flip `NEXT_PUBLIC_ZAI_ACADEMICS_ENABLED` on prod** — Learn With Zai appears. School surface unchanged.
6. **Watch empty-retrieve and which-chapter rates** for a week; tune thresholds.

### Rollback

- Hide UI: set `NEXT_PUBLIC_ZAI_ACADEMICS_ENABLED=false` (rebuild). School ZAI unaffected. Unset `LEARN_API_URL` to 503 the BFF without a rebuild if needed.
- Bad book: `POST /v1/catalog/books/{id}/unpublish` — ask filters `published`.
- Bad deploy of Learn: Cloud Run traffic split back to previous **service** revision. EduX BFF keeps the service URL.
- Bad ingest **content** revision: `POST /v1/catalog/books/{id}/rollback` runs the SQL in K16 (republish `N-1`, archive `N`). Last-good chunks were never deleted on ingest commit.

### Staging vs prod Cloud Run

| | Staging (L5) | Prod (L6) |
|---|---|---|
| API `minScale` | 0 | **1** |
| Cloud SQL | f1-micro or shared staging; pool 2–5 | dedicated small (budget $50–80); pool 2–5 |
| `DATABASE_URL` | TCP proxy or optional Supabase | unix socket `/cloudsql/PROJECT:REGION:INSTANCE` |
| Supabase | allowed | **not** allowed |
| DeepSeek | shared key OK | same or separate quota |
| Auth | `--no-allow-unauthenticated` + staging `edzul-learn-bff@` invoker | same + prod caller SA |
| Student flag | `NEXT_PUBLIC_ZAI_ACADEMICS_ENABLED` on staging projects only | flipped after published books + soak |

---

## Risks

| Risk | Severity | Mitigation |
|---|---|---|
| TOC split fails on many NCERT PDFs | **High** | Chapter map in the upload UI; `needs_review`; single-chapter PDF path |
| Embedding/filter leak across grades | **High** | Mandatory SQL filters + integration test corpus with two grades |
| JWT_SECRET drift between Vercel and Secret Manager | **High** | Deploy checklist; alert on 401 spike; leaked URL still needs `run.invoker` |
| Cloud Run cold start on first student question | Medium | **L6** prod `minScale=1`; BFF error copy: “Learn is waking up” only in staging |
| Vercel timeout vs DeepSeek slowness | Medium | `export const maxDuration = 60` on the BFF (Pro/Fluid required); Learn 45 s deadline; degrade to “retrieved sources, could not write” |
| Copyright complaint | Medium | Private GCS; excerpts only; legal review |
| Dual parser drift (Node + Python) | Medium | Parser lives only in Learn; delete Node academics path after cutover |
| Company admin uploads a non-NCERT or scanned image PDF | Medium | Job OCR is **out of v1**; fail with “no extractable text” |
| Cost surprise on Cloud SQL | Low | Document $8–10 vs $50–80; no “free prod” |

---

## Open Questions

1. ~~**GCP project**~~ **Closed:** reuse `compact-gadget-449609-h1` for v1 (same bucket, JSON-key signer, IAM Condition on `company/learn/`). Dedicated project is a later IAM hardening.
2. ~~**Embedding provider**~~ **Closed (K17):** Google `text-embedding-004` / 768-d unless a bake-off **before L3** says otherwise. Time-box: if no bake-off by L3 kickoff, ship 004.
3. ~~**Should parents get Learn in v1?**~~ **Closed:** yes. Same as staff. Reuse `parent-portal:access` / whoever can open ZAI (`Guard.anyAction` already lists both).
4. ~~**Student grade default**~~ **Closed:** yes. BFF Prisma-reads current enrollment grade (student self, or parent’s selected `studentId`) when the question omits grade. User override (“no, Class 10”) wins. Learn still requires grade+subject before retrieve.
5. ~~**Board default**~~ **Closed:** assume **CBSE** until a second `boards` row is published.
6. **Legal:** NCERT PDF distribution vs “explain excerpts to enrolled students.” Who signs off?
7. **Dedicated RBAC** (`learn:ask`, `learn:ingest`) vs reuse `query-bot:ask` / `tenants:write` after v1.
8. ~~**Preview PDF in the company UI**~~ **Closed:** yes — signed GET, **1 hour**, company host only (`GET /api/platform/learn/uploads/preview`). Tenant-host preview is out of v1.
9. **Conversation memory beyond last scope:** Learn-side `conversation_id` table vs EduX-only history. v1 EduX-only; revisit if we add quizzes with state.
10. ~~**Hindi-medium books**~~ **Closed:** **English only in v1.** Keep `language` on the schema; ingest and ask reject anything but `en`.
11. ~~**Vercel egress IP allow-list**~~ **Closed (K15):** do not IP-allow-list Vercel. L5 ships `--no-allow-unauthenticated` + `roles/run.invoker` for `edzul-learn-bff@`. IAP + HTTPS LB is optional later if we drop the caller JSON key.

---

## References

- `docs/zai-mcp-redesign.md` — school ZAI MCP; explicitly defers NCERT to a later content service
- `docs/company-vs-tenant.md` — company cannot enter tenant; `/api/platform` allow-list
- `docs/gcs-cors.md` / `scripts/gcs-cors.json` — signed PUT from `company.edzul.com`
- `docs/deployments.md` / `docs/vercel-deployment.md` — staging vs prod Vercel projects, `JWT_SECRET`, GCS
- `lib/backend/modules/query-bot/academics/academics-orchestrator.js` — parse + ask-user + search
- `lib/backend/modules/query-bot/academics/ncert-client.js` — paused HTTP client
- `lib/backend/modules/query-bot/academics/academics-llm.js` — chunks-only DeepSeek
- `lib/backend/modules/query-bot/http-auth.ts` — JWT claims, company forbid on school bot
- `lib/backend/modules/query-bot/feature-flags.js` / `lib/zai/surfaces.ts` — `ZAI_ACADEMICS_ENABLED = false`
- `lib/backend/lib/gcs-config.js` / `lib/backend/modules/uploads/uploads.service.js` — signed upload
- `app/(dashboard)/curriculum/page.tsx` — syllabus indexes, not PDFs
- `hooks/use-nav-groups.ts` — `companyNavGroups`
- `lib/backend/auth/company-boundary.js` — `PLATFORM_API_PREFIXES` includes `/api/platform`
- `prisma/schema.prisma` — `Upload`, `ZaiChat`, `ZaiMessage`, `PlatformSyllabus*`

---

## PR Plan

Incremental, independently reviewable PRs across **this Next.js repo** and the **new Learn repo**. Merge Learn skeleton before any EduX BFF that hard-depends on `/v1/ask`. GET/DELETE of Learn chats stay on existing `/api/query-bot` (same `ZaiChat` list); only POST ask is new.

### Learn repo

#### PR L1 — Repo skeleton, JWT, health, schema

- **Title:** `chore: bootstrap Learn API with JWT auth and pgvector schema`
- **Files:** `app/main.py`, `app/auth/jwt.py`, `db/migrations/*`, `app/api/health.py`, Dockerfile, `README`, `.env.example`
- **Depends on:** none
- **Changes:** FastAPI app; `GET /v1/health` + `/v1/ready`; ERP JWT from `X-EdZul-Authorization` (prod) / `Authorization` (local); `jwt.decode(..., algorithms=["HS256"])` only; require `userId` + `userType`; require `tenantId` on ask routes (stub). Alembic: `books.draft_revision`, `chapters.revision` + `UNIQUE (book_id, number, revision)` with `number` default 0, `chunks.live`, `edition TEXT NOT NULL DEFAULT ''`, `ingest_jobs` lease columns + **partial** unique on active `idempotency_key`. `VECTOR(768)`. Pool settings documented. No retrieve yet.

#### PR L2 — Catalog APIs

- **Title:** `feat: catalog CRUD for boards, books, and chapters`
- **Files:** `app/api/catalog.py`, tests
- **Depends on:** L1
- **Changes:** List/get/create/patch. **Publish / unpublish / rollback** implement the SQL in K16 (never called from ingest). Company-only writes (`userType=company`). Title `PATCH` re-embeds when L3 exists (no-op until then). Tenant GET only `published`.

#### PR L3 — Ingest job (extract, split, embed)

- **Title:** `feat: Cloud Run Job to ingest GCS PDFs into pgvector`
- **Files:** `jobs/ingest_job.py`, `app/ingest/*`, `app/api/ingest.py`
- **Depends on:** L2, L5 (job exists in GCP; local can run `python -m jobs.ingest_job --job-id=…`)
- **Changes:** `POST /v1/ingest` requires `bookId`; XOR `chapter` vs full book (400 otherwise); `replaceDraft` 409/replace; **`language` must be `en`**; prefix allow-list; **partial** idempotency unique; 35-min lease reclaim; **commit job row then `jobs.run --args=--job-id=`**; on execute failure mark `failed`. Image command `python -m jobs.ingest_job`. 2 Gi / 30 min / `maxRetries=0`. PyMuPDF extract; TOC + chapter-map; chunk; embed **chunks and chapter titles**; write **new** `chapters`+`chunks` at `books.draft_revision`, `live=FALSE`; **never** set `books.status='published'`. `needs_review` + `number=0` unassigned.

#### PR L4 — Ask / retrieval

- **Title:** `feat: grade-subject filtered retrieve and grounded ask`
- **Files:** `app/retrieve/*`, `app/api/ask.py`, fixtures (tiny two-grade fake books)
- **Depends on:** L2 (L3 for real books; tests seed `live=TRUE` chunks)
- **Changes:** Parser as specified (topic-only hints; **new** `parseChapterNumber` / `parseChapterTitle`; require both grade and subject; `scope.grade` from BFF enrollment is a hint, question parse wins). Chapter vs topic paths; two-book disambiguation labels; `_learnPending` / numeric reply; picker rows with `option` + `name`/`label`. Deterministic Sources block + `citations[]`. Filter `language='en'`. Company denied on `/v1/ask`. Tests: Class 10 chunk never returned for Class 9; missing subject with enrollment grade supplied; missing both; follow-up reuses chapter; `"2"` binds pending; “no, Class 10” overrides `scope.grade`.

#### PR L5 — GCP deploy (staging only)

- **Title:** `ci: staging Cloud Run service + Job + Secret Manager + Cloud SQL`
- **Files:** `infra/*`, GitHub Actions or Cloud Build
- **Depends on:** L1 (land **before** L3 so Jobs exist; wire L3/L4 images as they merge)
- **Changes:** Staging service `minScale=0`; `--ingress=all --no-allow-unauthenticated`; IAM `roles/run.invoker` for `edzul-learn-bff@`; Job `edzul-learn-ingest` 2 Gi / 30 min / `maxRetries=0`; secrets `DATABASE_URL` (unix socket or proxy), `JWT_SECRET`, LLM + embed keys; IAM Condition CEL on `company/learn/`; Postgres 15+ + `cloudsql.enable_pgvector`. **Not** prod. **Not** a Vercel IP allow-list.

#### PR L6 — GCP prod

- **Title:** `ci: prod Cloud Run minScale=1 and dedicated Cloud SQL`
- **Files:** `infra/prod/*` (or env overlays)
- **Depends on:** L5 + L4 green on staging + at least one published book in staging
- **Changes:** Dedicated Cloud SQL (~$50–80); API `minScale=1`; same `--no-allow-unauthenticated` + `run.invoker` for the prod caller SA; prod secrets including `LEARN_CALLER_SA_JSON` on Vercel. This is the production “on” infra — not L5.

### Next.js repo (`school-management-application`)

#### PR E1 — Flags, env, company-boundary docs

- **Title:** `chore: add LEARN_API_URL and deprecate NCERT_MCP_URL`
- **Files:** `.env.example`, `lib/backend/modules/query-bot/feature-flags.js` (comment), `lib/zai/surfaces.ts` (**comment only** — replace “until `NCERT_MCP_URL` is ready”), `lib/backend/auth/company-boundary.js` (comment that `/api/platform/learn` is company), `docs/company-vs-tenant.md` (add `/api/platform/**` to the human allow-list; document `/api/learn/ask` as tenant-only), `docs/vercel-deployment.md` env table (`LEARN_API_URL`, `LEARN_CALLER_SA_JSON`, `NEXT_PUBLIC_ZAI_ACADEMICS_ENABLED`)
- **Depends on:** none
- **Changes:** Document new env. Do **not** flip the public flag. No user-facing change.

#### PR E2a — Catalog + ask BFF proxies

- **Title:** `feat: platform Learn catalog proxy and /api/learn/ask BFF`
- **Files:** `app/api/learn/ask/route.ts` (`export const maxDuration = 60`), `app/api/platform/learn/catalog/[[...path]]/route.ts` (or explicit syllabi-style handlers), `lib/backend/modules/learn/learn-client.js`, `lib/api/learn.ts`
- **Depends on:** E1, L1 (catalog against L2; ask can mock until L4)
- **Changes:** Tenant ask: `getQueryBotUser` + `requireTenantQueryBotUser` + `Guard.anyAction(['query-bot:ask','parent-portal:access'])` (parents included); persist chats; `_learnPending` + `learnScope` + `learnCitations`; **enrollment grade default** (Prisma current-year enrollment; parent uses selected `studentId`; explicit Class N wins); always return `citations` on answer; 503 if `LEARN_API_URL` empty. `learn-client.js` mints Cloud Run ID token when `LEARN_CALLER_SA_JSON` is set. Company catalog proxy: `Guard.action(req, "tenants:read"|"tenants:write")` like `app/api/platform/syllabi/route.ts`. **Do not** call `ncert-client.js`. No UI wiring yet.

#### PR E3 — Company Textbooks pages (catalog only)

- **Title:** `feat: company Textbooks library UI`
- **Files:** `app/(dashboard)/textbooks/**`, `components/textbooks/*`, `hooks/use-nav-groups.ts`, `lib/rbac/route-permissions.ts`, `hooks/use-learn-catalog.ts`
- **Depends on:** E2a, L2
- **Changes:** Nav sibling of Curriculum. Table + book detail + chapter list via `lib/api/learn.ts` → `/api/platform/learn/catalog`. Upload slot **disabled** until E4. Publish/unpublish buttons call catalog proxy. Preview button stubbed until E4 signed GET exists.

#### PR E4 — Signed hierarchical upload + ingest trigger

- **Title:** `feat: textbook PDF signed upload and ingest trigger`
- **Files:** `app/api/platform/learn/uploads/presigned-url/route.ts`, `app/api/platform/learn/uploads/preview/route.ts`, `app/api/platform/learn/ingest/route.ts`, `app/api/platform/learn/ingest/[jobId]/route.ts`, `lib/backend/modules/learn/learn-upload.js` (`createStorage()` + `x-goog-content-length-range` + signed **read**), `lib/api/learn.ts` (resumable client for >8 MB), upload dialog + preview in `components/textbooks/`
- **Depends on:** E3, L3
- **Changes:** Company-only signer, prefix `company/learn/{board}/{grade}/{subject}/{book}/…`, PDF-only, 30 min write TTL, 150 MB header cap, resumable for >8 MB. **`GET .../uploads/preview`**: signed GET, **1 h**, company host only. After upload, `POST /v1/ingest` **with `bookId`** (`language` forced `en`). Poll job. Do not auto-publish.

#### PR E5 — Wire Learn With Zai surface (staging flag)

- **Title:** `feat: send Learn With Zai chats to /api/learn/ask`
- **Files:** `hooks/use-zai-chat.ts`, `lib/zai/surfaces.ts` (`NEXT_PUBLIC_ZAI_ACADEMICS_ENABLED`), `components/zai/zai-chat-area.tsx` (citation chips; surface-change already `createNewChat`)
- **Depends on:** E2a, L4, ≥1 published book **on staging**
- **Changes:** `surface === 'academics'` → `POST /api/learn/ask`. Flip **staging** `NEXT_PUBLIC_ZAI_ACADEMICS_ENABLED=true` only. School surface still `/api/query-bot`. Hide ncert “start it on your laptop” copy. Picker works because rows have `name`. Surface switch is visible to **parents and staff** who already see ZAI (no extra gate). Enrollment default is server-side (E2a); UI does not pick a grade unless Learn `ask_user`.

#### PR E5-prod — Flip the public flag on prod

- **Title:** `chore: enable Learn With Zai on prod`
- **Files:** Vercel env only (or one-line `surfaces.ts` if still hard-coded)
- **Depends on:** E5 soak on staging, **L6**, published prod books
- **Changes:** `NEXT_PUBLIC_ZAI_ACADEMICS_ENABLED=true` on prod Vercel tenant projects. Reversible by flipping false.

#### PR E6 — Cleanup and docs

- **Title:** `chore: remove ncert-mcp client and document Learn`
- **Files:** delete or quarantine `ncert-client.js`; stop importing it; `docs/` Learn ops (env, ingest, publish/rollback SQL, ingress); `.env.example` remove live `NCERT_MCP_URL`; `docs/zai-mcp-redesign.md` pointer
- **Depends on:** E5-prod + **one week** of prod empty-retrieve / which-chapter metrics
- **Changes:** Dead code removal **after** prod soak, not after staging-only E5. Orchestrator academics branch can go if nothing calls it.

### Suggested merge order

```text
L1 → L2 → L5(staging) → L3 → L4
                          ↘ L6(prod) after staging ask is green

E1 → E2a(catalog+ask proxies) → E3 → E4 → E5(staging flag)
                                              → L6 → E5-prod → E6
```

Each PR is shippable without enabling the student-facing switch. The production “on” moment is **E5-prod + published books + L6**, reversible by the public flag. Keep `ncert-client.js` until that soak completes.
