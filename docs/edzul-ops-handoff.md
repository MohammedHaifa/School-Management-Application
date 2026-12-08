# EduX Ops handoff (pilot)

The company portal is being rebuilt in [edzul-ops](https://github.com/yaseen-ui/edzul-ops).

## During the pilot

**Do not remove** company screens from this school app:

- `/tenants`, `/company-users`, `/curriculum`, `/walkthroughs`
- Company host (`NEXT_PUBLIC_HOST_TYPE=company`) still deploys **this** repo

Ops is additive. Both can write the same Neon/Postgres.

## What this repo must keep

- `POST /api/internal/tenants` (header `x-ops-secret`) — role seed and admin invite
- Prisma migrations
- School login and all school modules

## After the pilot

1. Deploy `edzul-ops` to the company domain
2. Confirm login, tenants, company users, walkthroughs
3. Then delete company-only pages from this app
4. Only then discuss a separate company database
