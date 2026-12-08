# Prisma migrate — quick help

Short guide for day-to-day database schema work.

---

## When do I need a migrate command?

| What you changed | Need migrate? |
|------------------|---------------|
| UI, API logic, styles only | **No** |
| `prisma/schema.prisma` (tables/columns) | **Yes** |
| You pulled new files under `prisma/migrations/` | **Yes** (apply them) |

---

## Commands you’ll use

| Goal | Command |
|------|---------|
| **I changed the schema** (create + apply migration) | `pnpm prisma:migrate:dev` |
| **Apply existing migrations** (pull / local DB behind) | `pnpm exec prisma migrate deploy` |
| **Regenerate Prisma Client only** | `pnpm prisma:generate` |
| **Browse data** | `pnpm prisma:studio` |

`pnpm prisma:migrate:dev` is the same as `prisma migrate dev` (asks for a migration name).

---

## Local workflow

### A) You edited `schema.prisma`

```text
1. Edit prisma/schema.prisma
2. pnpm prisma:migrate:dev
   → names the migration
   → writes prisma/migrations/...
   → applies it to YOUR current DATABASE_URL
3. Keep coding with pnpm dev
4. Commit schema + migration folder together
```

### B) You pulled code and the app breaks on DB columns

Example error: *column does not exist*.

```text
1. pnpm exec prisma migrate deploy
2. Restart pnpm dev if needed
```

### C) Normal day (no schema change)

```text
pnpm dev
```

No migrate step.

---

## What each pnpm script does

| Script | Migrate DB? | What it does |
|--------|-------------|--------------|
| `pnpm i` / `pnpm install` | **No** | Installs packages + `prisma generate` (client code only) |
| `pnpm dev` | **No** | Starts Next.js |
| `pnpm build` | **Yes** | `prisma migrate deploy` then `next build` |
| `pnpm start` | **No** | Runs the built app |

So:

- **Install** → generates client, does **not** change the database  
- **Build / deploy** → applies pending migrations  
- **Local dev** → you run migrate yourself when the schema changes  

---

## `migrate dev` vs `migrate deploy`

| | `pnpm prisma:migrate:dev` | `pnpm exec prisma migrate deploy` |
|--|---------------------------|-------------------------------------|
| **Use when** | You are **authoring** a schema change | Migrations **already exist** (git pull, other machine, local behind) |
| **Creates** new migration SQL? | **Yes** | **No** |
| **Applies** migrations? | **Yes** | **Yes** |
| **Typical place** | Local laptop | Local catch-up, CI, production (`pnpm build`) |

Rule of thumb:

- **Writing** schema changes → `migrate dev`  
- **Applying** what already landed in git → `migrate deploy`  

---

## Which database gets updated?

Migrations always hit whatever is in **`DATABASE_URL`** in your `.env`.

| Environment | How migrations usually apply |
|-------------|------------------------------|
| **Your laptop** | You run `migrate dev` or `migrate deploy` |
| **Vercel / prod** | `pnpm build` runs `migrate deploy` with that project’s `DATABASE_URL` |

Local Postgres and Neon (or any remote) are **different databases**.  
Migrating one does **not** migrate the other. Switch `.env` carefully.

---

## After pull / new teammate setup

```bash
pnpm i
pnpm exec prisma migrate deploy   # if migrations exist and DB is empty or behind
pnpm dev
```

If the schema changed in the branch you just pulled and you skip migrate, APIs can return **500** (missing columns).

---

## Common errors

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| `column ... does not exist` | Schema/client newer than DB | `pnpm exec prisma migrate deploy` |
| Client types missing / wrong | Client out of date | `pnpm prisma:generate` (or `pnpm i`) |
| Works on Vercel, fails locally | Local DB never migrated | `pnpm exec prisma migrate deploy` against local `.env` |
| Works locally, fails on deploy | Deploy DB missing migration | Ensure `pnpm build` runs and deploy `DATABASE_URL` is correct |

---

## Don’t confuse with

| Command | Notes |
|---------|--------|
| `pnpm prisma:db:push` | Pushes schema **without** migration history. OK for quick experiments only — prefer `migrate dev` for real changes. |
| Editing DB by hand | Avoid for shared columns; use migrations so every env stays in sync. |

---

## One-line cheat sheet

```text
Changed schema?     →  pnpm prisma:migrate:dev
Pulled migrations?  →  pnpm exec prisma migrate deploy
Just coding?        →  pnpm dev
Deploy / Vercel?    →  pnpm build (migrate runs for you)
pnpm i?             →  generate only, no migrate
```

---

## Related

- Deploy pipeline: [deployments.md](./deployments.md)  
- Vercel: [vercel-deployment.md](./vercel-deployment.md)  
- RBAC seed (not the same as migrate): [rbac-role-refresh.md](./rbac-role-refresh.md)  
