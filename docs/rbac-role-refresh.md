# RBAC default role refresh

## Production model (versioned + bulk + non-blocking)

RBAC defaults are applied in three places:

| When | What | Scope |
|------|------|--------|
| **Cold start** (background) | Bulk permission catalog + batch of **outdated** tenants | Never blocks HTTP |
| **New school onboard** | Full default roles for that tenant + stamp seed version | One tenant |
| **Manual / CI** | `pnpm rbac:refresh-roles` | Outdated, one tenant, or `--all` |

### Seed version

- Code constant: `DEFAULT_ROLE_SEED_VERSION` in [`lib/backend/rbac/seed-version.js`](../lib/backend/rbac/seed-version.js)
- DB column: `tenants.rbacSeedVersion` (default `0`)
- **Bump the constant** when you change `DEFAULT_ROLES` / `DEFAULT_GROUPS` so existing schools should receive new **additive** default permissions
- Startup only refreshes tenants where `rbacSeedVersion < DEFAULT_ROLE_SEED_VERSION`

### Startup env

| Env var | Default | What it does |
|---------|---------|----------------|
| `STARTUP_BOOTSTRAP` | `true` | Master on/off |
| `STARTUP_SEED_PERMISSIONS` | `true` | Bulk upsert global permission catalog |
| `STARTUP_REFRESH_DEFAULT_ROLES` | `true` | Catch up outdated tenants (batched) |
| `STARTUP_ROLE_REFRESH_BATCH` | `25` | Max outdated tenants per boot |

Implementation:

- `lib/backend/startup/bootstrap.js`
- `instrumentation.ts` — **fire-and-forget** (does not await bootstrap)
- Bulk seeders: `seed-permissions.js`, `seed-roles.js`

With defaults on, routine boots after everyone is current do:

1. One bulk permission upsert  
2. One cheap `count` of outdated tenants → **skip** if zero  

### Shipping new default-role permissions

1. Update `DEFAULT_ROLES` (and catalog in `permissions.js` if new codes).  
2. **Bump** `DEFAULT_ROLE_SEED_VERSION` (e.g. `1` → `2`).  
3. Deploy.  
4. Cold starts drain outdated tenants in batches of `STARTUP_ROLE_REFRESH_BATCH`, **or** run:

```bash
pnpm rbac:refresh-roles
```

to finish all outdated tenants immediately.

### Safety

`seedDefaultRoles(tenantId)`:

1. Bulk upserts default roles and groups  
2. **Adds** missing permissions via `ON CONFLICT DO NOTHING`  
3. **Does not** remove permissions already on the role  
4. **Does not** modify custom (non-default) roles  
5. Sets `rbacSeedVersion` to the current template version  

### After refresh

- Users may need to **re-login** (or wait for permission cache / `permVersion`) to see new menus.

---

## Manual commands

```bash
# Catalog + all tenants behind seed version
pnpm rbac:refresh-roles

# Force every tenant (even if version already current)
node scripts/refresh-default-role-permissions.cjs --all

# One tenant
node scripts/refresh-default-role-permissions.cjs <tenant-uuid>
```

## Manual UI alternative

Roles UI → open **Principal** (etc.) → enable the new permission checkboxes → save.

---

## Why not “refresh all tenants every boot”?

Sequential per-row seeds against a remote DB (e.g. Neon) made local cold starts multi-minute and would not scale to hundreds of tenants.  
Versioned + bulk + non-blocking keeps **O(1)** boots when current and **O(outdated)** when templates change.

---

## Historical note (P3 template deltas)

| Role | Additions (examples) |
|------|----------------------|
| **Principal** | Hostel, payroll view + salary/compensation config, communication |
| **Accountant** | Payroll process + salary components + compensation |
| **Academic Coordinator** | Communication notifications write + publications read |
| **Receptionist** | Communication notifications read |

School Admin remains `admin:super` only.  
**Still excluded from Principal by design:** `roles:delete`, `payroll:process`, `settings:write`.
