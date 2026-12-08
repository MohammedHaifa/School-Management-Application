/** Existing read endpoints only. Management forms and database models stay unchanged. */
export type InsightSource = { label: string; endpoint: string; href: string; permission: string }
export type ModuleDefinition = { title: string; description: string; sources: InsightSource[] }
const source = (label: string, endpoint: string, permission: string, href = endpoint): InsightSource => ({ label, endpoint, permission, href })
export const moduleInsights: Record<string, ModuleDefinition> = {
  library: { title: "Library", description: "Your collection, circulation and returns at a glance.", sources: [source("Titles", "/library/titles", "library:read", "/library/catalog"), source("Copies", "/library/copies", "library:read", "/library/catalog"), source("Categories", "/library/categories", "library:read", "/library/catalog")] },
  examinations: { title: "Examinations", description: "Follow assessment progress and understand class performance.", sources: [source("Exams", "/exams", "exams:read"), source("Schedules", "/exams/schedules", "exam-schedules:read", "/exam-schedules")] },
  timetable: { title: "Timetable", description: "A clear view of teaching periods and assignment coverage.", sources: [source("Teaching periods", "/timetable-entries", "timetable:read", "/timetable"), source("Structures", "/timetable-structures", "timetable-structures:read")] },
  transportation: { title: "Transportation", description: "Monitor fleet capacity, pickup points and vehicle readiness.", sources: [source("Vehicles", "/transportation/vehicles", "transport:read"), source("Pickup points", "/transportation/pickup-points", "transport:read")] },
  "academic-setup": { title: "Academic Setup", description: "Understand your academic structure and subject coverage.", sources: [source("Academic years", "/academic-years", "academic-years:read"), source("Courses", "/courses", "courses:read"), source("Subjects", "/subjects", "subjects:read")] },
  "student-management": { title: "Student Management", description: "Enrollment records and student status in one place.", sources: [source("Students", "/students", "students:read"), source("Parents", "/parents", "parents:read")] },
  "faculty-staff": { title: "Faculty & Staff", description: "Your people and pending leave requests at a glance.", sources: [source("Staff", "/teachers", "teachers:read"), source("Leave requests", "/leave/requests", "leave:read", "/leave")] },
  "hostel-management": { title: "Hostel Management", description: "Track accommodation, room readiness and campus housing.", sources: [source("Blocks", "/hostel/blocks", "hostel:read"), source("Rooms", "/hostel/rooms", "hostel:read"), source("Room types", "/hostel/room-types", "hostel:read")] },
  "campus-operations": { title: "Campus Operations", description: "A shared view of facilities and campus activity.", sources: [source("Buildings", "/buildings", "infrastructure:read", "/infrastructure"), source("Visitors", "/visitors", "visitors:read"), source("Holidays", "/holidays", "holidays:read")] },
  communication: { title: "Communication", description: "Review publications and your communication workflows.", sources: [source("Publications", "/publications", "communication-publications:read", "/communications/publications"), source("Templates", "/communication/templates", "communication-templates:manage", "/communications/automation/templates"), source("Automation rules", "/communication/rules", "communication-automation:manage", "/communications/automation")] },
  "identity-access": { title: "Identity & Access", description: "An overview of user accounts and access roles.", sources: [source("Users", "/users", "users:read"), source("Roles", "/roles", "roles:read")] },
  system: { title: "System", description: "Manage school configuration and data imports.", sources: [] },
}
export function moduleSlug(title: string) { return title.toLowerCase().replace(/ & /g, "-").replace(/\s+/g, "-") }
export function moduleDashboardHref(title: string) {
  if (title === "Finance") return "/finance"
  const slug = moduleSlug(title)
  return moduleInsights[slug] ? `/insights/${slug}` : undefined
}
