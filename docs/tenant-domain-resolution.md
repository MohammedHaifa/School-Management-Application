# Domain → tenantId resolution (issue #11)

## Goal

Which school a request belongs to is decided the **same way in every environment**.

| Actor | Source of school context |
|-------|---------------------------|
| **Tenant user (authenticated)** | JWT / httpOnly cookie `tenantId` only |
| **Login / public browser** | Request `Host` (exact) → `Tenant.domain` (exact) |
| **Company user** | Always `null` (platform only — see [company-vs-tenant.md](./company-vs-tenant.md)) |

There is **no** special non-prod bypass, **no** `x-tenant-id` school switcher, and **no** “first tenant in DB” fallback.

## Exact domain match

You set `tenants.domain` when creating the school.  
Login/API resolution looks up **that string exactly** against the request host.

| You open in browser | Request host used for lookup | Store as `tenants.domain` |
|---------------------|------------------------------|---------------------------|
| `http://localhost:3000` | `localhost:3000` | `localhost:3000` |
| `https://school.example.com` | `school.example.com` | `school.example.com` |

The server does **not** strip ports or rewrite the domain you saved.  
(Only if the client sends a full Origin URL like `http://localhost:3000`, the scheme/path are dropped so the host key is still `localhost:3000`.)

## Resolution order

### Login (`POST /api/auth/login`)

1. Host key from `Origin` → `X-Forwarded-Host` → `Host` (keeps port)
2. `tenants.domain = host` exact DB lookup
3. If none → no school → company-user login path

### Authenticated APIs

1. Company JWT → `tenantId = null`
2. Tenant JWT → `tenantId` from JWT only (header cannot switch schools)
3. No JWT → host → exact domain only

## Local development

Create the school with domain **exactly** matching what you type in the browser bar host part, including port if present:

```text
domain = "localhost:3000"
```

Then open `http://localhost:3000` and log in.

## Production

Same rule: `tenants.domain` equals the public host (and port only if it is part of that host string).

## Logging

```text
[tenant-resolution] {"event":"tenant_resolution","reason":"fail_unknown_host",...}
```

## Tests

```bash
pnpm test:tenant
```

## Related code

| File | Role |
|------|------|
| `lib/backend/auth/tenant-resolution.js` | Shared rules |
| `lib/api/server-adapter.ts` | Request `req.tenantId` |
| `lib/backend/modules/auth/auth.controller.js` | Login bind |

## Related issues

- #11 — this document  
- #13 — company cannot enter tenant  
