# Deployments — School Management Application

**Last updated:** 2026-09-08  
**Audience:** product + engineering (how live environments map to Git + Vercel)

This document describes the **current** deployment model: `staging` deploys test-data projects, `prod` deploys live-tenant projects. Same Git repo, four Vercel projects, different env vars per project.

---

## 1. Big picture

We use **one Vercel-connected branch (`staging`)** with **the same codebase** for tenant and company hosts. Host mode is env-driven (`NEXT_PUBLIC_HOST_TYPE`), not a separate branch.

| Environment | Git branch | Vercel projects | Host type (`NEXT_PUBLIC_HOST_TYPE`) |
|-------------|------------|-----------------|-------------------------------------|
| **Staging (test data)** | `staging` | `edzul-tenant`, `edzul-company` | `tenant` or `company` per project |
| **Live prod** | `prod` | `edzul-tenant-prod`, `edzul-company-prod` | `tenant` or `company` per project |

| Environment | Git branch | Auto-deploy? | Projects that build |
|-------------|------------|--------------|---------------------|
| **Staging** | `staging` | Yes | `edzul-tenant`, `edzul-company` |
| **Live** | `prod` | Yes | `edzul-tenant-prod`, `edzul-company-prod` |
| Integration | `main` | No | — |
| Feature / other | `feature-*`, etc. | No | — |

```text
                    GitHub: yaseen-ui/school-management-application

   PR → main ──────────────────────► integration only (no Vercel)
   PR → staging ───────────────────► edzul-tenant + edzul-company (test data)
   PR → prod ──────────────────────► edzul-tenant-prod + edzul-company-prod (live)
   any other branch ───────────────► no Vercel deploy
```

**Vercel Ignored Build Step (per project, dashboard):**

```bash
# edzul-tenant + edzul-company
if [ "$VERCEL_GIT_COMMIT_REF" = "staging" ]; then exit 1; else exit 0; fi

# edzul-tenant-prod + edzul-company-prod
if [ "$VERCEL_GIT_COMMIT_REF" = "prod" ]; then exit 1; else exit 0; fi
```

(`exit 1` = build, `exit 0` = skip)

**Work flow**

```text
feature  -- squash into -->  main  -- merge commit -->  staging  -- merge commit -->  prod
```

1. Develop on a feature branch. Squash locally (or use **Squash and merge** on the PR) into **`main`**.
2. Promote **`main` → `staging`** with a **regular merge commit**. QA against test data.
3. Promote **`staging` → `prod`** with a **regular merge commit** for live tenants.
4. Do not squash when promoting. Do not open the same feature PR into `staging` or `prod`.
5. Staging projects stay on `staging`; live projects stay on `prod`. Env vars (DB URL, API keys) live on the Vercel project, not in Git.

Related product boundary: [company-vs-tenant.md](./company-vs-tenant.md).  
Generic Vercel/Neon how-to: [vercel-deployment.md](./vercel-deployment.md).

---

## 2. Environment roles

### 2.1 Staging (`staging`) — current Vercel target (test data)

- **Who uses it:** testers and internal demos against **test data** (tenant host and/or company host), depending on which Vercel project/domain they hit. This is **not** the future live-school cutover.
- **Code:** one branch; behaviour differs by env vars and domain, not by Git branch.
- **Typical env (per Vercel project):**
  - Tenant project: `NEXT_PUBLIC_HOST_TYPE=tenant`
  - Company project: `NEXT_PUBLIC_HOST_TYPE=company`
  - `NEXT_PUBLIC_API_BASE_URL=/api`
  - Neon `DATABASE_URL`, `JWT_SECRET`, GCS, Twilio, `COMM_*`, `STARTUP_*` as needed

### 2.2 `main` — not deployed

- Default integration branch; merge target for day-to-day work.
- **Does not** auto-deploy under current policy.
- Promote to `staging` when ready for the shared test environment.

---

## 3. Git branches (repo)

| Branch | Remote | Purpose |
|--------|--------|---------|
| `main` | `origin/main` | Default integration branch; **no** Vercel deploy |
| `staging` | `origin/staging` | Test-data deploy target (`edzul-tenant`, `edzul-company`) |
| `prod` | `origin/prod` | Live deploy target (`edzul-tenant-prod`, `edzul-company-prod`) |
| `demo` / `company` | legacy | May still exist in Git; **do not** deploy |
| others | e.g. `feature-ux-enhancement` | Development only; **no** Vercel deploy |

### 3.1 Merge methods (do not squash promotions)

| Target | Source | GitHub merge button |
|--------|--------|---------------------|
| `main` | feature branch | **Squash and merge** |
| `staging` | `main` | **Create a merge commit** |
| `prod` | `staging` | **Create a merge commit** |

Squash only when work **enters `main`**. A second squash into `staging` or `prod` creates a new SHA for the same tree, so `git log` looks like the branches have different commits even when the files match.

PR template: [`.github/pull_request_template.md`](../.github/pull_request_template.md).  
Promotion source check: [`.github/workflows/promotion-gate.yml`](../.github/workflows/promotion-gate.yml) (PRs into `staging` must come from `main`; PRs into `prod` must come from `staging`).

### 3.2 GitHub rulesets (create in the UI)

Repo-wide **Settings → General → Pull Requests**: leave **merge commit**, **squash**, and **rebase** enabled. Rulesets can only restrict from that set.

Then **Settings → Rules → Rulesets** — two rulesets:

| Ruleset | Target branches | Require a pull request | Allowed merge method | Also |
|---------|-----------------|------------------------|----------------------|------|
| `main` | `main` | Yes | **Squash** only | Block force pushes, block deletions |
| `promote` | `staging`, `prod` | Yes | **Merge commit** only | Block force pushes, block deletions. Require status check `Promotion gate / check-source` |

Do **not** enable **Require linear history** on `staging` or `prod` (that forces squash/rebase).

Existing ruleset `admin-can-manage-main` still applies to `main`, `prod`, and leftover `demo`/`company`. After the two rulesets above exist, add `staging` there if you want the same approval/bypass policy, or fold those protections into `main` / `promote`.

Confirm remotes:

```bash
git branch -a | grep -E 'staging|prod|main'
```

---

## 4. Preventing builds except on `staging`

Vercel, by default, can create deployments for many Git events. We **restrict auto-builds to `staging` only**.

Two complementary mechanisms (both should say **staging only**):

### 4.1 Project-level Ignored Build Step (hard guarantee — already set in Vercel)

**Vercel Dashboard** → each project → **Settings** → **Git** → **Ignored Build Step**:

```bash
if [ "$VERCEL_GIT_COMMIT_REF" = "staging" ]; then exit 1; else exit 0; fi
```

- `exit 1` → continue build  
- `exit 0` → skip  

Apply on **every** Vercel project linked to this repo (`edzul-tenant` and `edzul-company`).

### 4.2 Repo config — `vercel.json` (defense in depth)

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "git": {
    "deploymentEnabled": {
      "**": false,
      "staging": true,
      "prod": true
    }
  }
}
```

Keep this file in sync on `main` and `staging`. Dashboard ignore step still wins as the project-wide gate.

Helper script (same policy): [`scripts/vercel-ignore-build.sh`](../scripts/vercel-ignore-build.sh)

### 4.3 How to allow another branch later

1. Update the dashboard one-liner (e.g. also allow `prod` when live cutover happens).  
2. Update `vercel.json` `deploymentEnabled`.  
3. Commit and merge to `staging`.

---

## 5. Startup bootstrap (auto tasks on boot)

On each **server start** / Vercel **cold start**, `instrumentation.ts` **starts** `lib/backend/startup/bootstrap.js` in the background (**does not await** — HTTP is never blocked).

| Env var | Default | Purpose |
|---------|---------|---------|
| `STARTUP_BOOTSTRAP` | `true` | Master switch for all startup tasks |
| `STARTUP_SEED_PERMISSIONS` | `true` | **Bulk** upsert global RBAC permission catalog |
| `STARTUP_REFRESH_DEFAULT_ROLES` | `true` | Catch up tenants with `rbacSeedVersion` **behind** code template version |
| `STARTUP_ROLE_REFRESH_BATCH` | `25` | Max outdated tenants refreshed per boot |

Tasks are **idempotent**, **batched**, and failures are logged (they do not crash the app).

**Scaling model:**

- New school: full default-role seed on onboard + stamp `rbacSeedVersion`
- Template change: bump `DEFAULT_ROLE_SEED_VERSION` in `lib/backend/rbac/seed-version.js`
- Cold start: bulk catalog + only outdated tenants (batch size above)
- Once all tenants are current: boot does catalog bulk + a cheap “0 outdated” check

**Recommended Vercel env (Demo + Company):** leave flags at defaults (or omit).  
For a large fleet after a template bump, optionally run `pnpm rbac:refresh-roles` once to drain all outdated tenants immediately.

See [rbac-role-refresh.md](./rbac-role-refresh.md).

To add a new boot activity later: register it in `STARTUP_TASKS` inside `lib/backend/startup/bootstrap.js` and document its env flag here.

---

## 6. Recommended promote workflow

```text
feature branch  →  PR (squash) → main  →  (optional local QA)
                                      │
                                      ▼
                         PR (merge commit) → staging
                                      │
                                      ▼
              Vercel deploy(s) for projects watching staging
              (tenant and/or company via env, test data)
                                      │
                                      ▼
              cold start bootstrap (STARTUP_* if enabled)
                                      │
                                      ▼
                         PR (merge commit) → prod
                                      │
                                      ▼
              Vercel deploy(s) for projects watching prod
```

**After each promote to `staging`:**

1. Confirm Vercel deployment(s) succeeded (only `staging` should build).  
2. Confirm migrations applied (`pnpm build` runs `prisma migrate deploy`).  
3. Confirm startup logs show bootstrap `ok` for RBAC tasks (or leave `STARTUP_*` defaults on).  
4. Smoke tenant and company hosts if both projects deploy from `staging`.

**After each promote to `prod`:**

1. Confirm the PR was `staging` → `prod` and used a merge commit (not squash).
2. Confirm Vercel deployment(s) succeeded on `edzul-tenant-prod` / `edzul-company-prod`.
3. Confirm migrations applied on the live DB.
4. Smoke tenant and company live hosts.

---

## 7. Environment variables (per Vercel project)

Same **branch** (`staging`), different **projects** (or env groups) for tenant vs company — never commit real secrets.

| Variable | Tenant project | Company project |
|----------|----------------|-----------------|
| `NEXT_PUBLIC_HOST_TYPE` | `tenant` | `company` |
| `NEXT_PUBLIC_API_BASE_URL` | `/api` | `/api` |
| `DATABASE_URL` | School DB (Neon **pooled** / `-pooler`) | Same or separate platform DB |
| `DIRECT_URL` | Same DB, Neon **direct** (no `-pooler`) | Same as tenant if DBs are shared |
| `SKIP_PRISMA_MIGRATE` | unset / omit (tenant applies migrations) | `1` |
| `JWT_SECRET` | Per env | Prefer separate if DBs differ |
| `STARTUP_BOOTSTRAP` | `true` | `true` |
| `STARTUP_SEED_PERMISSIONS` | `true` | `true` |
| `STARTUP_REFRESH_DEFAULT_ROLES` | `true` | `true` if tenants exist |
| `GCS_*` / Twilio / DeepSeek / `COMM_*` | As needed | As needed |

Full variable catalogue: [vercel-deployment.md](./vercel-deployment.md) §4.  
Local secrets stay in `.env` (gitignored).

---

## 8. Checklist — “Did we stop unwanted builds?”

- [x] Vercel **Ignored Build Step** = staging only (dashboard)  
- [x] `vercel.json` on `staging` with only `staging: true`  
- [x] Production Branch in each Vercel project = `staging`  
- [ ] Push / PR to `main` → Vercel **Skipped**  
- [ ] Merge to `staging` → deploy runs  
- [ ] Feature branch / `prod` push → **no** deploy  

---

## 9. Operational notes

- **One code branch (`staging`)** for the current test-data Vercel env; tenant vs company is **env + domain**, not Git.  
- **Preview deployments** for PRs: disabled by staging-only gate. Revisit if you want PR previews.  
- **Legacy `demo` / `company` branches:** no longer deploy; safe to leave or delete after cutover.  
- **Secrets:** never put Neon passwords or JWT in this doc or in Git.

---

## 10. Change log

| Date | Change |
|------|--------|
| 2026-08-10 | Document dual Demo/Company model; restrict auto-deploy to `demo` + `company`; add `vercel.json` + ignore script; `main` intentionally non-deploying |
| 2026-08-10 | Startup bootstrap: auto seed permissions + refresh default roles on boot (`STARTUP_*` env flags) |
| 2026-08-11 | Production RBAC seed: bulk SQL, non-blocking instrumentation, `rbacSeedVersion` + batched outdated-only catch-up |
| 2026-08-10 | Added protected `prod` branch (same ruleset as `main`); single-codepath model for tenant + company via env |
| 2026-08-18 | Shared-DB P1002: `DIRECT_URL` for migrate + `SKIP_PRISMA_MIGRATE` on company (`scripts/vercel-build.mjs`) |
| 2026-08-10 | Vercel gate is **prod-only** (dashboard ignore step + `vercel.json`); demo/company no longer auto-deploy |
| 2026-08-26 | Renamed the current test-data deploy branch to `staging` (created from `prod`). Vercel Production Branch + ignore step are **staging-only**. Git `prod` is reserved and no longer auto-deploys. |
| 2026-08-26 | Added live projects `edzul-tenant-prod` + `edzul-company-prod` on branch `prod`. `vercel.json` allows `staging` and `prod`; each project’s ignore step locks it to one branch. |
| 2026-08-26 | Squashed Prisma history to `20260826180000_init`. Existing DBs (staging) must run `scripts/baseline-squashed-init.mjs` **before** that commit is deployed. Empty prod Neon must **not** run the baseline — first deploy applies the init. |
| 2026-09-08 | Promotion path: squash only into `main`; merge commits for `main` → `staging` → `prod`. Added PR template, `promotion-gate` workflow, and ruleset instructions. |

---

## 11. Quick links

| Resource | Location |
|----------|----------|
| PR template (merge method + path) | [`.github/pull_request_template.md`](../.github/pull_request_template.md) |
| Promotion source check | [`.github/workflows/promotion-gate.yml`](../.github/workflows/promotion-gate.yml) |
| Branch deploy gate | [`vercel.json`](../vercel.json) |
| Ignore-build script | [`scripts/vercel-ignore-build.sh`](../scripts/vercel-ignore-build.sh) |
| Startup bootstrap | [`lib/backend/startup/bootstrap.js`](../lib/backend/startup/bootstrap.js) |
| RBAC role refresh | [rbac-role-refresh.md](./rbac-role-refresh.md) |
| Vercel/Neon setup guide | [vercel-deployment.md](./vercel-deployment.md) |
| Company vs tenant product rule | [company-vs-tenant.md](./company-vs-tenant.md) |
| Tenant domain resolution | [tenant-domain-resolution.md](./tenant-domain-resolution.md) |
