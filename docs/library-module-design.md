# Simple School Library Management

| Field | Value |
| --- | --- |
| **Author** | Engineering |
| **Date** | 2026-09-02 |
| **Status** | Draft |
| **Module key** | `library` (optional entitlement) |
| **Audience** | Senior engineers familiar with EduX / `school-management-application` |

---

## Overview

A school we visited still runs the library on two paper books: an **accession register** (what copies exist) and an **issue/return register** (who has what, until when). There is no library module in EduX today. `RoomType.library` in `prisma/schema.prisma` is only a campus-room label; `AutomationRule.sourceModule` already lists `"library"` and `NOTIFICATION_EVENTS.LIBRARY_BOOK_OVERDUE` is catalog-only until this module ships (`lib/backend/modules/communication/event-catalog.js`).

This design adds a **small, desk-first library module** that replaces those two registers. It is not Koha, not MARC21, not a public OPAC. It is a catalog of titles + accessioned copies, issue/return/renew against students and staff already in the ERP, an overdue list, and the three reports a librarian actually prints. It follows the same operational-module shape as hostel and transportation: Prisma models with composite tenant identity, `lib/backend/modules/library/`, `app/api/library/**`, dashboard pages, React Query hooks, RBAC verbs, nav group, and a company-controlled entitlement so schools without a library never see it.

**Scale assumption:** 1–5k copies, tens of issues per day, one or two librarians. Latency is irrelevant. **Correctness of copy status** (a copy cannot be issued twice) is the only hard invariant.

---

## Background & Motivation

### Current state

- Librarian writes accession numbers, titles, authors, publishers, years, prices, and sources by hand.
- Issues and returns are a second register: borrower name, book, date, due date, returned?
- Overdue chasing is a ruler and a red pen.
- The ERP already has the borrower master the librarian needs: `Student` + `StudentEnrollment` (admission number, class, section) and `Teacher` (all staff types). Hostel and transport already assign those people to operational resources without a second roster.

### Pain

- Lost register page = lost history.
- Cannot answer “who has accession 1842?” or “what is overdue today?” without scanning the book.
- New academic year / promotion does not update the paper register.
- School admin has no visibility; the module cannot be sold or demoed.

### Why now

The product request is explicit and narrow: replace the paper desk. Adjacent systems already anticipated this (`book_overdue` template, `sourceModule = "library"`). Hostel (`StudentHostelAllocation`) and transport (`StudentTransportAssignment`) prove the “catalog + assign existing students” pattern. Store (`StoreProduct`) is **not** the right analog — store books are sold stock; library copies are loaned identity.

---

## Goals & Non-Goals

### Goals (v1)

1. Catalog **titles** and **individual copies** identified by accession number.
2. **Issue** a copy to an enrolled student, or optionally to a staff member (`Teacher`).
3. **Return** and **renew** from the same desk.
4. **Overdue list** derived from open issues past `dueAt`.
5. Search by title, author, accession number (and optional ISBN text).
6. Reports that replace the registers: accession list, currently issued, overdue.
7. Tenant isolation, entitlement, and RBAC consistent with hostel/transport.
8. A librarian who already has the paper accession list can be live in a day (CSV import + desk).

### Non-goals (explicitly out of v1)

| Out | Why |
| --- | --- |
| Koha / ILS / MARC21 / AACR2 / z39.50 | Wrong product. Thousands of books, one desk. |
| Public OPAC / student self-issue / kiosk | Circulation is staff-mediated. Self-issue needs auth, payments, and anti-theft we do not have. |
| Parent-portal “borrowed books” page | Parents do not run the desk. Overdue can still notify via existing Communications. |
| Barcode/QR generation, camera scan, ISBN API lookup | High integration cost. Accession field is keyboard-first so a USB wedge scanner that types + Enter works later for free. |
| Fines, fee heads, payments, cash drawer | Fees already exist as a separate entitled module. Lost book = status change + note, not a ledger. |
| Reservations / holds / waitlists | One desk, walk-up issue. Adds queue UX we do not need. |
| Digital resources / e-books | Different product. |
| Multi-branch / multi-library | One school, one desk. `RoomType.library` already models the physical room if they care. |
| Inter-library loan | Out of scope. |
| Periodicals check-in, acquisition POs, binding/repair workflows | Catalog status `withdrawn` / `damaged` is enough. |
| Class-set bulk issue (40 copies of a textbook) | Nice later; v1 is one accession at a time (CSV covers accessioning, not issuing). |
| Cover images, membership cards, OPAC discovery facets | Gold-plating. |
| `libraryOptedIn` on `StudentEnrollment` | Hostel/transport opt-in exists because those are capacity-limited paid services. Every enrolled student may borrow. |
| Reusing `StoreProduct` as the catalog | Sale stock ≠ loaned copy. Different identity, status, and reports. |
| ZAI tools for library | Empty `zaiTools` like hostel. Add later if asked. |
| New `EmployeeType.librarian` | Staff already use `clerk` / `other`. Role is RBAC, not employee type. |

### Cheap inclusions (in v1 because they are small and useful)

- Optional **ISBN** text on the title (no lookup).
- **Copy status** enum (`available`, `issued`, `lost`, `withdrawn`, `damaged`).
- Optional **category** lookup (Fiction, Reference, Textbook) — librarian-defined, like a thin `StoreCategory`.
- **Staff borrowing** via existing `Teacher`.
- **CSV/XLSX accession import** so 1–5k paper rows can land in an afternoon.
- Accession `<input>` is a single field that submits on Enter (USB scanner-ready).
- Tenant **loan policy** row (`defaultLoanDays`, `maxOpenIssuesPerStudent`, `maxOpenIssuesPerStaff`, `maxRenewals`) with defaults; no fee math.

---

## Key Decisions

1. **Optional product module `library`, fail-closed.** Same contract as hostel/transport. Company enables it per tenant via `TenantModuleEntitlement`. Missing row = hidden. Register in `lib/modules/product-modules.js` so `Guard.action` in `lib/backend/rbac/guards.js` and `isHrefEntitled` in `stores/permission-store.ts` pick it up automatically.

2. **Permission verbs match the catalog, not the prompt’s `library:view`.** Existing style is `module:action`. Hostel is `hostel:read`, `hostel:manage`, `hostel:assign-staff`, `hostel:allocate`. Transport is `transport:read`, `transport:write`, `transport:assign` plus driver-scoped `transport:read:assigned` and `transport:trip` (library has no assigned/trip analog). Library uses:
   - `library:read` — catalog, issues, overdue, reports
   - `library:manage` — titles, copies, categories, settings, import
   - `library:circulate` — issue, return, renew, mark-lost
   Split catalog vs desk the way hostel splits manage vs allocate, even though one librarian usually holds both.

3. **Title + copy, not “a book row.”** The paper accession register is copy-identity. Two physical copies of the same textbook are two accessions on one title. Search is mostly on the title; circulation is always on the copy.

4. **No parallel borrower master. Person identity is `borrowerStudentId` / `borrowerTeacherId`, never the enrollment row.** Student issue body is `{ copyId, enrollmentId }` — the service loads that **active** enrollment, persists `borrowerStudentId = enrollment.studentId` and `enrollmentId` as a display FK, and denormalizes class/name strings onto the issue (see Decision 6). Staff issue body is `{ copyId, teacherId }`. Exactly one of `enrollmentId` | `teacherId` is accepted. Desk “return by person” and the borrower panel query the stable person id. Do not invent `LibraryMember`.

5. **Copy `status` is the operational source of truth; open issue is derived, not stored on the copy.** Hostel derives occupancy from active allocations. Library cannot — copies are also lost/withdrawn. There is **no** `LibraryCopy.currentIssueId` (a 1:1 UUID FK would be a tenant-unsafe exception and would drift on lost/return). Open issue = the unique `LibraryIssue` with `copyId` + `status = 'issued'`, enforced by a partial unique index. Issue/return/lost run in `prisma.$transaction` and flip `LibraryCopy.status` with a `WHERE status = 'available'` (or `'issued'`) `updateMany` so a double-click cannot issue the same copy twice. `PUT /copies/:id` must never write `status = issued`.

6. **Issues outlive promotion; class/section on the ticket is a string snapshot.** Promotion (`lib/backend/modules/promotion/promotion.service.js`) sets the old enrollment `status: "promoted"` and inserts a new `active` row — it does not delete the old one. After rollover the desk search returns the **new** enrollment; open books still belong to the same `borrowerStudentId`. The borrower panel therefore keys on `studentId` / `teacherId`, not `enrollmentId`. `enrollmentId` is best-effort (`onDelete: SetNull`) for a deep-link while the row lives. Reports must not depend on that join: at insert, copy `borrowerName`, `admissionNumber` or `employeeCode`, `gradeName`, `sectionName`, `academicYearName` onto `LibraryIssue`.

7. **No enrollment opt-in flag.** Unlike `schoolTransportOptedIn` / `hostelOptedIn` on `StudentEnrollment`.

8. **Accession number is a librarian-entered string, unique per tenant.** Do not reuse `IdSequencePattern` in v1 (`entityType` is only `"admission" | "employee_code"`). Accession numbers already exist on paper and often have prefixes (`A-001`, `T-102`). Suggest next numeric suffix in the UI; do not auto-mint unless the librarian asks.

9. **Desk path is the module home.** `/library` is search-student → issue-by-accession / return-by-accession-or-student. Catalog and reports are secondary nav items. Mirror visitors (daily desk) more than hostel (setup-heavy).

10. **Reuse the stubbed `book_overdue` notification; do not build a parent portal page.** `DEFAULT_AUTOMATION_EVENTS` currently filters library out. v1 un-filters it, adds `library_overdue` to the default set in `runNotificationJobs` (so `POST /api/communications/jobs/run` with `{ allTenants: true }` picks it up), and lets Communications deliver. **Do not** add `library.book_overdue` to `PARENT_CRITICAL_EVENTS` — that set is what auto-attaches WhatsApp/SMS/email on seed; leaving it out keeps the rule `in_app` only until a tenant turns channels on. Deep link `library` → `/parent-portal` in `communication.service.js` stays as-is. Parent portal gets no borrowed-books page.

11. **CSV import is in v1; the student import wizard is not extended.** `lib/backend/modules/imports/imports.service.js` is a student/faculty XLSX pipeline. Library gets its own `POST /api/library/import` so we do not entangle admission validation with accession rows.

12. **New default role `Librarian`.** Additive seed (`DEFAULT_ROLE_SEED_VERSION` 6 → 7). Principal gets all three library perms; School Admin already has `admin:super`. `Receptionist / Clerk` does not get circulation. Put `Librarian` in the existing `Support Staff` group (`DEFAULT_GROUPS` already has it). Do not add a new `Library` group.

13. **Calendar dates are `@db.Date` in `Asia/Kolkata`, computed on the server.** `dueAt` is a date, not a timestamptz. There is no tenant timezone column. Helper `libraryCalendarDate()` → `YYYY-MM-DD` in `Asia/Kolkata`. `addDays` / `parseLibraryDate` are **YYYY-MM-DD string arithmetic**, not `Date` math. `GET /api/library/settings` returns `today` from that helper. The desk must use that string (or omit `dueAt` and let the server default). Do not compute “today” or default due in the browser. Do not cite `Holiday.startDate` or hostel `fromDate`. The in-repo date-column pattern is `LeaveRequest.startDate` / `endDate` `DateTime @db.Date`.

---

## Proposed Design

### Where it sits

```mermaid
flowchart TB
  subgraph ui [Dashboard App Router]
    Desk["/library desk"]
    Catalog["/library/catalog"]
    Issues["/library/issues"]
    Reports["/library/reports"]
  end

  subgraph client [Existing client stack]
    Hooks["hooks/use-library.ts"]
    Api["lib/api/library.ts"]
    Nav["hooks/use-nav-groups.ts"]
    Cards["lib/dashboard/module-cards.ts"]
    Perms["stores/permission-store.ts"]
  end

  subgraph api [Next API]
    Routes["app/api/library/**"]
    Guard["Guard.action + entitlement"]
  end

  subgraph backend [Backend module]
    Ctrl["library.controller.js"]
    Svc["library.service.js"]
    Dates["library-dates.js"]
    Imp["library-import.js"]
    Note["library-notifications.js"]
  end

  subgraph data [PostgreSQL via Prisma]
    Title[LibraryTitle]
    Copy[LibraryCopy]
    Issue[LibraryIssue]
    Settings[TenantLibrarySettings]
    Student[Student / Enrollment]
    Staff[Teacher]
  end

  Desk --> Hooks
  Catalog --> Hooks
  Issues --> Hooks
  Reports --> Hooks
  Hooks --> Api --> Routes --> Guard --> Ctrl --> Svc
  Svc --> Dates
  Svc --> Title
  Svc --> Copy
  Svc --> Issue
  Svc --> Settings
  Svc --> Student
  Svc --> Staff
  Imp --> Title
  Imp --> Copy
  Note --> Dates
  Note --> Issue
  Nav --> Perms
  Cards --> Perms
```

The wiring is the same as hostel:

| Layer | Hostel (reference) | Library |
| --- | --- | --- |
| Schema | `HostelBlock` … `StudentHostelAllocation` | `LibraryTitle`, `LibraryCopy`, `LibraryIssue`, … |
| Service | `lib/backend/modules/hostel/hostel.service.js` | `lib/backend/modules/library/library.service.js` |
| Controller | `hostel.controller.js` + `responseHandler` | same shape |
| API | `app/api/hostel/allocations/route.ts` → `Guard.action` + `invokeBackendController` | `app/api/library/**` |
| Client | `lib/api/hostel.ts`, `hooks/use-hostel.ts` | `lib/api/library.ts`, `hooks/use-library.ts` |
| UI | `app/(dashboard)/hostel/...` + `components/hostel/*-dialog.tsx` | `app/(dashboard)/library/...` + `components/library/*` |
| Nav | group title `"Hostel Management"` | group title `"Library"` |
| Entitlement | `key: "hostel"` | `key: "library"` |

### Daily desk flow

```mermaid
sequenceDiagram
  actor Lib as Librarian
  participant Desk as /library
  participant Enr as GET /api/enrollments?search=
  participant Panel as GET /api/library/borrowers/students/:studentId
  participant Acc as GET /api/library/copies?accession=
  participant Issue as POST /api/library/issues
  participant Tx as prisma.$transaction

  Lib->>Desk: Type student name / admission / roll
  Desk->>Enr: reuse existing enrollment search
  Enr-->>Desk: up to 40 active enrollments
  Lib->>Desk: Select student (keep studentId + enrollmentId)
  Desk->>Panel: GET /api/library/borrowers/students/:studentId
  Panel-->>Desk: open issues for this student (any enrollment)
  Lib->>Desk: Type accession, Enter
  Desk->>Acc: lookup copy by accession
  Acc-->>Desk: copy + title + status + open issue (if any)
  alt status != available
    Desk-->>Lib: Block with current holder / status
  else available
    Lib->>Desk: Confirm due date (settings.today + defaultLoanDays, or omit dueAt)
    Desk->>Issue: enrollmentId + copyId (+ optional dueAt YYYY-MM-DD)
    Issue->>Tx: updateMany copy WHERE status=available
    Tx-->>Issue: copy.status=issued, LibraryIssue created
    Issue-->>Desk: issued
  end
```

Return by accession: lookup copy → if `status = issued`, load the unique open `LibraryIssue` for that `copyId` → `POST /api/library/issues/:id/return`. Return by person: `GET /api/library/borrowers/students/:studentId` (or `/staff/:teacherId`) lists **all** open issues for that person, including books issued against a previous (now `promoted`) enrollment. After year rollover the picker shows the new class; the open-books list does not empty.

### Copy status state machine

```mermaid
stateDiagram-v2
  [*] --> available: accession created
  available --> issued: circulate.issue
  issued --> available: circulate.return
  issued --> lost: circulate.lost
  available --> lost: PUT shelf inventory
  available --> withdrawn: PUT weeding
  available --> damaged: PUT
  damaged --> available: PUT repaired
  damaged --> withdrawn: PUT written off
  lost --> available: PUT found, no open issue
  lost --> withdrawn: PUT written off
  withdrawn --> [*]
```

One transition table — circulation and `PUT /copies/:id` both obey it. There is **no** `issued → damaged` arrow: return first, then `PUT damaged`. `issued` is written only by circulate.

| From | To | Writer | Extra guard |
| --- | --- | --- | --- |
| available | issued | `POST /issues` (`library:circulate`) | `updateMany` where `status=available`; loan cap |
| issued | available | `POST /issues/:id/return` | issue must be `issued`; then `updateMany` where `status=issued` |
| issued | lost | `POST /issues/:id/lost` | closes issue as `lost`; copy `lost`; **no** open issue remains |
| available | damaged | `PUT /copies/:id` (`library:manage`) | |
| damaged | available | `PUT /copies/:id` | |
| available | withdrawn | `PUT /copies/:id` | |
| damaged | withdrawn | `PUT /copies/:id` | |
| available | lost | `PUT /copies/:id` | shelf inventory; no open issue exists |
| lost | withdrawn | `PUT /copies/:id` | |
| lost | available | `PUT /copies/:id` | found book; **reject** if any `LibraryIssue` for this copy has `status=issued` |
| * | issued | **rejected** on PUT | circulation only |
| issued | * | **rejected** on PUT | circulation only |
| withdrawn | * | **rejected** in v1 | terminal |

Lost from an open issue does **not** put the copy back on the shelf. No fine is computed. Found-book (open question 7) is in v1 as the `lost → available` PUT row above.

### Circulation correctness

Issue is a single transaction. Public body is `{ copyId, enrollmentId?, teacherId?, dueAt? }` — not a free-floating `studentId`.

```js
// library.service.js — issueCopy(data, tenantId)
async function issueCopy(data, tenantId) {
  const { copyId, enrollmentId, teacherId, dueAt } = data || {};
  if (!copyId) throw new Error("Copy is required.");
  const hasEnrollment = Boolean(enrollmentId);
  const hasTeacher = Boolean(teacherId);
  if (hasEnrollment === hasTeacher) {
    throw new Error("Provide exactly one of enrollmentId or teacherId.");
  }

  const settings = await getOrCreateSettings(tenantId);
  const due = dueAt
    ? parseLibraryDate(dueAt) // YYYY-MM-DD; reject unparseable
    : addDays(libraryCalendarDate(), settings.defaultLoanDays);

  return prisma.$transaction(async (tx) => {
    let borrowerStudentId = null;
    let borrowerTeacherId = null;
    let snapshot = {};

    if (hasEnrollment) {
      const enrollment = await tx.studentEnrollment.findFirst({
        where: { id: enrollmentId, tenantId, status: "active" },
        include: {
          student: { select: { id: true, firstName: true, lastName: true, admissionNumber: true } },
          grade: { select: { gradeName: true } },
          section: { select: { sectionName: true } },
          academicYear: { select: { name: true } },
        },
      });
      if (!enrollment) throw new Error("Active enrollment not found.");
      borrowerStudentId = enrollment.studentId;
      snapshot = {
        borrowerName: `${enrollment.student.firstName} ${enrollment.student.lastName}`.trim(),
        admissionNumber: enrollment.student.admissionNumber ?? null,
        employeeCode: null,
        gradeName: enrollment.grade?.gradeName ?? null,
        sectionName: enrollment.section?.sectionName ?? null,
        academicYearName: enrollment.academicYear?.name ?? null,
      };
      const openCount = await tx.libraryIssue.count({
        where: { tenantId, borrowerStudentId, status: "issued" },
      });
      if (openCount >= settings.maxOpenIssuesPerStudent) {
        throw new Error(`Limit of ${settings.maxOpenIssuesPerStudent} open books reached.`);
      }
    } else {
      const teacher = await tx.teacher.findFirst({
        where: { id: teacherId, tenantId, status: "active" },
      });
      if (!teacher) throw new Error("Staff member not found or not active.");
      borrowerTeacherId = teacher.id;
      snapshot = {
        borrowerName: teacher.fullName,
        admissionNumber: null,
        employeeCode: teacher.employeeCode ?? null,
        gradeName: null,
        sectionName: null,
        academicYearName: null,
      };
      const openCount = await tx.libraryIssue.count({
        where: { tenantId, borrowerTeacherId, status: "issued" },
      });
      if (openCount >= settings.maxOpenIssuesPerStaff) {
        throw new Error(`Limit of ${settings.maxOpenIssuesPerStaff} open books reached.`);
      }
    }

    const flipped = await tx.libraryCopy.updateMany({
      where: { id: copyId, tenantId, status: "available" },
      data: { status: "issued" },
    });
    if (flipped.count !== 1) throw new Error("Copy is not available.");

    return tx.libraryIssue.create({
      data: {
        tenantId,
        copyId,
        status: "issued",
        borrowerStudentId,
        enrollmentId: hasEnrollment ? enrollmentId : null,
        borrowerTeacherId,
        dueAt: due,
        ...snapshot,
      },
    });
  });
}
```

`updateMany` + expected `count === 1` is the concurrency control. Do not rely on a read-then-write, and do not set a `currentIssueId`. Return / lost flip the copy the same way (`WHERE status = 'issued'`) and set the issue to `returned` / `lost`. A partial unique index in the **same** Prisma migration backs the “one open issue per copy” rule. This repo has no partial unique indexes today; this is the first, added as extra SQL in the generated migration — not analogous to the hostel opt-in backfill.

```sql
CREATE UNIQUE INDEX "library_issues_one_open_per_copy"
  ON "library_issues" ("tenantId", "copyId")
  WHERE "status" = 'issued';
```

Prisma cannot express partial unique indexes in the schema DSL.

### Search

One desk search box, two resolvers:

1. If the query looks like an accession (no spaces, or matches an exact/prefix accession) → copy lookup first.
2. Otherwise title/author/ISBN `contains` + `mode: "insensitive"` on `LibraryTitle`, same pattern as `enrollment.service.js` search (`rollNumber` / `firstName` / `lastName`, `take: 40`).

Student picker **reuses** `useEnrollments({ search, status: "active" })` from `components/store/distribute-page.tsx` (debounce 300ms, min 2 chars). Extend enrollment search to also match `student.admissionNumber` — today `lib/backend/modules/enrollments/enrollment.service.js` only searches roll + first/last name. That one-line OR is a library-desk requirement and helps store/visitors too.

Staff picker must **not** call `GET /api/teachers?status=active` on desk mount — `getAllTeachers` today has `status` but **no `search` and no `take`**, so it returns every staff row. Add `search` on `fullName` / `employeeCode` in `teachers.service.js#getAllTeachers`, matching enrollments exactly:

```js
take: filters.search ? 40 : undefined,
```

Desk sends `search` + `status=active` after 2 characters (debounce 300ms). Unfiltered `GET /api/teachers` (staff admin `useTeachers()`) stays unbounded — a global `take: 40` would silently truncate the directory. Do not invent a library-specific staff table.

### Loan policy

`TenantLibrarySettings` is a 1:1 tenant row, same shape as `TenantLeaveConfiguration`:

| Field | Default | Meaning |
| --- | --- | --- |
| `defaultLoanDays` | 14 | `dueAt = libraryCalendarDate() + N` (`@db.Date`, `Asia/Kolkata`) |
| `maxOpenIssuesPerStudent` | 2 | Open `status = issued` rows for `borrowerStudentId` |
| `maxOpenIssuesPerStaff` | 5 | Open `status = issued` rows for `borrowerTeacherId` |
| `maxRenewals` | 1 | Renew rejected if `renewCount >= max` |
| `renewalDays` | 14 | Added to the **date value** of `dueAt`. Overdue renewals are **rejected** in v1 (do not rebase onto today). |

**Date convention (implement this, nothing else):**

- `dueAt DateTime @db.Date` — same Prisma shape as `LeaveRequest.startDate` / `endDate`.
- `issuedAt` / `returnedAt` stay timestamptz (when the desk action happened).
- `libraryCalendarDate()` returns `YYYY-MM-DD` in `Asia/Kolkata`. Tenant has no timezone column. Never use `Date#toISOString().slice(0, 10)` (UTC; overdue at 05:30 IST). Never use `new Date()` in the browser to decide the calendar day.
- `addDays(isoDate, n)` and `parseLibraryDate(s)` are **string arithmetic** on `YYYY-MM-DD` (split year/month/day, apply civil-calendar add). Do not add milliseconds to a `Date`.
- `GET /api/library/settings` returns `{ …policy, today: libraryCalendarDate() }`. Desk default due = `addDays(settings.today, defaultLoanDays)` **or** omit `dueAt` on POST and let the server default. Preferred: omit `dueAt` unless the librarian edits the date.
- Desk tab “Today’s issues”: `GET /api/library/issues?issuedOn=<settings.today>`. Server compares the Kolkata calendar date of `issuedAt` to that `YYYY-MM-DD`. Do **not** send client-invented `from`/`to` timestamps.
- `GET /issues?from=&to=` if kept are **Kolkata calendar dates** (`YYYY-MM-DD`), not timestamptz bounds.
- Overdue: `status = 'issued' AND dueAt < libraryCalendarDate()`.
- `GET /reports/overdue?asOf=` and `GET /issues?status=overdue` default `asOf` to `libraryCalendarDate()`.
- If the client sends `dueAt`, it must be `YYYY-MM-DD`. Reject anything else.

Get-or-create settings on first circulate or first `GET /settings`. Settings UI is a dialog on `/library`, not a sixth nav item. `library-dates.js` ships in **PR 2** with settings so `today` is available before circulation.

### Overdue job (students vs staff)

`library-notifications.js` runs from `runNotificationJobs` as `library_overdue`:

1. Select `LibraryIssue` where `tenantId`, `status = 'issued'`, `dueAt < libraryCalendarDate()`.
2. **Student issues** (`borrowerStudentId` set): resolve parent user ids the same way `fee-notifications.js` does. Payload `{ bookTitle, borrowerName, dueLabel }`. Audience is parents only.
3. **Staff issues** (`borrowerTeacherId` set): if `Teacher.userId` is set, notify that user; else skip. Never invent a parent audience. Never send the student sentence with an empty name.
4. Change the seeded template body from `{{studentName}}` to `{{borrowerName}}` (subject can stay “Library book overdue — {{bookTitle}}”).
5. Keep `book_overdue` **out** of `PARENT_CRITICAL_EVENTS`.
6. Dispatch is already entitlement-gated via `notificationModules: ["library"]`.

### Date helper

Put `libraryCalendarDate`, `addDays`, and `parseLibraryDate` in `lib/backend/modules/library/library-dates.js` (PR 2). `addDays` is civil YYYY-MM-DD arithmetic. Do not scatter `toISOString().slice(0, 10)` or browser-local `new Date()`.

### CSV / XLSX import

Template columns map the paper accession register:

`accessionNumber*, title*, author, publisher, year, isbn, category, callNumber, price, source, acquiredOn, language`

Rules:

- Template headers are the **only** supported set in v1. No column-mapping UI. Paper ledgers must be copied into the downloaded XLSX.
- `accessionNumber` unique per tenant.
- **Auto-merge titles only when the key is discriminating:** non-empty `isbn`, **or** both `title` and `author` non-empty. Match is `lower(trim(title)) + lower(trim(author)) + lower(trim(isbn))`. If author **and** isbn are blank, **do not merge** — each row creates its own `LibraryTitle` (stops every “Hindi” / “Grammar” line collapsing into one title). An optional `titleId` column forces attach-to-existing.
- `year` is optional. Blank → `null`. If present, must parse as a 4-digit integer (`/^\d{4}$/`); `2019-20` and `n.d.` → row error, not a throw.
- Category created if the name is new.
- Dry-run (`?preview=true`) returns `{ ok, errors: [{ row, code, message, accessionNumber? }] }` without writes.
- Preview / import error codes: `missing_title`, `missing_accession`, `duplicate_in_file` (same accession twice in the upload), `accession_exists` (already in DB), `year_unparseable`, `title_not_found` (bad `titleId`).
- Cap ~10k rows per file. 5k copies is the product target.

### Librarian role and who sees what

| Role | Library perms |
| --- | --- |
| School Admin | `admin:super` (already) |
| Principal | `library:read`, `library:manage`, `library:circulate` |
| **Librarian** (new) | `library:read`, `library:manage`, `library:circulate`, `students:read`, `teachers:read`, `dashboard:view`, `reports:view`, `staff-attendance:read:own`, `staff-attendance:mark:own`, `leave:read:own`, `leave:apply` |
| Transport Manager / Accountant / Teachers / `Receptionist / Clerk` | none |

`Librarian` is added to `DEFAULT_ROLES` in `lib/backend/rbac/seed-roles.js` under the existing group **`Support Staff`**. Bump `DEFAULT_ROLE_SEED_VERSION` in `lib/backend/rbac/seed-version.js` from **6 → 7** so existing tenants receive the role additively (`seedDefaultRoles` never removes custom grants).

Add `"Librarian"` to `STAFF_ROLE_HINTS` and `"library:read"` to `STAFF_PERM_HINTS` in `lib/auth/surface-mode.ts` so a librarian is not misclassified as a parent surface.

### UI map

Feel: `PageHeader`, `Breadcrumbs`, `DynamicDataTable`, `EmptyState`, dialogs — same as `app/(dashboard)/hostel/allocations/page.tsx` and `app/(dashboard)/visitors/page.tsx`.

| Route | Permission | Purpose |
| --- | --- | --- |
| `/library` | `library:read` (circulate actions gated) | **Desk.** Student/staff search, accession field, issue / return / renew. Tabs: Today’s issues, Overdue. |
| `/library/catalog` | `library:read` | Titles table; expand/drawer for copies. Create/edit title and add copies (`library:manage`). |
| `/library/catalog/[titleId]` | `library:read` | Title detail + copy list + add accession dialog. |
| `/library/issues` | `library:read` | Filterable issue register: open / overdue / returned. |
| `/library/reports` | `library:read` | Accession list, currently issued, overdue. Print + CSV. |

Nav group (insert after Hostel in `hooks/use-nav-groups.ts`; `LibraryBig` is already imported there):

```
Library
  Desk            /library/catalog (PR 2) → /library (PR 3)    library:read
  Catalog         /library/catalog                             library:read
  Issues          /library/issues (PR 3)                       library:read
  Reports         /library/reports (PR 4)                      library:read
```

PR 2 ships Catalog only in the nav (plus the card). PR 3 adds Desk + Issues and retargets the first item. PR 4 adds Reports. Never advertise a route that 404s.

Dashboard card in `lib/dashboard/module-cards.ts` (`category: "operations"`, priority 73, between hostel 72 and transport 74), `permission: "library:read"`. Add `"library"` to `ModuleCardIconKey` in `lib/dashboard/module-cards.ts` **and** to `ICON_MAP` in `components/dashboard/generic-staff-dashboard.tsx` (Lucide `LibraryBig` is fine). Without the icon map the card will not typecheck.

**Do not merge a dead Desk link.** Until PR 3 ships circulation, nav Desk + dashboard card `href` is `/library/catalog`. PR 3 flips both to `/library`. No placeholder 404.

`PagePermissionGate` + `isHrefEntitled` already hide the group when the tenant is not entitled, once `product-modules.js` lists `/library` and `/api/library`.

### Entitlement registration

Add to `OPTIONAL_MODULE_KEYS` and `PRODUCT_MODULES`:

```js
{
  key: "library",
  label: "Library",
  description: "Accession catalog, issue and return, overdue list",
  category: "operations",
  navGroupTitles: ["Library"],
  routePrefixes: ["/library"],
  apiPrefixes: ["/api/library"],
  rbacModules: ["library"],
  parentRoutePrefixes: [],
  parentApiPrefixes: [],
  zaiTools: [],
  notificationModules: ["library"],
}
```

`notificationModules: ["library"]` is what lets `notification-dispatch.service.js` call `isModuleEnabled` and skip overdue sends when the school is not entitled.

`getModuleUsage` in `lib/backend/modules/entitlements/entitlements.service.js` gains `library: { titles, copies, openIssues }` so the company tenant form (`components/tenants/tenant-services-picker.tsx`) can warn before disable.

**Existing tenants stay fail-closed** until a company user ticks Library. That is the hostel/transport contract (`Missing rows = not entitled`). Demo/sales tenants that should have it need an explicit entitlement flip — call this out in rollout, do not silently enable for everyone.

---

## API / Interface Changes

All routes live under `/api/library`. Every handler:

```ts
await Guard.action(req, 'library:read') // or manage / circulate
const LibraryController = (await import('@backend/modules/library/library.controller.js')).default
return invokeBackendController(LibraryController, 'methodName', req)
```

Same as `app/api/hostel/allocations/route.ts`.

### Catalog

| Method | Path | Perm | Notes |
| --- | --- | --- | --- |
| GET | `/api/library/settings` | read | Get-or-create defaults. Body includes `today: libraryCalendarDate()` (`YYYY-MM-DD`, IST). |
| PUT | `/api/library/settings` | manage | |
| GET/POST | `/api/library/categories` | read / manage | |
| PUT/DELETE | `/api/library/categories/:id` | manage | Block delete if titles reference it |
| GET | `/api/library/titles` | read | `?q=&categoryId=&page=` |
| POST | `/api/library/titles` | manage | |
| GET/PUT/DELETE | `/api/library/titles/:id` | read / manage / manage | Delete blocked if any copy exists |
| GET | `/api/library/titles/:id/copies` | read | |
| POST | `/api/library/copies` | manage | body includes `titleId`, `accessionNumber` |
| GET | `/api/library/copies` | read | `?accession=&status=&q=` — desk lookup; include the open issue (if any) by querying `LibraryIssue` `status=issued` |
| GET | `/api/library/copies/:id` | read | |
| PUT | `/api/library/copies/:id` | manage | Catalog fields + **only** the PUT rows in the transition table. Reject `status=issued`. Reject `status=available` if an open issue exists. Never accept a client `currentIssueId`. |
| DELETE | `/api/library/copies/:id` | manage | Only if **no** `LibraryIssue` rows exist; otherwise `PUT withdrawn` |
| POST | `/api/library/import` | manage | `{ preview?: boolean }` + multipart xlsx/csv |

### Circulation

| Method | Path | Perm | Notes |
| --- | --- | --- | --- |
| POST | `/api/library/issues` | circulate | `{ copyId, enrollmentId?, teacherId?, dueAt? }` — **exactly one** of `enrollmentId` \| `teacherId`. Service resolves `borrowerStudentId` from the enrollment. |
| GET | `/api/library/issues` | read | `?status=issued\|overdue\|returned\|lost&studentId=&teacherId=&copyId=&issuedOn=&from=&to=` — `studentId` filters `borrowerStudentId` (all enrollments). `issuedOn` / `from` / `to` are Kolkata `YYYY-MM-DD`, not timestamps. Desk Today = `issuedOn=<settings.today>`. Do not filter open books by `enrollmentId`. |
| GET | `/api/library/issues/:id` | read | |
| POST | `/api/library/issues/:id/return` | circulate | |
| POST | `/api/library/issues/:id/renew` | circulate | Reject if `dueAt < libraryCalendarDate()` or `renewCount >= maxRenewals` |
| POST | `/api/library/issues/:id/lost` | circulate | issue → `lost`, copy → `lost` |
| GET | `/api/library/borrowers/students/:studentId` | read | Open + recent issues for **this student**, any enrollment. Desk side panel after promotion. |
| GET | `/api/library/borrowers/staff/:teacherId` | read | Same for staff. |
| GET | `/api/library/reports/accession` | read | Use snapshot columns for borrower/class, not a required enrollment join |
| GET | `/api/library/reports/issued` | read | |
| GET | `/api/library/reports/overdue` | read | `?asOf=YYYY-MM-DD` default `libraryCalendarDate()` |

Controller methods use `responseHandler(res, "success" \| "fail", data, message)` exactly as hostel.

### Client

`lib/api/library.ts` mirrors `lib/api/hostel.ts`: typed interfaces + `unwrapList` + thin `apiClient` wrappers.

`hooks/use-library.ts` mirrors `hooks/use-hostel.ts`: React Query keys `["library-titles"]`, `["library-copies"]`, `["library-issues"]`, `["library-settings"]`; mutations invalidate the related keys and toast via `sonner`.

### Route permissions

Add to `lib/rbac/route-permissions.ts`:

```ts
'/library': {
  view: 'library:read',
  create: 'library:circulate',
  edit: 'library:circulate',
  extra: { manage: 'library:manage' },
},
'/library/catalog': {
  view: 'library:read',
  create: 'library:manage',
  edit: 'library:manage',
  delete: 'library:manage',
},
'/library/issues': {
  view: 'library:read',
  create: 'library:circulate',
  edit: 'library:circulate',
},
'/library/reports': {
  view: 'library:read',
},
```

---

## Data Model Changes

All models follow the house style in `prisma/schema.prisma`:

- `id String @id @default(uuid())`
- `tenantId String` + `Tenant` relation `onDelete: Cascade`
- composite `@@unique([id, tenantId], name: "…_tenant_identity")`
- child FKs are `fields: [xId, tenantId], references: [id, tenantId]`
- `createdById` / `updatedById` / timestamps
- `@@map("snake_plural")`
- camelCase quoted columns (Prisma default; matches existing tables)

### Enums

```prisma
enum LibraryCopyStatus {
  available
  issued
  lost
  withdrawn
  damaged
}

enum LibraryIssueStatus {
  issued
  returned
  lost
}
```

### Models

```prisma
model TenantLibrarySettings {
  id                       String   @id @default(uuid())
  tenantId                 String   @unique
  defaultLoanDays          Int      @default(14)
  maxOpenIssuesPerStudent  Int      @default(2)
  maxOpenIssuesPerStaff    Int      @default(5)
  maxRenewals              Int      @default(1)
  renewalDays              Int      @default(14)

  createdById String?
  updatedById String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  tenant Tenant @relation(fields: [tenantId], references: [id], onDelete: Cascade, onUpdate: Cascade)

  @@unique([id, tenantId], name: "tenant_library_settings_tenant_identity")
  @@map("tenant_library_settings")
}

model LibraryCategory {
  id          String  @id @default(uuid())
  tenantId    String
  name        String
  description String?

  createdById String?
  updatedById String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  tenant Tenant         @relation(fields: [tenantId], references: [id], onDelete: Cascade, onUpdate: Cascade)
  titles LibraryTitle[]

  @@unique([id, tenantId], name: "library_category_tenant_identity")
  @@unique([tenantId, name], name: "uniqueLibraryCategoryPerTenant")
  @@index([tenantId])
  @@map("library_categories")
}

model LibraryTitle {
  id          String   @id @default(uuid())
  tenantId    String
  title       String
  author      String?
  publisher   String?
  year        Int?
  isbn        String?
  language    String?
  callNumber  String?
  categoryId  String?
  notes       String?

  createdById String?
  updatedById String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  tenant   Tenant           @relation(fields: [tenantId], references: [id], onDelete: Cascade, onUpdate: Cascade)
  category LibraryCategory? @relation(fields: [categoryId, tenantId], references: [id, tenantId], onDelete: SetNull, onUpdate: Cascade)
  copies   LibraryCopy[]

  @@unique([id, tenantId], name: "library_title_tenant_identity")
  @@index([tenantId, title])
  @@index([tenantId, author])
  @@index([tenantId, isbn])
  @@index([tenantId, categoryId])
  @@map("library_titles")
}

model LibraryCopy {
  id               String            @id @default(uuid())
  tenantId         String
  titleId          String
  accessionNumber  String
  status           LibraryCopyStatus @default(available)
  price            Decimal?          @db.Decimal(10, 2)
  source           String?           // purchase, gift, government, transfer
  acquiredOn       DateTime?         @db.Date
  notes            String?

  createdById String?
  updatedById String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  tenant Tenant       @relation(fields: [tenantId], references: [id], onDelete: Cascade, onUpdate: Cascade)
  title  LibraryTitle @relation(fields: [titleId, tenantId], references: [id, tenantId], onDelete: Restrict, onUpdate: Cascade)
  issues LibraryIssue[]

  @@unique([id, tenantId], name: "library_copy_tenant_identity")
  @@unique([tenantId, accessionNumber], name: "uniqueAccessionPerTenant")
  @@index([tenantId, titleId])
  @@index([tenantId, status])
  @@map("library_copies")
}

model LibraryIssue {
  id                 String             @id @default(uuid())
  tenantId           String
  copyId             String
  status             LibraryIssueStatus @default(issued)
  borrowerStudentId  String?
  enrollmentId       String?
  borrowerTeacherId  String?
  /// Snapshot at issue time — reports do not join enrollment for class/name.
  borrowerName       String
  admissionNumber    String?
  employeeCode       String?
  gradeName          String?
  sectionName        String?
  academicYearName   String?
  issuedAt           DateTime           @default(now())
  dueAt              DateTime           @db.Date
  returnedAt         DateTime?
  renewCount         Int                @default(0)
  notes              String?

  createdById String?
  updatedById String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  tenant     Tenant             @relation(fields: [tenantId], references: [id], onDelete: Cascade, onUpdate: Cascade)
  copy       LibraryCopy        @relation(fields: [copyId, tenantId], references: [id, tenantId], onDelete: Restrict, onUpdate: Cascade)
  student    Student?           @relation(fields: [borrowerStudentId, tenantId], references: [id, tenantId], onDelete: Restrict, onUpdate: Cascade)
  enrollment StudentEnrollment? @relation(fields: [enrollmentId, tenantId], references: [id, tenantId], onDelete: SetNull, onUpdate: Cascade)
  teacher    Teacher?           @relation(fields: [borrowerTeacherId, tenantId], references: [id, tenantId], onDelete: Restrict, onUpdate: Cascade)

  @@unique([id, tenantId], name: "library_issue_tenant_identity")
  @@index([tenantId, copyId])
  @@index([tenantId, status, dueAt])
  @@index([tenantId, borrowerStudentId, status])
  @@index([tenantId, borrowerTeacherId, status])
  @@index([tenantId, enrollmentId])
  @@map("library_issues")
}
```

Add the inverse relations on `Tenant`, `Student`, `StudentEnrollment`, and `Teacher` (same comment-block style as `// hostel management`).

### Invariants (enforced in service, not only DB)

- Request XOR: exactly one of `enrollmentId` / `teacherId` on `POST /issues`.
- Persisted XOR: exactly one of `borrowerStudentId` / `borrowerTeacherId`.
- Student path: load `StudentEnrollment` with `status = "active"`; set `borrowerStudentId` from it; write snapshot strings; count open issues on `borrowerStudentId` against `maxOpenIssuesPerStudent`.
- Staff path: load `Teacher` with `status = "active"`; count open issues on `borrowerTeacherId` against `maxOpenIssuesPerStaff`.
- `dueAt` is `@db.Date` compared to `libraryCalendarDate()` (`Asia/Kolkata`). See Loan policy.
- Cannot issue unless `LibraryCopy.status = available` (enforced by `updateMany` count).
- Cannot return / renew / mark-lost unless `LibraryIssue.status = issued`.
- Cannot renew if `dueAt < libraryCalendarDate()` or `renewCount >= maxRenewals`.
- Open issue for a copy is derived: `LibraryIssue` where `copyId` + `status = issued` (partial unique index). No `currentIssueId`.
- `PUT /copies/:id` obeys the transition table; it cannot write `issued`.
- Delete title only when `_count.copies = 0`. Delete copy only when `_count.issues = 0`; otherwise withdraw.
- Hard-delete of a `Student` or `Teacher` is blocked if **any** `LibraryIssue` exists (open or returned). Register integrity. Soft-delete / `status = inactive` remains the leaver path. Surface a hostel-style sentence, not a raw Prisma Restrict error.

### Migration strategy

- New Prisma migration only (`prisma/migrations/YYYYMMDDHHMMSS_library_module/migration.sql`). Extra SQL in that file: the partial unique index on open issues. This is the first partial unique index in the repo; do not describe it as “the same spirit as” `20260902140000_hostel_opt_in` (that migration is a column + data backfill).
- No backfill — greenfield.
- `npx prisma migrate deploy` in the existing Vercel/build path (`scripts/vercel-build.mjs`).
- After migrate, RBAC catch-up (`DEFAULT_ROLE_SEED_VERSION` bump) creates the Librarian role and grants Principal the new codes. Permission rows themselves come from the existing startup seed of `PERMISSIONS` in `lib/backend/rbac/permissions.js`.

### What we are not changing

- No new column on `StudentEnrollment`.
- No change to `StoreProduct`.
- `RoomType.library` stays a campus room type.
- `IdSequencePattern.entityType` stays admission/employee.

---

## Alternatives Considered

### A. Single `LibraryBook` row (no title/copy split)

Treat each accession as a standalone book with title fields denormalized.

- **Pros:** Matches the paper accession line 1:1; fewer joins; faster to ship.
- **Cons:** Search, “how many copies of X?”, and reports become `GROUP BY title, author`. Duplicate typing on import. Renew/issue UX still needs copy identity. **Rejected** — the split is ~30 lines of Prisma and saves pain the first time they accession a second copy.

### B. Reuse `StoreProduct` + a loan table

Library books as store SKUs with `stockQuantity` and a new `StoreLoan`.

- **Pros:** One catalog UI; ISBN already a product field we could add once.
- **Cons:** Store is a POS (price, kits, dues, returns, section applicability). Copy identity, accession, lost/withdrawn, and overdue are alien there. Entitlement coupling: a school with a library but no store, or the reverse. **Rejected.**

### C. Full ILS (Koha-like) in-process or as an integration

- **Pros:** Librarians who trained on Koha would recognize it.
- **Cons:** MARC, authorities, OPAC, acquisitions, serials — months of work for a 2k-book school that asked for a digital register. **Rejected** for v1 and likely forever inside this ERP.

### D. Derive availability only from open issues (hostel style)

No `LibraryCopy.status`.

- **Pros:** One less field to keep in sync.
- **Cons:** Lost and withdrawn are not “open issues.” Desk lookup would need a three-way case. The product asked for copy status. **Rejected** as the sole source; we keep both, transactionally aligned.

---

## Security & Privacy Considerations

| Threat | Severity | Mitigation |
| --- | --- | --- |
| Cross-tenant accession / issue read | High | Every query is `where: { tenantId }`. Composite FKs. `Guard.action` + `findModuleByApiPath` entitlement check. Same as hostel. |
| Company user hitting `/api/library` | High | Existing `assertCompanyNotOnTenantApi` in `guards.js` / company boundary (`docs/company-vs-tenant.md`). Do not add library to the platform allow-list. |
| Student self-issue by guessing accession | Medium | No public routes. Circulation requires `library:circulate`. No parent-portal issue API. |
| Librarian over-reach into fees / records | Low | Librarian role is a tight grant list. Frontend `Can` / `usePermission` is UX only; API enforces. |
| PII in overdue notifications | Medium | Payload is `{ bookTitle, borrowerName, dueLabel }`. Do not put admission number or phone in the template. Student issues notify parent user ids (same resolver as `fee-notifications.js`). Staff issues notify `Teacher.userId` if set, else skip — never send a staff loan to parents, never fill `{{studentName}}` with a blank. |
| Bulk import as an attack surface | Medium | `library:manage` only, tenant-scoped, preview mode, row cap, no formula execution (parse via `xlsx` like student import). |
| Double issue / lost update | High | Transaction + `updateMany` predicate + partial unique index. PUT copy cannot write `issued`. |
| Deleted student/teacher with any issue history | Medium | `onDelete: Restrict` plus an explicit pre-check: `Cannot delete {name}: N library issue(s) — mark inactive instead.` Counts **all** issues, not only open ones. Mirror `teachers.service.js#deleteTeacher` hostel/driver blockers; add the same pattern to `students.service.js#deleteStudent` (today a bare `prisma.student.delete`). |

Auth: tenant JWT as today. No new tokens. No library-specific scopes in `permission-store` (unlike `scopes.transport`).

---

## Observability

### Logging

Use existing `logger` in the controller, same strings as hostel:

- `Library title created: ${title}`
- `Library copy accessioned: ${accessionNumber}`
- `Library issue created: ${issue.id}`
- `Library copy returned: ${issue.id}`
- Failures: `Error issuing library copy: ${error.message}`

Do not log full borrower PII at info.

### Metrics (lightweight)

No new metrics backend. If we add anything, counters in the service (or log fields) for:

- `library.issue.ok` / `library.issue.conflict` (copy not available)
- `library.return.ok`
- `library.import.rows_ok` / `rows_error`
- `library.overdue.notified`

Desk volume is tens/day; this is for support, not capacity.

### Alerting

- Migration failure: existing deploy health.
- Overdue job: follow `fee_overdue` — errors are captured per-tenant in `runNotificationJobs` results (`results.library_overdue = { error }`), not a pager.
- Unique-index violations on accession during import should surface as row errors, not 500s.

---

## Rollout Plan

### Feature / entitlement

There is no env-flag. Visibility is **entitlement + RBAC**, same as hostel. Shipping code to production does not show Library until:

1. Migration applied.
2. Permission catalog + role seed catch-up (version 7).
3. Company user enables `library` on the tenant (`TenantServicesPicker`).
4. School Admin assigns the `Librarian` role to the actual librarian user.

### Staged rollout

1. **Internal / demo tenant** — enable entitlement, import a 50-row sample, run desk for a day.
2. **Visited school** — they already have the paper register. Import CSV, dual-run paper + app for one week, then stop the paper issue book. Keep the paper accession book as backup until they trust the catalog.
3. **Default off** for all other tenants.

### Rollback

- Entitlement off instantly hides nav, dashboard card, and API (`MODULE_NOT_ENTITLED`). Data remains.
- Schema rollback is a down migration only if zero production rows; otherwise leave tables.
- Role seed is additive; no need to roll back `DEFAULT_ROLE_SEED_VERSION`.

### Enablement checklist for a school

1. Company: tick Library on the tenant.
2. Assign `Librarian` to the desk user (or grant the three perms on an existing clerk role).
3. Optional: set loan days.
4. Import accession CSV (or type the first shelf).
5. Start issuing.

---

## Risks

| Risk | Severity | Mitigation |
| --- | --- | --- |
| Double-issue of one copy | **High** | Transaction + conditional update + partial unique index. PUT cannot write `issued`. Desk shows holder if lookup is not `available`. |
| 5k-row import mismatches paper (duplicates, spelling) | Medium | Preview mode, typed error codes, no auto-merge when author+isbn are blank, template-only headers. |
| Enrollment search misses admission number | Medium | Extend `enrollment.service.js` OR clause in PR 2. |
| Desk empties after promotion | **High** | Borrower panel and return-by-person query `borrowerStudentId` / `borrowerTeacherId`. Snapshot strings on the issue. |
| Overdue WhatsApp spam | Medium | Cooldown 1440 minutes. **Not** in `PARENT_CRITICAL_EVENTS`. Rule seeds `in_app` only. |
| Staff overdue notified as a blank student | Medium | Job branches: parents for students; `Teacher.userId` or skip for staff. Template uses `{{borrowerName}}`. |
| Librarian cannot find students who left / transferred | Low | Only `status = active` enrollments can **new**-borrow. History still lists them on `/library/issues`. |
| Schools confuse Store “Books” category with Library | Low | Different nav groups, different entitlement. Sales/demo script should say so. |
| Fail-closed entitlement surprises a tenant that expected Library “just on” | Low | Documented; company enables it. Do not auto-entitle existing schools. |
| IST vs UTC due dates | **High** | `dueAt @db.Date` + server `today` on `GET /settings`. Desk does not compute the calendar day. `addDays` is YYYY-MM-DD string math. |

---

## Open Questions

1. **Should Principal get `library:circulate` or only `read`?** This draft gives full operational access (same as hostel allocate). Confirm with product.
2. **Default loan days 14 vs 7?** 14 matches typical Indian school practice; settings make it cheap to change.
3. **Overdue renewals:** v1 rejects them (force return or lost). Some schools allow “renew to clear overdue.” Confirm before PR 3 ships; the service already rejects.
4. **Do we notify on issue/return, or only overdue?** Draft: overdue only. Issue slips are the screen in front of the librarian.
5. ~~CSV-only vs XLSX?~~ **Closed:** accept both; template shipped as XLSX; headers are fixed.
6. **Call number / DDC:** optional free text in v1. Do we need a structured scheme later? Not unless a CBSE librarian asks.
7. ~~Lost-book recovery?~~ **Closed:** in v1 a manager `PUT`s `lost → available` when no open issue exists (see transition table). No separate “found” workflow.

---

## PR Plan

Four PRs in this order. PR 1 is the only small one. PR 2 and PR 3 are large on purpose — do not start PR 3 until this document’s borrower identity, `dueAt`, PUT graph, and staff XOR are implemented as specified. Import may be peeled to **PR 2b** after hand-entry titles/copies work, without changing the sequence.

### PR 1 — Library foundation: schema, RBAC, entitlement

**Depends on:** nothing.

**Description:** Greenfield tables and the product-module hook. No user-facing pages. After merge, company can entitle a tenant (nav still empty until PR 2). Role seed catch-up creates `Librarian`.

**Touches:**

- `prisma/schema.prisma` — enums, models (no `currentIssueId`; `dueAt @db.Date`; snapshot strings on `LibraryIssue`), relations on `Tenant` / `Student` / `StudentEnrollment` / `Teacher`
- `prisma/migrations/<ts>_library_module/migration.sql` — including the first partial unique index
- `lib/backend/rbac/permissions.js` — `library:read`, `library:manage`, `library:circulate`
- `lib/backend/rbac/seed-roles.js` — Principal grants + new `Librarian` role in **`Support Staff`**
- `lib/backend/rbac/seed-version.js` — 6 → 7
- `lib/modules/product-modules.js` + `lib/modules/product-modules.d.ts` — `"library"` on `ProductModuleKey`
- `lib/backend/modules/entitlements/entitlements.service.js` — `getModuleUsage`
- `lib/auth/surface-mode.ts` — `"Librarian"` + `"library:read"`
- `lib/rbac/route-permissions.ts` — `/library*` map
- `docs/rbac-api-map.md` / `docs/rbac-role-test-matrix.md` if those are generated/maintained in the same change set

**Review focus:** tenant isolation; no `currentIssueId`; `dueAt @db.Date`; snapshot columns; permission codes; fail-closed entitlement; partial unique index SQL.

---

### PR 2 — Catalog: titles, copies, categories, import, nav

**Depends on:** PR 1.

**Description:** Librarian can type (and optionally import) the accession register. Search by title/author/accession/ISBN. No issuing yet. Nav and dashboard card point at **catalog**, not a 404 Desk.

**Touches:**

- `lib/backend/modules/library/library-dates.js` — `libraryCalendarDate`, `addDays`, `parseLibraryDate` (YYYY-MM-DD string arithmetic)
- `lib/backend/modules/library/library.service.js` + `library.controller.js` — titles, copies, categories, settings (include `today`); **PUT copy transition table**
- `lib/backend/modules/library/library-import.js` — optional peel to **PR 2b**
- `app/api/library/settings/route.ts`
- `app/api/library/categories/route.ts`, `app/api/library/categories/[id]/route.ts`
- `app/api/library/titles/route.ts`, `app/api/library/titles/[id]/route.ts`, `app/api/library/titles/[id]/copies/route.ts`
- `app/api/library/copies/route.ts`, `app/api/library/copies/[id]/route.ts`
- `app/api/library/import/route.ts` (or PR 2b)
- `lib/api/library.ts`, `hooks/use-library.ts`
- `app/(dashboard)/library/catalog/page.tsx`, `app/(dashboard)/library/catalog/[titleId]/page.tsx`
- `components/library/title-dialog.tsx`, `copy-dialog.tsx`, `category-dialog.tsx`, `import-dialog.tsx`
- `hooks/use-nav-groups.ts` — Library group; Desk + card `href: "/library/catalog"`
- `lib/dashboard/module-cards.ts` — card + `"library"` on `ModuleCardIconKey`
- `components/dashboard/generic-staff-dashboard.tsx` — `ICON_MAP.library`
- `lib/backend/modules/enrollments/enrollment.service.js` — add `admissionNumber` to search OR

**Review focus:** unique accession; PUT cannot write `issued` or clear an open issue; `GET /settings` returns `today`; import preview codes (if in this PR); `library:manage` vs `library:read`; no dead `/library` link.

---

### PR 3 — Circulation: issue, return, renew, desk

**Depends on:** PR 2.

**Description:** Daily path. Search student (existing enrollments API) or staff (`search` + `take: 40` only when searching), issue by accession, return by accession or from the **person’s** open list (`studentId` / `teacherId`), renew. Flip nav/card to `/library`.

**Touches:**

- `library.service.js` — `issueCopy` (XOR + both caps + snapshots + server default `dueAt`), `returnCopy`, `renewCopy`, `markLost`, borrower panels
- `library.controller.js` — matching methods
- `app/api/library/issues/route.ts`, `app/api/library/issues/[id]/route.ts`
- `app/api/library/issues/[id]/return/route.ts`, `.../renew/route.ts`, `.../lost/route.ts`
- `app/api/library/borrowers/students/[studentId]/route.ts`
- `app/api/library/borrowers/staff/[teacherId]/route.ts`
- `app/(dashboard)/library/page.tsx` — desk (visitors-like tabs: Today / Overdue)
- `app/(dashboard)/library/issues/page.tsx`
- `components/library/issue-dialog.tsx`, `return-panel.tsx`, `borrower-search.tsx`
- `hooks/use-library.ts` — issue mutations + query invalidation of copies + issues
- `lib/backend/modules/teachers/teachers.service.js` — `search` on `fullName`/`employeeCode`; `take: filters.search ? 40 : undefined` (do not cap the staff directory)
- `lib/backend/modules/students/students.service.js` — delete blocker if any `LibraryIssue`
- `lib/backend/modules/teachers/teachers.service.js` — extend `deleteTeacher` blockers with library issue count
- Flip dashboard card and nav Desk `href` to `/library`

**Review focus:** transaction + `updateMany` count; enrollment XOR teacher; both loan caps; borrower panel after promotion; desk uses `settings.today` / omits `dueAt` (no browser TZ); Today tab `issuedOn=`; teacher `take` only when searching; overdue renew rejected; delete sentences; no issue when not entitled / wrong perm.

---

### PR 4 — Reports, overdue job, notification, polish

**Depends on:** PR 3.

**Description:** Replace the paper reports. Turn on the already-authored `book_overdue` automation. Settings dialog. Empty states and print/CSV.

**Touches:**

- `app/api/library/reports/accession/route.ts`, `issued/route.ts`, `overdue/route.ts`
- `app/(dashboard)/library/reports/page.tsx`
- `lib/backend/modules/library/library-notifications.js` — open issues with `dueAt < libraryCalendarDate()`; students → parent user ids (fee-overdue pattern); staff → `Teacher.userId` or skip
- `lib/backend/modules/communication/event-catalog.js` — stop filtering library out of `DEFAULT_AUTOMATION_EVENTS`; change template body to `{{borrowerName}}`; **do not** add to `PARENT_CRITICAL_EVENTS`
- `lib/backend/modules/communication/notification-defaults.seed.js` — bump `SEED_VERSION` 8 → 9
- `lib/backend/modules/communication/notification-jobs.service.js` — add `library_overdue` to the default job set (`leave_pending`, `fee_overdue`, `exam_reminder`, `library_overdue`)
- `app/api/communications/jobs/run/route.ts` comment / `docs/notifications/event-catalog.md` — default-jobs list and `book_overdue` When/Audience (students → parents; staff → staff user)
- Settings dialog on `/library`
- Print styles consistent with `lib/print/` if a simple letterhead dump is easy; otherwise browser print of the table is enough
- Optional: `scripts/rbac-smoke-test.mjs` cases for the three library codes

**Review focus:** job tenant-scoped and entitlement-gated; cooldown; not parent-critical; staff branch; no parent-portal page; reports use snapshot columns.

---

## References

- Hostel allocations (catalog + assign enrollment): `prisma/schema.prisma` `StudentHostelAllocation`; `lib/backend/modules/hostel/hostel.service.js` `allocateStudent`; `app/(dashboard)/hostel/allocations/page.tsx`
- Transport assignments: `StudentTransportAssignment`; `schoolTransportOptedIn` (contrast: library has no opt-in)
- Store desk student search (reuse): `components/store/distribute-page.tsx` + `lib/backend/modules/enrollments/enrollment.service.js`
- Entitlements: `lib/modules/product-modules.js`, `lib/backend/modules/entitlements/entitlements.service.js`, `lib/backend/rbac/guards.js`
- Permissions catalog: `lib/backend/rbac/permissions.js`
- Default roles: `lib/backend/rbac/seed-roles.js`, `lib/backend/rbac/seed-version.js`
- Nav + cards: `hooks/use-nav-groups.ts`, `lib/dashboard/module-cards.ts`, `components/layout/sidebar-nav.tsx`
- Notification stub to activate: `lib/backend/modules/communication/event-catalog.js` (`LIBRARY_BOOK_OVERDUE`), `docs/notifications/event-catalog.md`
- Company vs tenant: `docs/company-vs-tenant.md`
- Prior module design tone: `docs/store-module-design.md` (do not copy store’s commerce model)
- Tenant 1:1 settings analog: `TenantLeaveConfiguration`
- Date-only columns: `LeaveRequest.startDate` / `endDate` `DateTime @db.Date` (not `Holiday`, not hostel `fromDate`)
- Teacher delete blockers: `lib/backend/modules/teachers/teachers.service.js` `deleteTeacher`
- Promotion leaves old enrollment: `lib/backend/modules/promotion/promotion.service.js`
- API adapter: `app/api/hostel/allocations/route.ts`, `lib/api/server-adapter`
