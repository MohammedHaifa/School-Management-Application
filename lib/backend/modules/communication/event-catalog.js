/**
 * Canonical automation event keys for school notifications.
 * Domain modules fire these; AutomationRules map them to templates + channels.
 */

export const NOTIFICATION_MODULES = {
  ATTENDANCE: "attendance",
  LEAVE: "leave",
  FEE: "fee",
  EXAM: "exam",
  RESULT: "result",
  HOLIDAY: "holiday",
  COMMUNICATION: "communication",
};

export const NOTIFICATION_EVENTS = {
  // Leave (Phase 1)
  LEAVE_APPROVAL_REQUIRED: "approval_required",
  LEAVE_APPROVED: "approved",
  LEAVE_REJECTED: "rejected",
  LEAVE_CANCELLED: "cancelled",
  LEAVE_WITHDRAWN: "withdrawn",
  LEAVE_SUBMITTED: "submitted", // informational; often same as approval_required
  LEAVE_PENDING_REMINDER: "pending_reminder",
  LEAVE_LOW_BALANCE: "low_balance",

  // Attendance (Phase 1)
  STUDENT_ABSENT: "student_absent",
  STUDENT_LATE: "student_late",

  // Phase 2 — Fees + Academics
  FEE_PAYMENT_RECEIVED: "payment_received",
  FEE_PAYMENT_OVERDUE: "payment_overdue",
  FEE_DUE_REMINDER: "due_reminder",
  RESULTS_PUBLISHED: "results_published",
  EXAM_SCHEDULED: "exam_scheduled",
  EXAM_REMINDER: "exam_reminder",

  // Phase 3
  HOLIDAY_ANNOUNCED: "announced",
  PUBLICATION_PUBLISHED: "publication_published",
  VISITOR_ARRIVED: "visitor_arrived",
  VISITOR_APPROVAL_REQUIRED: "approval_required",
  VISITOR_APPROVED: "visitor_approved",
  VISITOR_REJECTED: "visitor_rejected",

  // Phase 4 / remaining backlog modules
  STORE_ORDER_CONFIRMED: "order_confirmed",
  STORE_READY_FOR_COLLECT: "ready_for_collect",
  TRANSPORT_BUS_DELAYED: "bus_delayed",
  // Catalog-only in v1 — do not fire from trip start.
  TRANSPORT_BUS_STARTED: "bus_started",
  LIBRARY_BOOK_OVERDUE: "book_overdue",
};

/** Events we seed by default for Phase 1 tenants */
export const PHASE1_DEFAULT_EVENTS = [
  {
    module: NOTIFICATION_MODULES.LEAVE,
    event: NOTIFICATION_EVENTS.LEAVE_APPROVAL_REQUIRED,
    templateName: "Leave Approval Required",
    type: "action_required",
    subject: "Leave approval needed: {{applicantName}}",
    body: "{{applicantName}} applied for {{leaveCategory}} from {{startDate}} to {{endDate}}. Reason: {{reason}}. Please review and approve or reject.",
    channels: ["in_app"],
    defaultPriority: 2,
    cooldownMinutes: 30,
  },
  {
    module: NOTIFICATION_MODULES.LEAVE,
    event: NOTIFICATION_EVENTS.LEAVE_APPROVED,
    templateName: "Leave Approved",
    type: "notification",
    subject: "Leave approved: {{leaveCategory}}",
    body: "Your leave request ({{leaveCategory}}) from {{startDate}} to {{endDate}} has been approved.",
    channels: ["in_app"],
    defaultPriority: 1,
    cooldownMinutes: null,
  },
  {
    module: NOTIFICATION_MODULES.LEAVE,
    event: NOTIFICATION_EVENTS.LEAVE_REJECTED,
    templateName: "Leave Rejected",
    type: "notification",
    subject: "Leave rejected: {{leaveCategory}}",
    body: "Your leave request ({{leaveCategory}}) from {{startDate}} to {{endDate}} was rejected.{{remarksSuffix}}",
    channels: ["in_app"],
    defaultPriority: 1,
    cooldownMinutes: null,
  },
  {
    module: NOTIFICATION_MODULES.LEAVE,
    event: NOTIFICATION_EVENTS.LEAVE_CANCELLED,
    templateName: "Leave Cancelled",
    type: "notification",
    subject: "Leave cancelled: {{leaveCategory}}",
    body: "An approved leave ({{leaveCategory}}) from {{startDate}} to {{endDate}} has been cancelled.{{remarksSuffix}}",
    channels: ["in_app"],
    defaultPriority: 1,
    cooldownMinutes: null,
  },
  {
    module: NOTIFICATION_MODULES.ATTENDANCE,
    event: NOTIFICATION_EVENTS.STUDENT_ABSENT,
    templateName: "Student Absent Alert",
    type: "alert",
    subject: "Absent: {{studentName}}",
    body: "{{studentName}} was marked absent on {{date}}{{sessionLabel}}.",
    channels: ["in_app"],
    defaultPriority: 2,
    cooldownMinutes: 360, // avoid multi-session spam same day
  },
  {
    module: NOTIFICATION_MODULES.LEAVE,
    event: NOTIFICATION_EVENTS.LEAVE_WITHDRAWN,
    templateName: "Leave Withdrawn",
    type: "notification",
    subject: "Leave withdrawn: {{applicantName}}",
    body: "{{applicantName}} withdrew their leave request ({{leaveCategory}}) for {{startDate}} to {{endDate}}.{{remarksSuffix}}",
    channels: ["in_app"],
    defaultPriority: 0,
    cooldownMinutes: null,
  },
];

/** Phase 2 default templates/rules */
export const PHASE2_DEFAULT_EVENTS = [
  {
    module: NOTIFICATION_MODULES.FEE,
    event: NOTIFICATION_EVENTS.FEE_PAYMENT_RECEIVED,
    templateName: "Fee Payment Received",
    type: "notification",
    subject: "Fee payment received — {{studentName}}",
    body: "We received a fee payment of ₹{{amount}} for {{studentName}}{{termLabel}} on {{paymentDate}}.{{methodLabel}}",
    channels: ["in_app"],
    defaultPriority: 1,
    cooldownMinutes: null,
  },
  {
    module: NOTIFICATION_MODULES.FEE,
    event: NOTIFICATION_EVENTS.FEE_PAYMENT_OVERDUE,
    templateName: "Fee Payment Overdue",
    type: "reminder",
    subject: "Fee overdue — {{studentName}}",
    body: "Fee payment for {{studentName}} is overdue{{termLabel}}. Outstanding balance: ₹{{balance}}. Please pay at the earliest.",
    channels: ["in_app"],
    defaultPriority: 2,
    cooldownMinutes: 1440, // once per day per parent
  },
  {
    module: NOTIFICATION_MODULES.FEE,
    event: NOTIFICATION_EVENTS.FEE_DUE_REMINDER,
    templateName: "Fee Due Reminder",
    type: "reminder",
    subject: "Fee due — {{studentName}}",
    body: "Fee payment for {{studentName}} is due{{termLabel}}. Outstanding balance: ₹{{balance}}. Please pay at the school office{{dueDateLabel}}.",
    channels: ["in_app"],
    defaultPriority: 2,
    cooldownMinutes: 1440,
  },
  {
    module: NOTIFICATION_MODULES.RESULT,
    event: NOTIFICATION_EVENTS.RESULTS_PUBLISHED,
    templateName: "Results Published",
    type: "notification",
    subject: "Results published — {{examName}}",
    body: "Results for {{examName}} are now available for {{studentName}}. Open the parent portal to view details.",
    channels: ["in_app"],
    defaultPriority: 1,
    cooldownMinutes: 60,
  },
  {
    module: NOTIFICATION_MODULES.EXAM,
    event: NOTIFICATION_EVENTS.EXAM_SCHEDULED,
    templateName: "Exam Scheduled",
    type: "notification",
    subject: "Exam scheduled — {{examName}}",
    body: "{{examName}} has been scheduled{{dateRange}}. Please check the exam timetable for {{studentName}}.",
    channels: ["in_app"],
    defaultPriority: 1,
    cooldownMinutes: 60,
  },
  {
    module: NOTIFICATION_MODULES.EXAM,
    event: NOTIFICATION_EVENTS.EXAM_REMINDER,
    templateName: "Exam Reminder",
    type: "reminder",
    subject: "Upcoming exam — {{examName}}",
    body: "Reminder: {{examName}} starts on {{startDate}} for {{studentName}}. Please ensure your child is prepared.",
    channels: ["in_app"],
    defaultPriority: 1,
    cooldownMinutes: 1440,
  },
];

/** Phase 3 default templates/rules */
export const PHASE3_DEFAULT_EVENTS = [
  {
    module: NOTIFICATION_MODULES.HOLIDAY,
    event: NOTIFICATION_EVENTS.HOLIDAY_ANNOUNCED,
    templateName: "Holiday Announced",
    type: "notification",
    subject: "Holiday: {{holidayName}}",
    body: "School holiday on {{date}}: {{holidayName}}.{{remarksSuffix}}",
    channels: ["in_app"],
    defaultPriority: 1,
    cooldownMinutes: 60,
  },
  {
    module: NOTIFICATION_MODULES.COMMUNICATION,
    event: NOTIFICATION_EVENTS.PUBLICATION_PUBLISHED,
    templateName: "Circular / Publication",
    type: "notification",
    subject: "{{title}}",
    body: "{{summary}}",
    channels: ["in_app"],
    defaultPriority: 1,
    cooldownMinutes: null,
  },
  {
    module: "visitor",
    event: NOTIFICATION_EVENTS.VISITOR_ARRIVED,
    templateName: "Visitor Arrived",
    type: "alert",
    subject: "Visitor checked in: {{visitorName}}",
    body: "{{visitorName}} has checked in{{purposeLabel}}. Host: {{hostName}}.",
    channels: ["in_app"],
    defaultPriority: 1,
    cooldownMinutes: 5,
  },
  {
    module: "visitor",
    event: NOTIFICATION_EVENTS.VISITOR_APPROVAL_REQUIRED,
    templateName: "Visitor Approval Required",
    type: "action_required",
    subject: "Visitor approval needed: {{visitorName}}",
    body: "{{visitorName}} is waiting for approval{{purposeLabel}}. Host: {{hostName}}.",
    channels: ["in_app"],
    defaultPriority: 2,
    cooldownMinutes: 15,
  },
  {
    module: "visitor",
    event: NOTIFICATION_EVENTS.VISITOR_APPROVED,
    templateName: "Visitor Approved",
    type: "notification",
    subject: "Visitor approved: {{visitorName}}",
    body: "{{visitorName}} has been approved{{purposeLabel}}. Please allow entry.",
    channels: ["in_app"],
    defaultPriority: 1,
    cooldownMinutes: 5,
  },
  {
    module: "visitor",
    event: NOTIFICATION_EVENTS.VISITOR_REJECTED,
    templateName: "Visitor Rejected",
    type: "notification",
    subject: "Visitor rejected: {{visitorName}}",
    body: "{{visitorName}} was rejected{{purposeLabel}}.{{remarksSuffix}}",
    channels: ["in_app"],
    defaultPriority: 1,
    cooldownMinutes: 5,
  },
];

/**
 * Parent-critical events: seed with in_app + optional whatsapp/sms when school enables those channels.
 * Staff-only events stay in_app by default.
 */
export const PARENT_CRITICAL_EVENTS = new Set([
  `${NOTIFICATION_MODULES.ATTENDANCE}.${NOTIFICATION_EVENTS.STUDENT_ABSENT}`,
  `${NOTIFICATION_MODULES.LEAVE}.${NOTIFICATION_EVENTS.LEAVE_APPROVED}`,
  `${NOTIFICATION_MODULES.LEAVE}.${NOTIFICATION_EVENTS.LEAVE_REJECTED}`,
  `${NOTIFICATION_MODULES.LEAVE}.${NOTIFICATION_EVENTS.LEAVE_CANCELLED}`,
  `${NOTIFICATION_MODULES.FEE}.${NOTIFICATION_EVENTS.FEE_PAYMENT_RECEIVED}`,
  `${NOTIFICATION_MODULES.FEE}.${NOTIFICATION_EVENTS.FEE_PAYMENT_OVERDUE}`,
  `${NOTIFICATION_MODULES.FEE}.${NOTIFICATION_EVENTS.FEE_DUE_REMINDER}`,
  `${NOTIFICATION_MODULES.RESULT}.${NOTIFICATION_EVENTS.RESULTS_PUBLISHED}`,
  `${NOTIFICATION_MODULES.EXAM}.${NOTIFICATION_EVENTS.EXAM_SCHEDULED}`,
  `${NOTIFICATION_MODULES.EXAM}.${NOTIFICATION_EVENTS.EXAM_REMINDER}`,
  `${NOTIFICATION_MODULES.HOLIDAY}.${NOTIFICATION_EVENTS.HOLIDAY_ANNOUNCED}`,
  `store.${NOTIFICATION_EVENTS.STORE_ORDER_CONFIRMED}`,
  `store.${NOTIFICATION_EVENTS.STORE_READY_FOR_COLLECT}`,
]);

/** Remaining epic + ops events */
export const PHASE4_DEFAULT_EVENTS = [
  {
    module: NOTIFICATION_MODULES.LEAVE,
    event: NOTIFICATION_EVENTS.LEAVE_PENDING_REMINDER,
    templateName: "Leave Pending Reminder",
    type: "reminder",
    subject: "Reminder: leave pending approval — {{applicantName}}",
    body: "{{applicantName}}'s leave ({{leaveCategory}}, {{startDate}} to {{endDate}}) is still waiting for {{approverRole}} approval (level {{level}}).",
    channels: ["in_app"],
    defaultPriority: 2,
    cooldownMinutes: 720,
  },
  {
    module: "store",
    event: NOTIFICATION_EVENTS.STORE_ORDER_CONFIRMED,
    templateName: "Store Order Confirmed",
    type: "notification",
    subject: "Store order confirmed — {{orderLabel}}",
    body: "Order {{orderLabel}} for {{studentName}} is confirmed. Total: ₹{{totalAmount}}.{{pendingLabel}}",
    channels: ["in_app"],
    defaultPriority: 1,
    cooldownMinutes: null,
  },
  {
    module: "store",
    event: NOTIFICATION_EVENTS.STORE_READY_FOR_COLLECT,
    templateName: "Store Item Ready for Collection",
    type: "notification",
    subject: "Ready for collection — {{productName}}",
    body: "{{productName}} (qty {{quantity}}) for {{studentName}} is ready for collection at the school store.",
    channels: ["in_app"],
    defaultPriority: 1,
    cooldownMinutes: null,
  },
  {
    module: "transport",
    event: NOTIFICATION_EVENTS.TRANSPORT_BUS_DELAYED,
    templateName: "Bus Delayed",
    type: "alert",
    subject: "Transport delay — {{routeLabel}}",
    body: "{{routeLabel}} is delayed{{delayLabel}}.{{remarksSuffix}}",
    channels: ["in_app"],
    defaultPriority: 2,
    cooldownMinutes: 30,
  },
  {
    module: "library",
    event: NOTIFICATION_EVENTS.LIBRARY_BOOK_OVERDUE,
    templateName: "Library Book Overdue",
    type: "reminder",
    subject: "Library book overdue — {{bookTitle}}",
    body: "{{bookTitle}} borrowed by {{borrowerName}} is overdue{{dueLabel}}. Please return it to the library.",
    channels: ["in_app"],
    defaultPriority: 1,
    cooldownMinutes: 1440,
  },
];

export const ALL_DEFAULT_NOTIFICATION_EVENTS = [
  ...PHASE1_DEFAULT_EVENTS,
  ...PHASE2_DEFAULT_EVENTS,
  ...PHASE3_DEFAULT_EVENTS,
  ...PHASE4_DEFAULT_EVENTS,
];

/** Live automation defaults. book_overdue stays out of PARENT_CRITICAL_EVENTS. */
export const DEFAULT_AUTOMATION_EVENTS = ALL_DEFAULT_NOTIFICATION_EVENTS;

export default {
  NOTIFICATION_MODULES,
  NOTIFICATION_EVENTS,
  PHASE1_DEFAULT_EVENTS,
  PHASE2_DEFAULT_EVENTS,
  PHASE3_DEFAULT_EVENTS,
  PHASE4_DEFAULT_EVENTS,
  ALL_DEFAULT_NOTIFICATION_EVENTS,
  DEFAULT_AUTOMATION_EVENTS,
  PARENT_CRITICAL_EVENTS,
};
