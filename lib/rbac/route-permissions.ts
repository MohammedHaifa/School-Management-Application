/**
 * Shared route → permission map for frontend authorization (P2).
 *
 * - `view`  — page entry / nav visibility
 * - `create` / `edit` / `delete` — primary list actions
 * - `extra` — domain-specific actions (optional)
 *
 * Backend remains the authority; these codes must match
 * `lib/backend/rbac/permissions.js` and API Guard usage.
 */

export type RoutePermissionActions = {
  view: string
  create?: string
  edit?: string
  delete?: string
  /** Named extra actions for domain UIs */
  extra?: Record<string, string>
}

/**
 * Longest-prefix match wins. Paths without a trailing segment match exactly
 * or as a prefix of the current pathname.
 */
export const ROUTE_PERMISSIONS: Record<string, RoutePermissionActions> = {
  // Overview
  '/dashboard': { view: 'dashboard:view' },
  '/master': { view: 'dashboard:view' },
  '/zai': { view: 'query-bot:ask' },

  // Company
  '/tenants': {
    view: 'tenants:read',
    create: 'tenants:write',
    edit: 'tenants:write',
    delete: 'tenants:write',
  },
  '/corporates': {
    view: 'tenants:read',
    create: 'tenants:write',
    edit: 'tenants:write',
    delete: 'tenants:write',
  },
  '/billing': {
    view: 'tenants:read',
    create: 'tenants:write',
    edit: 'tenants:write',
  },
  '/referrals': {
    view: 'tenants:read',
    create: 'tenants:write',
    edit: 'tenants:write',
  },
  '/company-users': {
    view: 'users:read',
    create: 'users:write',
    edit: 'users:edit',
    delete: 'users:delete',
  },
  '/curriculum': {
    view: 'tenants:read',
    create: 'tenants:write',
    edit: 'tenants:write',
    delete: 'tenants:write',
  },
  '/textbooks': {
    view: 'tenants:read',
    create: 'tenants:write',
    edit: 'tenants:write',
    delete: 'tenants:write',
  },
  '/walkthroughs': { view: 'tenants:read' },

  // Academic setup
  '/academic-years': {
    view: 'academic-years:read',
    create: 'academic-years:write',
    edit: 'academic-years:edit',
  },
  '/courses': {
    view: 'courses:read',
    create: 'courses:write',
    edit: 'courses:edit',
    delete: 'courses:delete',
  },
  '/grades': {
    view: 'grades:read',
    create: 'grades:write',
    edit: 'grades:edit',
    delete: 'grades:delete',
  },
  '/sections': {
    view: 'sections:read',
    create: 'sections:write',
    edit: 'sections:edit',
    delete: 'sections:delete',
  },
  '/subjects': {
    view: 'subjects:read',
    create: 'subjects:write',
    edit: 'subjects:edit',
    delete: 'subjects:delete',
  },
  '/section-subjects': {
    view: 'section-subjects:read',
    create: 'section-subjects:write',
    delete: 'section-subjects:delete',
  },
  '/syllabus': {
    view: 'syllabus:read',
    create: 'syllabus:write',
    edit: 'syllabus:write',
    delete: 'syllabus:write',
    extra: { progress: 'syllabus:progress' },
  },
  '/diary': {
    view: 'diary:read',
    create: 'diary:write',
    edit: 'diary:write',
    delete: 'diary:write',
  },
  '/milestones': {
    view: 'milestones:read',
    create: 'milestones:write',
    edit: 'milestones:write',
    delete: 'milestones:write',
  },
  '/staff-curriculum': { view: 'teachers:read' },

  // People
  '/students': {
    view: 'students:read',
    create: 'students:write',
    edit: 'students:edit',
    delete: 'students:delete',
  },
  '/parents': {
    view: 'parents:read',
    create: 'parents:write',
    edit: 'parents:edit',
  },
  '/teachers': {
    view: 'teachers:read',
    create: 'teachers:write',
    edit: 'teachers:edit',
    delete: 'teachers:delete',
  },
  '/staff-attendance/me': {
    view: 'staff-attendance:read:own',
    create: 'staff-attendance:mark:own',
    edit: 'staff-attendance:mark:own',
  },
  '/staff-attendance': {
    view: 'staff-attendance:read',
    create: 'staff-attendance:mark',
    edit: 'staff-attendance:mark',
  },
  '/leave': {
    view: 'leave:read',
    create: 'leave:apply',
    edit: 'leave:apply',
    extra: { approve: 'leave:approve', manage: 'leave:manage' },
  },
  '/payroll': {
    view: 'payroll:read',
    create: 'payroll:process',
    edit: 'payroll:process',
  },
  '/payroll/salary-components': {
    view: 'salary-components:read',
    create: 'salary-components:write',
    edit: 'salary-components:write',
    delete: 'salary-components:write',
  },
  '/payroll/compensation': {
    view: 'compensation:read',
    create: 'compensation:write',
    edit: 'compensation:write',
  },
  '/payroll/processing': {
    view: 'payroll:read',
    create: 'payroll:process',
    edit: 'payroll:process',
  },
  '/payroll/insights': {
    view: 'payroll:read',
  },

  // Attendance
  '/attendance': {
    view: 'attendance:read',
    create: 'attendance:mark',
    edit: 'attendance:mark',
  },

  // Timetable
  '/timetable/import': {
    view: 'timetable:write',
    create: 'timetable:write',
  },
  '/timetable': {
    view: 'timetable:read',
    create: 'timetable:write',
    edit: 'timetable:edit',
    delete: 'timetable:edit',
  },
  '/timetable-structures': {
    view: 'timetable-structures:read',
    create: 'timetable-structures:write',
    edit: 'timetable-structures:write',
  },
  '/timetable-periods': {
    view: 'timetable-periods:read',
    create: 'timetable-periods:write',
    edit: 'timetable-periods:write',
  },

  // Exams
  '/exams/import': {
    view: 'exams:write',
    create: 'exams:write',
  },
  '/exams': {
    view: 'exams:read',
    create: 'exams:write',
    edit: 'exams:edit',
    delete: 'exams:delete',
  },
  // Full schedule form lives under /exams/schedules/* (create/edit/papers)
  '/exams/schedules': {
    view: 'exam-schedules:read',
    create: 'exam-schedules:write',
    edit: 'exam-schedules:edit',
    delete: 'exam-schedules:delete',
  },
  '/exam-schedules': {
    view: 'exam-schedules:read',
    create: 'exam-schedules:write',
    edit: 'exam-schedules:edit',
    delete: 'exam-schedules:delete',
  },
  '/marks-entry': {
    view: 'marks:entry',
    create: 'marks:entry',
    edit: 'marks:entry',
  },
  '/results': {
    view: 'results:read',
    extra: { publish: 'results:publish', export: 'results:export' },
  },

  // Finance
  '/finance': { view: 'student-fees:read' },
  '/fee-insights': {
    view: 'student-fees:read',
  },
  '/fee-heads': {
    view: 'fee-heads:read',
    create: 'fee-heads:write',
    edit: 'fee-heads:edit',
    delete: 'fee-heads:delete',
  },
  '/section-fees': {
    view: 'section-fees:read',
    create: 'section-fees:write',
    delete: 'section-fees:delete',
  },
  '/student-fees': {
    view: 'student-fees:read',
    create: 'student-fees:write',
    edit: 'student-fees:write',
  },
  '/student-fees/create': {
    view: 'student-fees:write',
    create: 'student-fees:write',
  },
  '/fee-dues': {
    view: 'student-fees:read',
    extra: { notify: 'student-fees:write' },
  },
  '/fee-payments/import': {
    view: 'fee-payments:collect',
    create: 'fee-payments:collect',
  },
  '/fee-payments': {
    view: 'fee-payments:read',
    create: 'fee-payments:collect',
  },
  '/fee-payments/new': {
    view: 'fee-payments:collect',
    create: 'fee-payments:collect',
  },
  '/fee-refunds': {
    view: 'fee-refunds:read',
    create: 'fee-refunds:process',
  },
  '/pocket-money': {
    view: 'pocket-money:read',
    create: 'pocket-money:deposit',
    extra: { disburse: 'pocket-money:disburse' },
  },
  '/pocket-money/deposit': {
    view: 'pocket-money:deposit',
    create: 'pocket-money:deposit',
  },
  '/accounts': {
    view: 'accounts:read',
    create: 'accounts:write',
    edit: 'accounts:edit',
  },

  // Store
  '/store': {
    view: 'store:read',
    create: 'store:write',
    edit: 'store:write',
    delete: 'store:write',
    extra: { order: 'store:order', process: 'store:process' },
  },
  '/store/insights': {
    view: 'store:read',
  },
  '/store/new-sale': {
    view: 'store:order',
    create: 'store:order',
  },
  '/store/distribute': {
    view: 'store:order',
    create: 'store:order',
  },

  // Transport
  '/transportation': {
    view: 'transport:read',
    create: 'transport:write',
    edit: 'transport:write',
    delete: 'transport:write',
    extra: { assign: 'transport:assign' },
  },
  '/transportation/fees': {
    view: 'transport:read',
    edit: 'transport:write',
  },
  '/transportation/assignments': {
    view: 'transport:assign',
    create: 'transport:assign',
    edit: 'transport:assign',
    delete: 'transport:assign',
  },
  '/transportation/routes': {
    view: 'transport:read',
    create: 'transport:write',
    edit: 'transport:write',
    delete: 'transport:write',
  },

  // Hostel
  '/hostel': {
    view: 'hostel:read',
    create: 'hostel:manage',
    edit: 'hostel:manage',
    delete: 'hostel:manage',
  },
  '/hostel/allocations': {
    view: 'hostel:allocate',
    create: 'hostel:allocate',
    edit: 'hostel:allocate',
    delete: 'hostel:allocate',
  },
  '/hostel/allocations/create': {
    view: 'hostel:allocate',
    create: 'hostel:allocate',
  },
  '/hostel/staff': {
    view: 'hostel:read',
    create: 'hostel:assign-staff',
    edit: 'hostel:assign-staff',
    delete: 'hostel:assign-staff',
  },

  // Library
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

  // Campus
  '/infrastructure': {
    view: 'infrastructure:read',
    create: 'infrastructure:write',
    edit: 'infrastructure:edit',
    delete: 'infrastructure:delete',
  },
  '/visitors': {
    view: 'visitors:read',
    create: 'visitors:write',
    edit: 'visitors:write',
    extra: { approve: 'visitors:approve', checkIn: 'visitors:check-in' },
  },
  '/holidays': {
    view: 'holidays:read',
    create: 'holidays:write',
    edit: 'holidays:edit',
    delete: 'holidays:delete',
  },
  '/holiday-categories': {
    view: 'holidays:read',
    create: 'holidays:write',
    edit: 'holidays:edit',
    delete: 'holidays:delete',
  },

  // Communication
  '/communications/notifications': {
    view: 'communication-notifications:read',
    create: 'communication-notifications:write',
  },
  '/communications/publications': {
    view: 'communication-publications:read',
    create: 'communication-publications:write',
    edit: 'communication-publications:write',
    delete: 'communication-publications:write',
    extra: { approve: 'communication-publications:approve' },
  },
  '/communications/automation': {
    view: 'communication-automation:manage',
    create: 'communication-automation:manage',
    edit: 'communication-automation:manage',
    delete: 'communication-automation:manage',
  },
  '/communications/automation/templates': {
    view: 'communication-templates:manage',
    create: 'communication-templates:manage',
    edit: 'communication-templates:manage',
    delete: 'communication-templates:manage',
  },
  '/communications/automation/channels': {
    view: 'communication-channels:manage',
    edit: 'communication-channels:manage',
  },

  // Identity
  '/users': {
    view: 'users:read',
    create: 'users:write',
    edit: 'users:edit',
    delete: 'users:delete',
  },
  '/roles': {
    view: 'roles:read',
    create: 'roles:write',
    edit: 'roles:edit',
    delete: 'roles:delete',
  },

  // System
  '/settings': {
    view: 'settings:read',
    edit: 'settings:write',
  },
  '/settings/plan-usage': {
    view: 'settings:read',
  },
  '/settings/id-cards/print': {
    view: 'students:read',
  },
  '/settings/id-cards': {
    view: 'settings:read',
    edit: 'settings:write',
  },
  '/settings/certificates': {
    view: 'settings:read',
    edit: 'settings:write',
  },
  '/imports': {
    view: 'imports:execute',
    create: 'imports:execute',
  },

  // Parent portal (entire tree)
  '/parent-portal': {
    view: 'parent-portal:access',
  },

  // Student Dashboard USP (parent or staff with students:read — PagePermissionGate
  // uses view action; service enforces parent link OR students:read)
  '/student-dashboard': {
    view: 'students:read',
  },
}

/**
 * Resolve permission actions for a pathname (longest matching prefix).
 */
export function getRoutePermissions(pathname: string | null | undefined): RoutePermissionActions | null {
  if (!pathname) return null
  // strip query/hash
  const path = pathname.split('?')[0].split('#')[0]
  if (!path || path === '/') return null

  // Exact match first
  if (ROUTE_PERMISSIONS[path]) return ROUTE_PERMISSIONS[path]

  // Longest prefix match
  let best: RoutePermissionActions | null = null
  let bestLen = -1
  for (const [prefix, actions] of Object.entries(ROUTE_PERMISSIONS)) {
    if (path === prefix || path.startsWith(prefix + '/')) {
      if (prefix.length > bestLen) {
        best = actions
        bestLen = prefix.length
      }
    }
  }
  return best
}

export function getViewPermission(pathname: string | null | undefined): string | null {
  return getRoutePermissions(pathname)?.view ?? null
}
