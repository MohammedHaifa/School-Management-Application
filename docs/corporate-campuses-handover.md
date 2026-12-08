# Corporate campuses handover

Branch: `feat/corporate-campuses`  
Issues: [#194](https://github.com/yaseen-ui/school-management-application/issues/194) schema, [#195](https://github.com/yaseen-ui/school-management-application/issues/195) API, [#196](https://github.com/yaseen-ui/school-management-application/issues/196) frontend, [#197](https://github.com/yaseen-ui/school-management-application/issues/197) Master Dashboard.

Schema, API, Company Ops, sign-in, and the Master Dashboard are on this branch. This branch is not `main` and does not deploy.

Do not revive `campus-feature-implementation`, `super_campuses`, `UserType` `campus`, or one-director-only. Issue #154 is hostel and infrastructure QA. Leave it alone.

## Product rules

A corporate is a group of schools. It is not a tenant and it does not hold school data.

- Each campus stays a tenant. A school belongs to at most one corporate.
- A corporate has many admins. A person belongs to one corporate.
- Company Ops creates the corporate, links existing schools, and sends a one-time setup link. The message does not contain a password.
- The admin opens that link, chooses a password, then signs in on any linked school's existing login page.
- The session is that school's School Admin, through a hidden school user, so `createdBy` keys keep working. Audit records the corporate person.
- Unlink, suspend, or a deactivated admin drops access on the next request.
- The Master Dashboard is issue #197. It is a saved daily reading of each campus, not a live report, and it is not a column on the corporate list or the campus switcher.

## What is already built

### Schema

Migration `prisma/migrations/20261004180000_corporate`. Apply it with `npx prisma migrate deploy` on any database that does not have it yet. It is already applied on the local database.

| Table | Rule |
|---|---|
| `corporates` | Name and `active` / `inactive` / `suspended` |
| `corporate_campuses` | `tenantId` unique. One school, one corporate |
| `corporate_admins` | `userId` unique. One person, one corporate |
| `corporate_last_campuses` | School this admin opened last |
| `corporate_acting_users` | Hidden school user for one admin on one campus |

`UserType` is `company`, `tenant`, or `corporate`. The corporate login user has `userType` `corporate` and `tenantId` null. Setup reuses `User.registrationToken` for 72 hours.

Deleting a corporate or unlinking a school removes the link rows. It does not remove the login user or the hidden school user. The API deletes those users. If a user delete hits a foreign key, that user is suspended and given a random password.

Leave the named unique indexes as they are (`corporate_campus_pair`, and the other `corporate_*` names). `prisma migrate diff` may want to rename them and drop `playing_with_neon` and `pullaiah_registrations`. That drift is older than this work. Do not "fix" it.

### API

Company routes use `tenants:read` or `tenants:write`. School session routes use `dashboard:view`. School Admin has `admin:super`, which satisfies that. Success is HTTP 200 `{ status, data, message }`. A normal validation error is HTTP 400. A revoked campus session is HTTP 401 with `code: "CORPORATE_ACCESS_REVOKED"`.

| Method | Path | Who |
|---|---|---|
| GET | `/api/corporates` | Company. `data.rows` |
| POST | `/api/corporates` | Company. Body `{ name }` |
| GET, PUT, DELETE | `/api/corporates/:id` | Company. PUT accepts `name` and `status` |
| POST | `/api/corporates/:id/campuses` | Company. Body `{ tenantId }` |
| DELETE | `/api/corporates/:id/campuses/:tenantId` | Company |
| POST | `/api/corporates/:id/admins` | Company. Body `{ fullName, email, phone, inviteChannel? }` |
| POST | `/api/corporates/:id/admins/:adminId/invite` | Company. Resend |
| DELETE | `/api/corporates/:id/admins/:adminId` | Company |
| GET | `/api/corporates/invite/:token` | Public |
| POST | `/api/corporates/register` | Public. Body `{ token, password }` |
| GET | `/api/auth/corporate/campuses` | Corporate school session |
| POST | `/api/auth/corporate/switch` | Corporate school session. Body `{ tenantId }`. Sets the `auth_token` cookie |

`inviteChannel` is `sms`, `whatsapp`, or `none`. Default is `sms`. A failed send still returns the copyable `inviteLink`. The raw `token` field is removed from the HTTP response. The token stays in the link: `/corporate-register?token=...`.

Corporate JSON: `id`, `name`, `status`, `createdAt`, `updatedAt`, `campusCount`, `adminCount`, `campuses`, `admins`. Never `registrationToken` or `password`.

Campus: `tenantId`, `schoolName`, `domain`, `city`, `linkedAt`. City comes from `contactAddress.city` or `contactAddress.town`.

Admin: `id`, `userId`, `fullName`, `email`, `phone`, `status`, `setup`, `createdAt`. `setup` is `complete`, `pending`, or `expired`.

Phones are stored as digits only, so `+91`, `91`, `0`, and spaced forms still match at sign-in. Password is at least 8 characters and needs a letter and a number.

Linking a school that already has a corporate returns "This school already belongs to a corporate." Invite and link are allowed while the corporate is suspended. Sign-in is not.

### Sign-in and session

On a school host, login looks up the school user first. If none exists, it tries the corporate admin for that school. The same email on the school wins. The same phone on the school wins for forgot-password.

The JWT user is the hidden school user (`userType` `tenant`, School Admin). Extra claims:

- `email` and `fullName` are the person's, not the hidden account
- `corporateAdminId` is `CorporateAdmin.id`
- `corporateId`
- `corporateUserId` is the login `User.id`

Hidden email shape: `corporate-acting.{adminId}.{tenantId}@edzul.invalid`. No Teacher row is created. Direct sign-in as that email is rejected: "Sign in with your corporate admin email or phone." School user lists, communication search, and message audiences hide these accounts. The email prefix still hides the row if the acting link is already gone. School edit and delete of them is rejected.

`GET /api/auth/corporate/campuses` returns `corporateId`, `corporateName`, `currentTenantId`, and campuses with `current`. Switch issues a new JWT for the other school. The hidden user id changes. The cookie is replaced.

Every authenticated API request loads `corporate_acting_users` by the JWT user id. A normal school user has no row and passes. These paths skip the check so a stale cookie cannot block them: `/api/auth` (exact), `/api/auth/login`, `/api/auth/logout`, `/api/auth/forget-password`, `/api/auth/reset-password-with-otp`, `/api/public`, `/api/webhooks`, tenant invite and register, corporate invite and register. `/api/auth/permissions` and `/api/auth/corporate/*` still recheck. Import routes do not use the shared controller adapter. `Guard` still returns the same revocation, and those routes respond with HTTP 401 and clear the cookie.

Messages:

- Unlinked or a hidden user without the corporate claim: "This campus is no longer available. Sign in again."
- Corporate not `active`: "This corporate is suspended."
- Person not `active`: "This account is not active."
- Switch to a school that is not in the group, while the current school may still be valid: HTTP 400, "This school is not part of your corporate."

Password change during a campus session updates the corporate login user. Forgot-password on a school host falls through to that person when no school user has the phone. A pending setup link returns the invite message instead of an OTP. Several corporate accounts on the same phone tell the person to use email.

Audit `actorId` is `corporateUserId`. When that differs from the hidden user, `details` also stores `actingUserId` and `corporateAdminId`. School `createdBy` stays the hidden user id.

### Local login caveat

Local `.env` has `NEXT_PUBLIC_HOST_TYPE=company`. On that host, `AuthService.login` does not try a corporate admin. Production school hosts use `HOST_TYPE=tenant`. To try the flow on localhost, set the host type to `tenant` for that run, or call `attemptCorporateSchoolLogin` directly.

## Frontend (#196)

The Master Dashboard is not part of these screens. It is `/master`, described below.

Company Ops is `/corporates`, next to Tenants. Create and edit a corporate, link and unlink schools, invite and remove admins. The setup link is always shown. Resend (`New link`) mints a new token until setup is complete. Choosing "Don't send" still returns the copyable link.

Public setup is `/corporate-register?token=...`. On a company host the success screen tells the person to sign in on a linked school. On a school host it continues to that school's sign-in page.

After a school login, `corporateAdminId` keeps the header switcher. Login and `GET /api/auth/permissions` both keep `corporateAdminId`, `corporateId`, `corporateUserId`, and `corporateName`. The header shows the person's name and email, never `@edzul.invalid`.

Switch saves the new token and user, clears cached school data, resets permissions, and reloads them. The acting user id and `tenantId` both change. The session-tenant query key includes that tenant id, so the header brand follows the school in the JWT.

HTTP 401 `code: "CORPORATE_ACCESS_REVOKED"` clears the auth cookie, signs the person out, and shows the message. A second 401 during that sign-out does not loop.

School user management already hides and blocks acting accounts. Do not add a way to edit them.

`hooks/use-auth.ts` already accepts `userType` `tenant` on a school host. The campus session uses that type, so the existing school screens are the session once a campus is chosen.

## Master Dashboard (#197)

A corporate admin opens `/master` from the school menu after signing in on a linked school. Company Ops does not show these figures on `/corporates` or in the campus switcher.

The page reads `corporate_campus_snapshots` for money, strength, and exams. The first request of an India calendar day measures each linked campus and saves one row. Later requests that day return those rows. The next India day saves a new row. A row saved before reading version 3 is measured once more and written back on the same day.

Attendance is not saved on the row. It is read when the page opens, so a morning visit and an afternoon visit can differ. A school with no staff attendance rows is not shown as 0%. The client does not keep the response for five minutes.

The group header shows fees collected this month against the same days last month, outstanding fee, collection rate, and student attendance today. Needs attention lists at most five schools: attendance not marked, attendance under 85%, collection under 75%, overdue fee, and five or more pending leave requests. A six-month collection chart sums the saved months. Strength and performance are line charts over those same months, one line per school. The branch table can be sorted. Open school uses the existing campus switch.

Each campus saves:

- Fees this month: payments marked paid or partial, from midnight IST. Pending payments are left out. Refunds are not subtracted. This matches the school dashboard. The previous figure is the same stretch of the previous India month.
- Outstanding: this year's negotiated fee for active students, minus paid and partial payments, plus refunds. A negative balance counts as nothing owed. Collection rate is demand minus outstanding, divided by demand. It is empty when demand is zero.
- Overdue: a positive balance in a section whose term date has passed.
- Size: active students and active staff. Inactive and deleted people are left out. New students are active records created this India month.
- Growth: change in active students since the previous snapshot. The first snapshot has no comparison.
- Leave pending: leave requests still pending. The call list starts at five.
- Ledger: this month's non-voided credits minus debits. It stays under the school name.
- Latest released exam: the newest exam whose status is published, in progress, completed, or locked. The pass rate is entered marks at or above the paper pass mark. An absent mark is entered and is not a pass. Draft and cancelled exams are left out. No entered marks reads as results not entered.
- Strength history: active students for each of the last six India months. This month matches the student count. An earlier month keeps a student who was deleted only after that month ended, and leaves out anyone marked inactive today.
- Performance history: pass rate of released exams that ended in each of those months. An exam that is still running is counted in the open month. A month with no entered marks is empty, not zero.

The six month bars use full earlier months and the current month up to the time of the snapshot. The strength and performance lines use that same month list.

Cross-campus transfer, shared fees and timetable, and a view-only corporate role stay deferred. Issues #194 through #197 are the planned corporate work.

## Tests

```bash
node --test lib/auth/corporate-session.test.js
node --test lib/backend/modules/corporates/corporate-access.test.js
node --test lib/backend/modules/corporates/corporate.integration.test.js
node --test lib/backend/modules/corporates/corporate-dashboard.test.js
node --test lib/backend/modules/corporates/corporate-dashboard-metrics.test.js
node --test lib/backend/modules/corporates/corporate-dashboard.integration.test.js
```

The lifecycle test needs `DATABASE_URL` and `JWT_SECRET`. It creates schools named `Proof School …` with a null domain and corporates named `Proof Corporate …`, then deletes only those rows. It does not send SMS.

`npm run test:rbac` checks the company boundary, including `/api/corporates`. The script still fails on older unguarded routes (academic years, print, query bot, staff attendance, and others). That failure is not this feature. Corporate invite and register are public on purpose, same as tenant invite and register.

## Main files

- `prisma/schema.prisma`, `prisma/migrations/20261004180000_corporate/`
- `lib/backend/modules/corporates/` — access rules, session, service, controller, tests
- `app/api/corporates/`, `app/api/auth/corporate/`
- `lib/backend/modules/auth/auth.service.js` — school-host fallback
- `lib/backend/modules/user/user.service.js` — hide acting users, password, forgot-password
- `lib/api/server-adapter.ts`, `app/api/auth/permissions/route.ts`, `lib/backend/modules/print/pdf-http.js`, `lib/backend/modules/query-bot/http-auth.ts` — recheck
- `lib/backend/rbac/audit.js`, `lib/backend/rbac/role-resolver.js`
- `lib/backend/auth/company-boundary.js`
- `app/(dashboard)/corporates/`, `components/corporates/` — Company Ops
- `app/(auth)/corporate-register/page.tsx` — public setup
- `components/layout/campus-switcher.tsx`, `components/auth/corporate-access-guard.tsx`
- `lib/auth/corporate-session.js` — person name, permissions merge, revoked code
- `lib/backend/modules/corporates/corporate-dashboard.js` — daily campus snapshot
- `app/(dashboard)/master/page.tsx` — Master Dashboard
