# Notification event catalog & domain model

This document is the **product + engineering source of truth** for automated notifications in the school management app (epic #27).

## Domain model (thin)

We intentionally **did not** invent a second notification system. Delivery uses the existing Communications stack:

| Layer | Responsibility | Code / tables |
|-------|----------------|---------------|
| **Event** | Domain fires `module` + `event` + payload | `notificationDispatch.notify()` |
| **Template** | Message type + subject/body + placeholders | `NotificationTemplate` |
| **Rule** | Event → template + **channels[]** + cooldown | `AutomationRule` (unique per tenant/module/event) |
| **Channel config** | Provider keys, enable/disable per tenant | `ChannelConfiguration` |
| **Send pipeline** | Audience resolve → recipient rows → providers | `Communication` + `CommunicationRecipient` |
| **Inbox** | In-app read state for a user | `GET /api/communications/inbox` |

```text
Domain service
  → notificationDispatch.notify({ module, event, tenantId, userIds, payload })
  → ensureNotificationDefaults(tenantId)
  → automationEngine.handleEvent (load rule + template)
  → communicationService.send (channels filtered by tenant/env enablement)
  → in_app | whatsapp | sms | email | push
```

**Configure “type”** on the **template** (`notification` | `alert` | `reminder` | `action_required` | `emergency`).  
**Configure “channels”** on the **automation rule** (and enable providers under Communications → Channels).

## Event catalog (seeded defaults)

Keys are `sourceModule` + `event` as stored on `AutomationRule`.

Defaults are created on tenant create, on first Templates/Rules page load, and before any notify. Tenants can edit subject/body. Seed never overwrites customized copy. System defaults cannot be deleted (turn the rule off to stop sending). Library `book_overdue` is live for entitled tenants (in_app only unless a school turns on other channels).

### Leave (`leave`)

| Event | When | Default audience |
|-------|------|------------------|
| `approval_required` | Leave submitted needing approval / next level | Current approver role |
| `approved` | Fully approved / auto-approved | Parent or staff applicant |
| `rejected` | Rejected | Parent or staff applicant |
| `cancelled` | Approved leave cancelled | Parent or staff applicant |
| `withdrawn` | Applicant withdraws | Pending approvers |
| `pending_reminder` | Job: still pending after 24h | Current approver role |

### Attendance (`attendance`)

| Event | When | Default audience |
|-------|------|------------------|
| `student_absent` | Marked absent (suppressed if approved leave covers session) | Parents |

### Fees (`fee`)

| Event | When | Default audience |
|-------|------|------------------|
| `payment_received` | Fee payment recorded | Parents |
| `payment_overdue` | Job / fee summary scan: balance > 0 & term past due | Parents |
| `due_reminder` | Job / fee summary scan: balance > 0 & term not yet overdue | Parents |

### Exams / results (`exam`, `result`)

| Event | When | Default audience |
|-------|------|------------------|
| `exam_scheduled` | Schedule status → `scheduled` | Parents of section |
| `exam_reminder` | Job: exam starts within 3 days | Parents of target sections |
| `results_published` | Exam status → published / in_progress / completed / locked | Parents of target sections |

### Holidays & communications

| Event | Module | When | Audience |
|-------|--------|------|----------|
| `announced` | `holiday` | Holiday created | Parent users |
| `publication_published` | `communication` | Publication published with `sendNotification` | Publication audience |

### Store / transport / library

| Event | Module | When | Audience |
|-------|--------|------|----------|
| `order_confirmed` | `store` | Store order created | Parents of student |
| `ready_for_collect` | `store` | Pending item fulfilled / marked collected for pickup | Parents |
| `bus_delayed` | `transport` | Vehicle update with `isDelayed` / `notifyDelay` / `delayMinutes` (or status containing "delay") | Parents of students on vehicle |
| `bus_started` | `transport` | Catalog-only in v1. Reserved for driver trip start. Do not fire. | Parents of students on vehicle |
| `book_overdue` | `library` | Daily `library_overdue` job when a copy is past `dueAt` | Students → parents; staff → `Teacher.userId` or skip |
| `visitor_arrived` | `visitor` | Visitor check-in | Point of contact user |

## Parent-critical multi-channel

On seed (`ensureNotificationDefaults`), events listed in `PARENT_CRITICAL_EVENTS` automatically pick up **enabled** tenant/env channels (`whatsapp`, `sms`, `email`) in addition to `in_app`.

Enable channels under **Communications → Automation → Channels** (or env vars such as `COMM_WHATSAPP_ENABLED`, `COMM_SMS_ENABLED`, `COMM_EMAIL_ENABLED`, plus dry-run flags).

## Scheduled jobs

`POST /api/communications/jobs/run`

- Header `x-jobs-secret: $NOTIFICATION_JOBS_SECRET` for cron (supports `{ "allTenants": true }`)
- Or login with `communication-automation:manage` / `admin:super`

Default jobs: `leave_pending`, `fee_overdue`, `exam_reminder`, `library_overdue`.

```bash
curl -X POST "$BASE/api/communications/jobs/run" \
  -H "x-jobs-secret: $NOTIFICATION_JOBS_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"allTenants":true}'
```

Recommended cron: every 6–12 hours.

## Suppress / cooldown policy

- **Absent**: skip if approved leave covers the session (`leave-attendance.sync`)
- **Cooldown**: `AutomationRule.cooldownMinutes` per recipient (e.g. absent 360, overdue 1440)
- **Never fail the domain transaction** on notify errors

## Code map

| Concern | Path |
|---------|------|
| Event keys + seed defs | `lib/backend/modules/communication/event-catalog.js` |
| Template/rule seed | `notification-defaults.seed.js` |
| Dispatch | `notification-dispatch.service.js` |
| Recipients | `notification-recipients.service.js` |
| Jobs | `notification-jobs.service.js` + `POST .../jobs/run` |
| Leave hooks | `leave/leave-notifications.js` |
| Attendance hooks | `attendance/attendance-notifications.js` |
| Fee hooks | `fees/fee-notifications.js` |
| Exam hooks | `exams/exam-notifications.js` |
| Holiday / store / transport | respective `*-notifications.js` |
