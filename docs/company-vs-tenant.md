# Company vs tenant boundary (issue #13)

## Product rule

| Actor | Surface |
|-------|---------|
| **Company user** | Platform only: tenants, company users, auth, company uploads |
| **Tenant user** | One school (domain → JWT `tenantId` → data + RBAC) |

**Company users must not enter a tenant** (no school modules, no `x-tenant-id` school workspace).

**Tenant users must not enter the company platform** (no tenant list, billing, referrals, curriculum, company users). `NEXT_PUBLIC_HOST_TYPE` and the request host are not identity — only JWT `userType === "company"` is. School Admin `admin:super` does not grant platform APIs.

## History (Express → Next)

The old dual-app setup used Express routers:

```text
authenticate → authenticateTenant → controller
```

`authenticateTenant` rejected company users on school routes. After the monorepo refactor, the browser hit Next `app/api` → `server-adapter` → the same controllers **without** those Express routers (which allowed company + `x-tenant-id` until #13).

Legacy Express `*.routes.js` / Express-only middlewares were **removed** as dead code. All live traffic uses Next + `server-adapter` + `company-boundary`.

## Enforcement (current)

| Layer | Behavior |
|-------|----------|
| `lib/backend/modules/auth/auth.service.js` | School login never falls back to a company account |
| `lib/backend/auth/company-boundary.js` | Shared allow-list + assertions |
| `lib/api/server-adapter.ts` | Company never gets `tenantId`; non-platform APIs → 403 |
| `lib/backend/rbac/guards.js` | Company blocked on non-platform paths before `admin:super` bypass |
| `app/api/query-bot` | No company “open school workspace” |
| `POST /api/learn/ask` | Tenant-only Learn With Zai BFF (same company 403 as query-bot) |
| FE `apiClient` / auth store | Company host never sends school `x-tenant-id` |
| FE AuthGuard / page gate / nav | Session follows JWT `userType`, not host type. Wrong-host sessions are signed out. |

## Platform API allow-list

Company may call:

- `/api/auth/**`
- `/api/public/**`
- `/api/webhooks/**`
- `/api/tenants/**`
- `/api/billing/**`
- `/api/referrals/**`
- `/api/users/company/**`
- `/api/gcs/**` (company-level uploads)
- `/api/uploads/**` (company-level uploads)
- `/api/platform/**` including `/api/platform/learn/**` (textbook catalog, ingest, signed PDF upload)

Tenant-only (company **403** `COMPANY_TENANT_FORBIDDEN`):

- `/api/query-bot` school-data ZAI
- `/api/learn/ask` Learn With Zai ask BFF

Everything else (students, fees, attendance, …) → **403** `COMPANY_TENANT_FORBIDDEN`.

Tenant users (including School Admin) calling those company APIs → **403** `TENANT_COMPANY_FORBIDDEN`. Public `/api/tenants/invite` and `/api/tenants/register` stay open.

## Tenant users

- JWT / httpOnly cookie `tenantId` is the source of school context after login.
- Header `x-tenant-id` is **not** used to choose or switch school (any environment).
- Login binds school from **Host → Tenant.domain** (see [tenant-domain-resolution.md](./tenant-domain-resolution.md)).
- Local: set school domain exactly to the request host (e.g. `localhost:3000` for `http://localhost:3000`).
- Unknown hosts do **not** fall back to another school’s data.

## Related

- GitHub #13 — company cannot enter tenant  
- GitHub #11 — domain → tenantId hardening (tenant path) — **docs:** [tenant-domain-resolution.md](./tenant-domain-resolution.md)  
- GitHub #14 — parent vs staff landings  
