# Staff dashboards & landing policy

**Status:** All three staff dashboards shipped (Generic + Teacher + Principal).  
**Epics:** [#55 Generic](https://github.com/yaseen-ui/school-management-application/issues/55) · [#54 Teacher](https://github.com/yaseen-ui/school-management-application/issues/54) · [#53 Principal](https://github.com/yaseen-ui/school-management-application/issues/53)

---

## Workspaces (not one page per job title)

| Workspace | Who | Route |
|-----------|-----|--------|
| **Parent** | Parent role / parent portal access | `/parent-portal` |
| **Company** | Platform company users | `/dashboard` (company host) or `/tenants` on login |
| **Staff — Generic** | Accountant, store, hostel, driver, clerk, … | `/dashboard` |
| **Staff — Teacher** | Class / Subject Teacher, or any staff with active teaching assignments | `/dashboard` (Teacher variant) |
| **Staff — Principal / HM** | Principal, Head Master, School Admin | `/dashboard` (Principal variant) |

Force module launcher: `/dashboard?view=modules`.

Do **not** build separate dashboards for every dual-role combo.

---

## Resolver priority (staff)

Implementation: `lib/dashboard/resolve-staff-dashboard.ts`

```text
1. Principal / Head Master / School Admin role  →  principal
2. Class Teacher / Subject Teacher
   OR hasTeachingAssignments (API)             →  teacher
3. Else                                        →  generic
```

**Multi-role**

| Roles | Landing type |
|-------|----------------|
| Principal + Teacher | **principal** (+ “My classes” strip when assignments exist) |
| Accountant + Teacher with assignments | **teacher** |
| Parent + staff | Login still prefers Parent portal for pure parent path; dual-role switcher is a separate concern |

**Accountant:** stays on **Generic** with finance cards sorted first (unless they also have teacher role/assignments).

---

## Build order

1. **Generic** — module cards from permissions, shared shell + resolver ✅  
2. **Teacher** — my sections / my day ✅  
3. **Principal** — school pulse KPIs ✅

---

## Generic dashboard behaviour

- Greeting + school name  
- Role chips  
- Cards from `lib/dashboard/module-cards.ts`, filtered by `hasPermission`  
- Finance-focused users (fee/accounts/payroll perms) see **Finance** cards first  
- No fake/static KPI numbers  

---

## Teacher dashboard behaviour

- API: `GET /api/teacher-dashboard/me` (auth user → Teacher by `userId`)  
- Active academic year assignments → sections + subjects + student counts  
- Today’s timetable periods (by assignment / section-subject)  
- **My attendance %** (last 30 days from `staff_attendance`; present = checked_in/checked_out; leave excluded from denominator)  
- CTAs: attendance, marks, diary, timetable (permission-gated)  
- Empty states when no teacher profile or no assignments  

---

## Login redirects (current)

| Host / user | Redirect |
|-------------|----------|
| Company host | `/tenants` |
| Parent **only** | `/parent-portal` |
| Staff **only** | `/dashboard` (then Principal / Teacher / Generic) |
| **Staff + Parent** (dual, #12) | Last surface (`localStorage`), default **Staff** → `/dashboard` |

### Dual Staff + Parent (#12)

- No schema change: assign both roles + link `Teacher.userId` / `Parent.userId` to the same user.
- Header **Staff | Parent** toggle switches nav chrome and route (`/dashboard` ↔ `/parent-portal`).
- Preference persisted in `app-surface-mode`.
- APIs unchanged: staff RBAC + parent own-child scopes.

---

## Principal dashboard behaviour

- API: `GET /api/principal-dashboard/me`  
- KPIs: active students/staff, student attendance today %, staff present %, fees collected this month, leave pending  
- Alerts list (leave, low attendance, no sessions)  
- Quick links into operations  
- **My classes** strip when the principal also has teaching assignments  

---

## Related

- Nav shells: `hooks/use-nav-groups.ts` (company / staff / parent)  
- Permissions: `stores/permission-store.ts`  
- Prisma / migrate help: [prisma-migrate-dev-help.md](./prisma-migrate-dev-help.md)  
