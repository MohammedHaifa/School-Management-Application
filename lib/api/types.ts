// Auth Types
export interface LoginRequest {
  /** Email or phone. `email` kept as an alias for older clients. */
  identifier?: string
  email?: string
  phone?: string
  password: string
}

export interface LoginResponse {
  data: {
    token: string
    user: User
  }
}

export interface User {
  id: string
  /** Login and campus-switch payloads use userId. setAuth copies it onto id. */
  userId?: string
  email: string
  fullName: string
  phone?: string
  userType: "tenant" | "company" | "corporate"
  tenantId?: string
  /** Set while this school session belongs to a corporate admin. */
  corporateAdminId?: string | null
  corporateId?: string | null
  corporateUserId?: string | null
  corporateName?: string | null
  /** Legacy single-role field; prefer roleIds */
  roleId?: string | null
  /** Assigned role ids (checkbox binding for edit user) */
  roleIds?: string[]
  roles?: { id: string; name: string | null }[]
  /** Raw join rows (if present before mapping) */
  userRoles?: { roleId: string; role?: { id: string; roleName: string } }[]
  otp?: string | null
  isFirstLogin: boolean
  createdAt: string
  updatedAt: string
}

export interface User2 {
  id: string
  email: string
  firstName?: string
  lastName?: string
  fullName?: string
  role: string
  userType: "tenant" | "company" | "parent" | "staff"
  tenantId?: string
  createdAt: string
  updatedAt: string
}

// Tenant Types
export interface TenantAdminUser {
  id: string
  fullName: string
  email: string
  phone: string | null
}

export interface Tenant {
  id: string
  schoolName: string
  domain?: string | null
  logo?: string | null
  caption?: string | null
  contactAddress: {
    street: string
    city: string
    state: string
    zip: string
  }
  contactPhone: string
  contactEmail: string
  campusLat?: number | null
  campusLng?: number | null
  campusRadiusMeters?: number | null
  subscriptionPlan: "free" | "starter" | "growth" | "enterprise"
  status?: "active" | "inactive" | "suspended"
  users?: TenantAdminUser[]
  createdAt: string
  updatedAt: string
}

export interface ApiResponse<T> {
  status: string
  data: T
  message: string
}

export interface TenantListData {
  rows: Tenant[]
  columns: {
    field: string
    headerName: string
    type?: string
  }[]
}

export type TenantInviteChannel = "sms" | "whatsapp" | "none"

export interface TenantInviteDelivery {
  status?: string
  reason?: string
  dryRun?: boolean
}

export interface TenantAdminInvite {
  inviteLink: string
  tokenExpiresAt: string
  expiresInDays: number
  adminName: string
  adminPhone: string
  adminEmail: string
  schoolName: string
  inviteChannel?: TenantInviteChannel
  delivery?: TenantInviteDelivery
  /** @deprecated use delivery — kept for sessionStorage from older creates */
  whatsapp?: TenantInviteDelivery
}

export interface CreateTenantResponse extends Tenant {
  invite?: TenantAdminInvite
}

export type CorporateStatus = "active" | "inactive" | "suspended"
export type CorporateSetup = "complete" | "pending" | "expired"

export interface CorporateCampus {
  tenantId: string
  schoolName: string
  domain: string | null
  city: string | null
  linkedAt: string
}

export interface CorporateAdminRecord {
  id: string
  userId: string
  fullName: string
  email: string
  phone: string
  status: string
  setup: CorporateSetup
  createdAt: string
}

export interface Corporate {
  id: string
  name: string
  status: CorporateStatus
  createdAt: string
  updatedAt: string
  campusCount: number
  adminCount: number
  campuses: CorporateCampus[]
  admins: CorporateAdminRecord[]
}

export interface CorporateInvite {
  inviteLink: string
  tokenExpiresAt: string
  expiresInDays: number
  adminName: string
  adminPhone: string
  adminEmail: string
  corporateName: string
  inviteChannel?: TenantInviteChannel
  delivery?: TenantInviteDelivery
}

export interface CorporateInvitePreview {
  fullName: string
  phone: string
  email: string
  corporateName: string
}

export interface CorporateCampusOption {
  tenantId: string
  schoolName: string
  domain: string | null
  city: string | null
  current: boolean
}

export interface CorporateCampusList {
  corporateId: string
  corporateName: string
  currentTenantId: string | null
  campuses: CorporateCampusOption[]
}

export interface CorporateMasterExam {
  id: string
  name: string
  status: string
  updatedAt: string | null
  paperCount: number
  marksEntered: number
  passCount: number
  passRate: number | null
}

export interface CorporateMasterAttendance {
  present: number
  absent: number
  other: number
  marked: number
  sessions: number
  percentage: number | null
}

export interface CorporateMasterStaffAttendance {
  present: number
  absent: number
  onLeave: number
  pending: number
  recorded: number
  percentage: number | null
}

export interface CorporateMasterCampus {
  tenantId: string
  schoolName: string
  domain: string | null
  city: string | null
  plan: string
  capturedOn: string
  account: { credit: number; debit: number; balance: number }
  size: { students: number; staff: number }
  growth: { students: number | null }
  people: { newStudents: number; leavePending: number }
  feesThisMonth: {
    collected: number
    paymentCount: number
    previousCollected: number
    changePercent: number | null
  }
  fees: {
    demand: number
    outstanding: number
    overdueAmount: number
    overdueCount: number
    collectionRate: number | null
  }
  feeHistory: { name: string; value: number }[]
  strengthHistory: { name: string; value: number }[]
  performanceHistory: { name: string; value: number | null }[]
  attendanceToday: {
    students: CorporateMasterAttendance
    staff: CorporateMasterStaffAttendance
  }
  flags: {
    attendanceUnmarked: boolean
    attendanceLow: boolean
    collectionLow: boolean
    leaveWaiting: boolean
  }
  latestExam: CorporateMasterExam | null
}

export interface CorporateMasterAttention {
  id: string
  tenantId: string
  schoolName: string
  title: string
  detail: string
}

export interface CorporateMasterGroup {
  schools: number
  students: number
  staff: number
  growth: number | null
  newStudents: number
  leavePending: number
  feesCollected: number
  feesPrevious: number
  feesChangePercent: number | null
  paymentCount: number
  demand: number
  outstanding: number
  overdueAmount: number
  overdueCount: number
  collectionRate: number | null
  accountBalance: number
  attendance: {
    present: number
    marked: number
    percentage: number | null
    unmarkedSchools: number
  }
  feeHistory: { name: string; value: number }[]
}

export interface CorporateMasterDashboard {
  corporateId: string
  corporateName: string
  capturedOn: string
  group: CorporateMasterGroup
  attention: CorporateMasterAttention[]
  campuses: CorporateMasterCampus[]
}

export interface CreateTenantRequest {
  schoolName: string
  domain: string
  caption: string
  logo?: string // Added optional logo field for tenant logo URL
  contactAddress: {
    street: string
    city: string
    state: string
    zip: string
  }
  contactPhone: string
  contactEmail: string
  adminFullName: string
  adminPhone: string
  adminEmail: string
  subscriptionPlan: "free" | "starter" | "growth" | "enterprise"
  enabledModules?: string[]
  inviteChannel?: TenantInviteChannel
}

export type TenantModuleCatalogItem = {
  key: string
  label: string
  description: string
  category: string
  tier: "optional"
}

export type TenantModulesResponse = {
  catalog: TenantModuleCatalogItem[]
  enabled: string[]
  usage?: Record<string, Record<string, number>>
}

export interface UpdateTenantRequest {
  schoolName?: string
  domain?: string
  caption?: string
  logo?: string // Added optional logo field for updating tenant logo
  contactAddress?: {
    street: string
    city: string
    state: string
    zip: string
  }
  contactPhone?: string
  contactEmail?: string
  campusLat?: number | null
  campusLng?: number | null
  campusRadiusMeters?: number | null
  adminFullName?: string
  adminPhone?: string
  adminEmail?: string
  subscriptionPlan?: "free" | "starter" | "growth" | "enterprise"
  status?: "active" | "inactive" | "suspended"
}

// Domain Resolution
export interface DomainResolveRequest {
  domain: string
}

export interface DomainResolveResponse {
  id: string
  schoolName: string
  contactAddress: {
    zip: string
    city: string
    state: string
    street: string
  }
  contactPhone: string
  contactEmail: string
  adminEmail: string
  subscriptionPlan: string
  domain: string | null
  logo: string | null
  caption: string | null
  createdAt: string
  updatedAt: string
}

// User Management Types
export interface CreateUserRequest {
  email: string
  fullName: string
  phone: string
  password: string
  roleId: string
  teacherId?: string | null
}

export interface CreateCompanyUserRequest {
  fullName: string
  email: string
  password: string
  userType: "company"
}

// Pagination
export interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  limit: number
  totalPages: number
}

// Role & Permission Types
export interface Role {
  id: string
  name: string
  description: string
  permissions: Permission[]
  createdAt: string
  updatedAt: string
}

export interface Permission {
  id: string
  name: string
  description: string
  module: string
  action: "create" | "read" | "update" | "delete" | "manage"
}

// Student Types
export interface Student {
  id: string
  firstName: string
  lastName: string
  email?: string
  phone?: string
  dateOfBirth: string
  gender: "male" | "female" | "other"
  admissionNumber: string
  admissionDate: string
  gradeId: string
  sectionId: string
  parentName: string
  parentPhone: string
  parentEmail?: string
  address: string
  status: "active" | "inactive" | "graduated" | "transferred"
  createdAt: string
  updatedAt: string
}

// Course Types
export interface Course {
  id: string
  name: string
  code: string
  description?: string
  credits?: number
  gradeId: string
  status: "active" | "inactive"
  createdAt: string
  updatedAt: string
}

// Subject Types
export interface Subject {
  id: string
  name: string
  code: string
  description?: string
  courseId: string
  credits?: number
  status: "active" | "inactive"
  createdAt: string
  updatedAt: string
}

// Section Types
export interface Section {
  id: string
  name: string
  gradeId: string
  capacity: number
  classTeacherId?: string
  status: "active" | "inactive"
  createdAt: string
  updatedAt: string
}

// Grade Types
export interface Grade {
  id: string
  name: string
  description?: string
  order: number
  status: "active" | "inactive"
  createdAt: string
  updatedAt: string
}

// Password Management Types
export interface UpdatePasswordRequest {
  oldPassword: string
  newPassword: string
}

export interface ForgetPasswordRequest {
  phone: string
}

export interface ResetPasswordWithOTPRequest {
  phone: string
  otp: string
  newPassword: string
}
