-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserType" AS ENUM ('company', 'tenant');

-- CreateEnum
CREATE TYPE "EntityStatus" AS ENUM ('active', 'inactive', 'suspended');

-- CreateEnum
CREATE TYPE "Gender" AS ENUM ('Male', 'Female', 'Other');

-- CreateEnum
CREATE TYPE "AcademicYearStatus" AS ENUM ('draft', 'active', 'archived');

-- CreateEnum
CREATE TYPE "EnrollmentStatus" AS ENUM ('active', 'promoted', 'transferred', 'left');

-- CreateEnum
CREATE TYPE "AttendanceStatus" AS ENUM ('present', 'absent', 'late', 'half_day', 'excused', 'leave');

-- CreateEnum
CREATE TYPE "DiscountType" AS ENUM ('percentage', 'fixed');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('cash', 'card', 'bank_transfer', 'upi', 'cheque', 'online', 'other');

-- CreateEnum
CREATE TYPE "TransactionType" AS ENUM ('debit', 'credit');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('paid', 'partial', 'pending', 'refunded', 'cancelled');

-- CreateEnum
CREATE TYPE "FeeAllocationMethod" AS ENUM ('equal', 'custom');

-- CreateEnum
CREATE TYPE "EmployeeType" AS ENUM ('teacher', 'driver', 'clerk', 'office_boy', 'admin', 'accountant', 'security', 'cleaner', 'other');

-- CreateEnum
CREATE TYPE "SectionAttendanceMode" AS ENUM ('period_wise', 'shift_wise');

-- CreateEnum
CREATE TYPE "AttendanceContextType" AS ENUM ('regular', 'exam', 'event', 'seminar', 'sports', 'assembly', 'lab', 'field_trip', 'other');

-- CreateEnum
CREATE TYPE "SyllabusPlanStatus" AS ENUM ('draft', 'published');

-- CreateEnum
CREATE TYPE "SyllabusTopicStatus" AS ENUM ('planned', 'in_progress', 'done');

-- CreateEnum
CREATE TYPE "SyllabusTitleTagKind" AS ENUM ('unit', 'topic');

-- CreateEnum
CREATE TYPE "DiaryEntryType" AS ENUM ('homework', 'classwork', 'remark', 'general');

-- CreateEnum
CREATE TYPE "DiaryEntryStatus" AS ENUM ('draft', 'published');

-- CreateEnum
CREATE TYPE "DayOfWeek" AS ENUM ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday');

-- CreateEnum
CREATE TYPE "TeacherRole" AS ENUM ('subject_teacher', 'class_teacher', 'assistant_teacher', 'lab_incharge');

-- CreateEnum
CREATE TYPE "ExamType" AS ENUM ('weekly', 'quarterly', 'half_yearly', 'annually');

-- CreateEnum
CREATE TYPE "ExamStatus" AS ENUM ('draft', 'published', 'in_progress', 'completed', 'cancelled', 'locked', 'archived');

-- CreateEnum
CREATE TYPE "ExamScheduleStatus" AS ENUM ('pending', 'scheduled', 'completed', 'cancelled');

-- CreateEnum
CREATE TYPE "HolidayType" AS ENUM ('public', 'school', 'optional', 'vacation');

-- CreateEnum
CREATE TYPE "HolidayRuleType" AS ENUM ('all_weekday', 'nth_weekday_of_month');

-- CreateEnum
CREATE TYPE "SubscriptionPlan" AS ENUM ('free', 'starter', 'growth', 'enterprise');

-- CreateEnum
CREATE TYPE "ExpertiseLevel" AS ENUM ('beginner', 'intermediate', 'advanced', 'expert');

-- CreateEnum
CREATE TYPE "PeriodType" AS ENUM ('class', 'break', 'lunch', 'sports', 'leisure', 'study_hour');

-- CreateEnum
CREATE TYPE "RoomCategory" AS ENUM ('ac', 'non_ac', 'deluxe');

-- CreateEnum
CREATE TYPE "HostelStaffRole" AS ENUM ('warden', 'in_charge', 'cook', 'mate', 'cleaner', 'other');

-- CreateEnum
CREATE TYPE "VehicleCategoryType" AS ENUM ('bus', 'van', 'car', 'auto');

-- CreateEnum
CREATE TYPE "VehicleAmenity" AS ENUM ('ac', 'non_ac', 'deluxe', 'standard');

-- CreateEnum
CREATE TYPE "TransportRouteStatus" AS ENUM ('draft', 'active', 'inactive');

-- CreateEnum
CREATE TYPE "TransportTripStatus" AS ENUM ('in_progress', 'ended');

-- CreateEnum
CREATE TYPE "TransportTripDirection" AS ENUM ('pickup', 'drop');

-- CreateEnum
CREATE TYPE "RoomType" AS ENUM ('classroom', 'laboratory', 'library', 'auditorium', 'office', 'staff_room', 'computer_lab', 'science_lab', 'language_lab', 'sports_hall', 'art_room', 'music_room', 'seminar_hall', 'conference_room', 'other');

-- CreateEnum
CREATE TYPE "VisitorType" AS ENUM ('registered', 'non_registered');

-- CreateEnum
CREATE TYPE "VisitorApprovalStatus" AS ENUM ('pending', 'approved', 'rejected', 'not_required');

-- CreateEnum
CREATE TYPE "VisitorStatus" AS ENUM ('scheduled', 'checked_in', 'checked_out', 'cancelled');

-- CreateEnum
CREATE TYPE "ApprovalFrom" AS ENUM ('headmaster', 'point_of_contact', 'admin');

-- CreateEnum
CREATE TYPE "LeaveRequestStatus" AS ENUM ('draft', 'pending', 'partially_approved', 'approved', 'rejected', 'withdrawn', 'cancelled');

-- CreateEnum
CREATE TYPE "LeaveDayFraction" AS ENUM ('full_day', 'first_half', 'second_half');

-- CreateEnum
CREATE TYPE "LeaveApplicantType" AS ENUM ('student', 'employee');

-- CreateEnum
CREATE TYPE "LeaveAllocationMethod" AS ENUM ('annual', 'prorated', 'accrued_monthly');

-- CreateEnum
CREATE TYPE "CommunicationType" AS ENUM ('notification', 'alert', 'reminder', 'action_required', 'emergency');

-- CreateEnum
CREATE TYPE "PublicationType" AS ENUM ('circular', 'announcement', 'notice_board', 'holiday_notice', 'event_notice', 'academic_notice');

-- CreateEnum
CREATE TYPE "CommunicationStatus" AS ENUM ('draft', 'sent', 'scheduled', 'cancelled');

-- CreateEnum
CREATE TYPE "PublicationStatus" AS ENUM ('draft', 'pending_approval', 'approved', 'rejected', 'published', 'expired', 'archived', 'withdrawn');

-- CreateEnum
CREATE TYPE "CommunicationChannel" AS ENUM ('in_app', 'email', 'sms', 'push', 'whatsapp');

-- CreateEnum
CREATE TYPE "DeliveryStatus" AS ENUM ('pending', 'sent', 'delivered', 'failed', 'viewed', 'acknowledged');

-- CreateEnum
CREATE TYPE "SenderType" AS ENUM ('user', 'system');

-- CreateTable
CREATE TABLE "tenants" (
    "id" TEXT NOT NULL,
    "schoolName" TEXT NOT NULL,
    "contactAddress" JSONB,
    "contactPhone" TEXT,
    "contactEmail" TEXT,
    "subscriptionPlan" "SubscriptionPlan" NOT NULL DEFAULT 'free',
    "domain" TEXT,
    "logo" TEXT,
    "caption" TEXT,
    "printLetterhead" JSONB,
    "idCardTemplate" JSONB,
    "defaultTermCount" INTEGER NOT NULL DEFAULT 1,
    "campusLat" DOUBLE PRECISION,
    "campusLng" DOUBLE PRECISION,
    "campusRadiusMeters" INTEGER NOT NULL DEFAULT 200,
    "rbacSeedVersion" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_module_entitlements" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "moduleKey" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenant_module_entitlements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT,
    "fullName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "userType" "UserType" NOT NULL DEFAULT 'tenant',
    "otp" TEXT,
    "otpExpiresAt" TIMESTAMP(3),
    "otpPurpose" TEXT,
    "isFirstLogin" BOOLEAN NOT NULL DEFAULT true,
    "phone" TEXT,
    "registrationToken" TEXT,
    "registrationTokenExp" TIMESTAMP(3),
    "permVersion" INTEGER NOT NULL DEFAULT 0,
    "status" "EntityStatus" NOT NULL DEFAULT 'active',
    "deletedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "roleName" TEXT NOT NULL,
    "description" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permissions" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "scope" TEXT,
    "description" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "roleId" TEXT NOT NULL,
    "permissionId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("roleId","permissionId","tenantId")
);

-- CreateTable
CREATE TABLE "user_roles" (
    "userId" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("userId","roleId","tenantId")
);

-- CreateTable
CREATE TABLE "groups" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "groupName" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_groups" (
    "roleId" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_groups_pkey" PRIMARY KEY ("roleId","groupId","tenantId")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT,
    "actorId" TEXT,
    "actorEmail" TEXT,
    "action" TEXT NOT NULL,
    "targetType" TEXT,
    "targetId" TEXT,
    "details" JSONB,
    "ipAddress" TEXT,
    "level" TEXT NOT NULL DEFAULT 'info',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "courses" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "courseName" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "courses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "grades" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "gradeName" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "nextGradeId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "grades_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sections" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "gradeId" TEXT NOT NULL,
    "sectionName" TEXT NOT NULL,
    "structureId" TEXT,
    "roomId" TEXT,
    "sectionInChargeId" TEXT,
    "attendanceMode" "SectionAttendanceMode" NOT NULL DEFAULT 'period_wise',
    "shifts" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subjects" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "subjectName" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "isCommon" BOOLEAN NOT NULL DEFAULT false,
    "applicableGradeIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "subjects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "section_subjects" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "isElective" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "section_subjects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academic_years" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "status" "AcademicYearStatus" NOT NULL DEFAULT 'draft',
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "academic_years_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_enrollments" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "gradeId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "rollNumber" TEXT,
    "status" "EnrollmentStatus" NOT NULL DEFAULT 'active',
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leftAt" TIMESTAMP(3),
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_enrollments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_enrollment_electives" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "enrollmentId" TEXT NOT NULL,
    "sectionSubjectId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_enrollment_electives_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "teachers" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "userId" TEXT,
    "fullName" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "gender" "Gender",
    "employeeCode" TEXT,
    "employeeType" "EmployeeType" NOT NULL DEFAULT 'teacher',
    "registrationToken" TEXT,
    "registrationTokenExp" TIMESTAMP(3),
    "isRegistered" BOOLEAN NOT NULL DEFAULT false,
    "profilePhotoUrl" TEXT,
    "dateOfBirth" TIMESTAMP(3),
    "dateOfJoining" TIMESTAMP(3),
    "yearsOfExperience" DOUBLE PRECISION,
    "governmentIdType" TEXT,
    "governmentIdNumber" TEXT,
    "governmentIdUrl" TEXT,
    "drivingLicenseNumber" TEXT,
    "drivingLicenseUrl" TEXT,
    "drivingExperienceYears" INTEGER,
    "vehicleType" TEXT,
    "licenseExpiryDate" TIMESTAMP(3),
    "medicalCertificateUrl" TEXT,
    "status" "EntityStatus" NOT NULL DEFAULT 'active',
    "deletedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "teachers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "teacher_qualifications" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "qualificationName" TEXT NOT NULL,
    "specialization" TEXT,
    "institution" TEXT,
    "score" DOUBLE PRECISION,
    "yearOfPassing" INTEGER,
    "documentUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "teacher_qualifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "teacher_employment_history" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "organizationName" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "reasonForLeaving" TEXT,
    "experienceYears" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "teacher_employment_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "teacher_assignments" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "sectionSubjectId" TEXT NOT NULL,
    "role" "TeacherRole" NOT NULL DEFAULT 'subject_teacher',
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "teacher_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "teacher_capabilities" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "courseId" TEXT,
    "gradeId" TEXT,
    "sectionId" TEXT,
    "expertiseLevel" "ExpertiseLevel" NOT NULL DEFAULT 'intermediate',
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "priorityScore" INTEGER NOT NULL DEFAULT 50,
    "canBeClassTeacher" BOOLEAN NOT NULL DEFAULT false,
    "remarks" TEXT,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "teacher_capabilities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "teacher_availability" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "dayOfWeek" "DayOfWeek" NOT NULL,
    "startTime" INTEGER NOT NULL,
    "endTime" INTEGER NOT NULL,
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "teacher_availability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "timetable_structures" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "timetable_structures_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "timetable_periods" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "structureId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "PeriodType" NOT NULL DEFAULT 'class',
    "startTime" INTEGER NOT NULL,
    "endTime" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "timetable_periods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "timetable_entries" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "dayOfWeek" "DayOfWeek" NOT NULL,
    "periodId" TEXT NOT NULL,
    "sectionSubjectId" TEXT NOT NULL,
    "teacherAssignmentId" TEXT,
    "room" TEXT,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "timetable_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "buildings" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "description" TEXT,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "buildings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "floors" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "buildingId" TEXT NOT NULL,
    "floorNumber" INTEGER NOT NULL,
    "name" TEXT,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "floors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rooms" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "floorId" TEXT NOT NULL,
    "roomNumber" TEXT NOT NULL,
    "roomName" TEXT,
    "roomType" "RoomType" NOT NULL DEFAULT 'classroom',
    "roomCategory" "RoomCategory",
    "capacity" INTEGER NOT NULL,
    "status" "EntityStatus" NOT NULL DEFAULT 'active',
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rooms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hostel_blocks" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "description" TEXT,
    "gender" "Gender",
    "status" "EntityStatus" NOT NULL DEFAULT 'active',
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "hostel_blocks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hostel_floors" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "blockId" TEXT NOT NULL,
    "floorNumber" INTEGER NOT NULL,
    "name" TEXT,
    "gender" "Gender",
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "hostel_floors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hostel_room_types" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "defaultCapacity" INTEGER NOT NULL DEFAULT 1,
    "amenities" JSONB,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "hostel_room_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hostel_rooms" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "floorId" TEXT NOT NULL,
    "roomTypeId" TEXT NOT NULL,
    "roomNumber" TEXT NOT NULL,
    "capacity" INTEGER NOT NULL,
    "status" "EntityStatus" NOT NULL DEFAULT 'active',
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "hostel_rooms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hostel_sections" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "description" TEXT,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "hostel_sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hostel_section_rooms" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "hostel_section_rooms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hostel_staff_assignments" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "blockId" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "role" "HostelStaffRole" NOT NULL,
    "fromDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "toDate" TIMESTAMP(3),
    "status" "EntityStatus" NOT NULL DEFAULT 'active',
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "hostel_staff_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_hostel_allocations" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "enrollmentId" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "sectionId" TEXT,
    "academicYearId" TEXT NOT NULL,
    "fromDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "toDate" TIMESTAMP(3),
    "status" "EntityStatus" NOT NULL DEFAULT 'active',
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_hostel_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_categories" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "VehicleCategoryType" NOT NULL,
    "occupancy" INTEGER NOT NULL,
    "amenities" "VehicleAmenity"[],
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vehicle_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicles" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "registrationNumber" TEXT,
    "capacity" INTEGER NOT NULL,
    "description" TEXT,
    "status" "EntityStatus" NOT NULL DEFAULT 'active',
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vehicles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_driver_assignments" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "driverId" TEXT NOT NULL,
    "isPrimaryDriver" BOOLEAN NOT NULL DEFAULT true,
    "assignedDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endDate" TIMESTAMP(3),
    "status" "EntityStatus" NOT NULL DEFAULT 'active',
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vehicle_driver_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pickup_areas" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pickup_areas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pickup_points" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "areaId" TEXT,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pickup_points_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_transport_assignments" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "enrollmentId" TEXT NOT NULL,
    "pickupPointId" TEXT NOT NULL,
    "vehicleId" TEXT,
    "categoryId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_transport_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transport_routes" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" "TransportRouteStatus" NOT NULL DEFAULT 'draft',
    "startName" TEXT NOT NULL,
    "startAddress" TEXT,
    "startLatitude" DOUBLE PRECISION NOT NULL,
    "startLongitude" DOUBLE PRECISION NOT NULL,
    "startPickupPointId" TEXT,
    "encodedPolyline" TEXT,
    "distanceMeters" INTEGER,
    "durationSeconds" INTEGER,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "transport_routes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transport_route_stops" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "routeId" TEXT NOT NULL,
    "pickupPointId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "encodedPolyline" TEXT,
    "distanceMeters" INTEGER,
    "durationSeconds" INTEGER,
    "isRoutable" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "transport_route_stops_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transport_route_vehicles" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "routeId" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transport_route_vehicles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transport_trips" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "routeId" TEXT,
    "driverId" TEXT,
    "status" "TransportTripStatus" NOT NULL DEFAULT 'in_progress',
    "direction" "TransportTripDirection" NOT NULL DEFAULT 'pickup',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    "lastLatitude" DOUBLE PRECISION,
    "lastLongitude" DOUBLE PRECISION,
    "lastAccuracyM" DOUBLE PRECISION,
    "lastPingAt" TIMESTAMP(3),
    "encodedPolyline" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "transport_trips_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance_types" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "attendance_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance_sessions" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "takenById" TEXT,
    "attendanceTypeId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "periodId" TEXT,
    "sectionSubjectId" TEXT,
    "examScheduleId" TEXT,
    "shift" TEXT,
    "notes" TEXT,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "attendance_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance_marks" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "enrollmentId" TEXT NOT NULL,
    "status" "AttendanceStatus" NOT NULL DEFAULT 'present',
    "remarks" TEXT,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "attendance_marks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_attendance" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "checkInTime" TIMESTAMP(3),
    "checkOutTime" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'pending',
    "totalMinutes" INTEGER NOT NULL DEFAULT 0,
    "sessionCount" INTEGER NOT NULL DEFAULT 0,
    "remarks" TEXT,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "staff_attendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_attendance_sessions" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "attendanceId" TEXT NOT NULL,
    "checkInTime" TIMESTAMP(3) NOT NULL,
    "checkInLat" DOUBLE PRECISION,
    "checkInLng" DOUBLE PRECISION,
    "checkInAccuracy" DOUBLE PRECISION,
    "checkInMethod" TEXT,
    "checkInOnCampus" BOOLEAN,
    "checkInDistanceMeters" DOUBLE PRECISION,
    "checkOutTime" TIMESTAMP(3),
    "checkOutLat" DOUBLE PRECISION,
    "checkOutLng" DOUBLE PRECISION,
    "checkOutAccuracy" DOUBLE PRECISION,
    "checkOutMethod" TEXT,
    "checkOutOnCampus" BOOLEAN,
    "checkOutDistanceMeters" DOUBLE PRECISION,
    "durationMinutes" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "staff_attendance_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parents" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "userId" TEXT,
    "fullName" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "relation" TEXT NOT NULL,
    "aadhaarNumber" TEXT,
    "occupation" TEXT,
    "registrationToken" TEXT,
    "registrationTokenExp" TIMESTAMP(3),
    "isRegistered" BOOLEAN NOT NULL DEFAULT false,
    "status" "EntityStatus" NOT NULL DEFAULT 'active',
    "deletedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "parents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_parents" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "student_parents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exams" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "examType" "ExamType" NOT NULL,
    "status" "ExamStatus" NOT NULL DEFAULT 'draft',
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'admin',
    "gradingScaleId" TEXT,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "exams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exam_target_grades" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "examId" TEXT NOT NULL,
    "gradeId" TEXT NOT NULL,

    CONSTRAINT "exam_target_grades_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exam_target_sections" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "examId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,

    CONSTRAINT "exam_target_sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exam_schedules" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "examId" TEXT,
    "sectionId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" "ExamScheduleStatus" NOT NULL DEFAULT 'pending',
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "exam_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exam_schedule_papers" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "scheduleId" TEXT NOT NULL,
    "sectionSubjectId" TEXT NOT NULL,
    "examDate" TIMESTAMP(3) NOT NULL,
    "startTime" INTEGER NOT NULL,
    "endTime" INTEGER NOT NULL,
    "durationMinutes" INTEGER,
    "room" TEXT,
    "inChargeId" TEXT,
    "maxMarks" INTEGER NOT NULL,
    "passMarks" INTEGER NOT NULL,
    "breakupTemplate" JSONB,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "exam_schedule_papers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exam_marks" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "examPaperId" TEXT NOT NULL,
    "enrollmentId" TEXT NOT NULL,
    "marksObtained" DOUBLE PRECISION,
    "isAbsent" BOOLEAN NOT NULL DEFAULT false,
    "breakup" JSONB,
    "remarks" TEXT,
    "gradeLabel" TEXT,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "exam_marks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "grading_scales" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "grading_scales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "grading_bands" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "scaleId" TEXT NOT NULL,
    "minMarks" DOUBLE PRECISION NOT NULL,
    "maxMarks" DOUBLE PRECISION NOT NULL,
    "grade" TEXT NOT NULL,
    "gpa" DOUBLE PRECISION,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "grading_bands_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "holiday_categories" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "holiday_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "holidays" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "academicYearId" TEXT,
    "categoryId" TEXT,
    "date" TIMESTAMP(3) NOT NULL,
    "name" TEXT NOT NULL,
    "type" "HolidayType" NOT NULL DEFAULT 'school',
    "isMandatory" BOOLEAN NOT NULL DEFAULT true,
    "fullDay" BOOLEAN NOT NULL DEFAULT true,
    "remarks" TEXT,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "holidays_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_holiday_rules" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "academicYearId" TEXT,
    "name" TEXT NOT NULL,
    "ruleType" "HolidayRuleType" NOT NULL,
    "dayOfWeek" "DayOfWeek" NOT NULL,
    "weekOfMonth" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "remarks" TEXT,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenant_holiday_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "students" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "admissionNumber" TEXT,
    "pen" TEXT,
    "apaarId" TEXT,
    "firstName" TEXT NOT NULL,
    "middleName" TEXT,
    "lastName" TEXT NOT NULL,
    "dateOfBirth" TIMESTAMP(3) NOT NULL,
    "gender" "Gender" NOT NULL,
    "aadhaarNumber" TEXT,
    "casteCategory" TEXT,
    "subCaste" TEXT,
    "religion" TEXT,
    "motherTongue" TEXT,
    "bloodGroup" TEXT,
    "nationality" TEXT NOT NULL DEFAULT 'Indian',
    "identificationMarks" TEXT,
    "fatherName" TEXT,
    "fatherOccupation" TEXT,
    "fatherPhone" TEXT,
    "fatherAadhaar" TEXT,
    "motherName" TEXT,
    "motherOccupation" TEXT,
    "motherPhone" TEXT,
    "motherAadhaar" TEXT,
    "guardianName" TEXT,
    "guardianRelation" TEXT,
    "guardianContact" TEXT,
    "guardianOccupation" TEXT,
    "guardianAadhaar" TEXT,
    "classApplyingFor" TEXT,
    "mediumOfInstruction" TEXT,
    "previousSchoolName" TEXT,
    "previousClassAttended" TEXT,
    "transferCertificateNo" TEXT,
    "dateOfIssueTC" TIMESTAMP(3),
    "modeOfTransport" TEXT,
    "permanentAddress" TEXT,
    "state" TEXT,
    "pincode" TEXT,
    "feePaymentMode" TEXT,
    "bankAccountDetails" TEXT,
    "midDayMealEligibility" BOOLEAN NOT NULL DEFAULT false,
    "gradeId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "status" "EntityStatus" NOT NULL DEFAULT 'active',
    "deletedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "students_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "token_blacklist" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expiredAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "token_blacklist_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "uploads" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "documentType" TEXT NOT NULL,
    "fileUrl" TEXT NOT NULL,
    "createdById" TEXT,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "uploads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fee_heads" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isOptional" BOOLEAN NOT NULL DEFAULT false,
    "hostelRoomTypeId" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fee_heads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "section_fees" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "termCount" INTEGER NOT NULL DEFAULT 1,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "section_fees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "section_fee_heads" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "sectionFeeId" TEXT NOT NULL,
    "feeHeadId" TEXT NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "section_fee_heads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fee_terms" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "sectionFeeId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fee_terms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_fees" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "enrollmentId" TEXT NOT NULL,
    "allocationMethod" "FeeAllocationMethod" NOT NULL DEFAULT 'equal',
    "totalActualFee" DECIMAL(10,2) NOT NULL,
    "totalNegotiatedFee" DECIMAL(10,2) NOT NULL,
    "discountType" "DiscountType",
    "discountValue" DECIMAL(10,2),
    "discountReason" TEXT,
    "headWiseDiscounts" JSONB,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_fees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_fee_heads" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "studentFeeId" TEXT NOT NULL,
    "feeHeadId" TEXT NOT NULL,
    "actualAmount" DECIMAL(10,2) NOT NULL,
    "negotiatedAmount" DECIMAL(10,2) NOT NULL,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_fee_heads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fee_payments" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "studentFeeId" TEXT NOT NULL,
    "termId" TEXT,
    "feeHeadId" TEXT,
    "amountPaid" DECIMAL(10,2) NOT NULL,
    "paymentDate" TIMESTAMP(3) NOT NULL,
    "paymentMethod" "PaymentMethod" NOT NULL,
    "transactionId" TEXT,
    "status" "PaymentStatus" NOT NULL DEFAULT 'paid',
    "remarks" TEXT,
    "collectedById" TEXT,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fee_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fee_refunds" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "reason" TEXT NOT NULL,
    "refundDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedById" TEXT,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fee_refunds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "store_categories" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "store_products" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "basePrice" DECIMAL(10,2) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isGeneral" BOOLEAN NOT NULL DEFAULT true,
    "stockQuantity" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "store_product_sections" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "store_product_sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "store_kits" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "totalPrice" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_kits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "store_kit_items" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "kitId" TEXT NOT NULL,
    "productId" TEXT,
    "productName" TEXT NOT NULL,
    "categoryName" TEXT NOT NULL,
    "unitPrice" DECIMAL(10,2) NOT NULL,
    "quantity" INTEGER NOT NULL,
    "totalPrice" DECIMAL(10,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_kit_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "store_kit_sections" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "kitId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "store_kit_sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "store_orders" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "enrollmentId" TEXT,
    "academicYearId" TEXT,
    "orderDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "totalAmount" DECIMAL(10,2) NOT NULL,
    "actualTotalAmount" DECIMAL(10,2) NOT NULL,
    "discountAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "offeredAmount" DECIMAL(10,2),
    "customerName" TEXT,
    "customerPhone" TEXT,
    "customerType" TEXT NOT NULL DEFAULT 'student',
    "status" TEXT NOT NULL DEFAULT 'confirmed',
    "remarks" TEXT,
    "paymentMethod" TEXT,
    "transactionId" TEXT,
    "paymentMode" TEXT,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "store_order_items" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "productId" TEXT,
    "kitId" TEXT,
    "productName" TEXT NOT NULL,
    "unitPrice" DECIMAL(10,2) NOT NULL,
    "quantity" INTEGER NOT NULL,
    "totalPrice" DECIMAL(10,2) NOT NULL,
    "kitReferenceId" TEXT,
    "isReturned" BOOLEAN NOT NULL DEFAULT false,
    "returnedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "store_order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "store_pending_items" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "orderItemId" TEXT NOT NULL,
    "productId" TEXT,
    "productName" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "collectedAt" TIMESTAMP(3),
    "isPaid" BOOLEAN NOT NULL DEFAULT false,
    "paidAt" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_pending_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "store_dues" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "enrollmentId" TEXT,
    "customerName" TEXT NOT NULL,
    "customerPhone" TEXT,
    "customerType" TEXT NOT NULL DEFAULT 'student',
    "totalDueAmount" DECIMAL(10,2) NOT NULL,
    "paidAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "remarks" TEXT,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_dues_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "store_due_payments" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "dueId" TEXT NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "paymentDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paymentMethod" TEXT,
    "transactionId" TEXT,
    "remarks" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_due_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "store_returns" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "orderItemId" TEXT NOT NULL,
    "productId" TEXT,
    "productName" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "refundAmount" DECIMAL(10,2) NOT NULL,
    "reason" TEXT,
    "returnedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_returns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "salary_components" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "type" TEXT NOT NULL DEFAULT 'earning',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "salary_components_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employee_compensations" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "effectiveFrom" TIMESTAMP(3) NOT NULL,
    "totalAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "employee_compensations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compensation_components" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "compensationId" TEXT NOT NULL,
    "salaryComponentId" TEXT NOT NULL,
    "value" DECIMAL(12,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "compensation_components_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compensation_history" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "compensationId" TEXT,
    "effectiveFrom" TIMESTAMP(3) NOT NULL,
    "totalAmount" DECIMAL(12,2) NOT NULL,
    "components" JSONB NOT NULL,
    "changedById" TEXT,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "compensation_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payroll_batches" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "month" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "processedAt" TIMESTAMP(3),
    "processedById" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payroll_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payroll_records" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "actualSalary" DECIMAL(12,2) NOT NULL,
    "payableAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "paidAmount" DECIMAL(12,2) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "paymentMethod" TEXT NOT NULL DEFAULT 'cash',
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payroll_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payroll_adjustments" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "recordId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'other',
    "amount" DECIMAL(12,2) NOT NULL,
    "reason" TEXT NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payroll_adjustments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account_categories" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "account_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account_transactions" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "type" "TransactionType" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "description" TEXT,
    "transactionDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "partyType" TEXT,
    "partyId" TEXT,
    "partyName" TEXT,
    "referenceType" TEXT,
    "referenceId" TEXT,
    "isVoided" BOOLEAN NOT NULL DEFAULT false,
    "voidReason" TEXT,
    "voidedAt" TIMESTAMP(3),
    "voidedById" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "account_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "visitor_purposes" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "requiresApproval" BOOLEAN NOT NULL DEFAULT false,
    "approvalFrom" "ApprovalFrom" NOT NULL DEFAULT 'admin',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "visitor_purposes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "certificate_types" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "signatures" JSONB NOT NULL DEFAULT '[]',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "certificate_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "visitors" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "visitorType" "VisitorType" NOT NULL,
    "parentId" TEXT,
    "visitorName" TEXT,
    "visitorPhone" TEXT,
    "visitorEmail" TEXT,
    "purposeId" TEXT NOT NULL,
    "description" TEXT,
    "pointOfContactId" TEXT,
    "approvalStatus" "VisitorApprovalStatus" NOT NULL DEFAULT 'not_required',
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "expectedAt" TIMESTAMP(3),
    "checkInTime" TIMESTAMP(3),
    "checkOutTime" TIMESTAMP(3),
    "status" "VisitorStatus" NOT NULL DEFAULT 'scheduled',
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "visitors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "visitor_students" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "visitorId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "visitor_students_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "visitor_notifications" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "visitorId" TEXT NOT NULL,
    "sentToId" TEXT,
    "type" TEXT NOT NULL,
    "message" TEXT,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "visitor_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leave_categories" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "applicantType" "LeaveApplicantType" NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "daysAllocated" DOUBLE PRECISION,
    "isPaid" BOOLEAN NOT NULL DEFAULT true,
    "requiresApproval" BOOLEAN NOT NULL DEFAULT true,
    "allowHalfDay" BOOLEAN NOT NULL DEFAULT false,
    "requireDocuments" BOOLEAN NOT NULL DEFAULT false,
    "requireDocsAfterDays" DOUBLE PRECISION,
    "allowCarryForward" BOOLEAN NOT NULL DEFAULT false,
    "maxCarryForward" DOUBLE PRECISION,
    "allowNegativeBalance" BOOLEAN NOT NULL DEFAULT false,
    "allocationMethod" "LeaveAllocationMethod" NOT NULL DEFAULT 'annual',
    "studentApprovalMode" TEXT,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "leave_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employee_leave_balances" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "leaveCategoryId" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "allocated" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "carriedForward" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "manualAdjustment" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "used" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "pending" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "employee_leave_balances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leave_balance_transactions" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "balanceId" TEXT NOT NULL,
    "changeType" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "reason" TEXT,
    "referenceType" TEXT,
    "referenceId" TEXT,
    "previousBalance" DOUBLE PRECISION NOT NULL,
    "newBalance" DOUBLE PRECISION NOT NULL,
    "actorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "leave_balance_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leave_requests" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "applicantType" "LeaveApplicantType" NOT NULL,
    "studentId" TEXT,
    "enrollmentId" TEXT,
    "employeeId" TEXT,
    "leaveCategoryId" TEXT NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "startFraction" "LeaveDayFraction" NOT NULL DEFAULT 'full_day',
    "endFraction" "LeaveDayFraction" NOT NULL DEFAULT 'full_day',
    "reason" TEXT NOT NULL,
    "status" "LeaveRequestStatus" NOT NULL DEFAULT 'draft',
    "calculatedDays" DOUBLE PRECISION,
    "supportingDocumentUrl" TEXT,
    "submittedById" TEXT,
    "submittedAt" TIMESTAMP(3),
    "withdrawnAt" TIMESTAMP(3),
    "withdrawnReason" TEXT,
    "deletedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "leave_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leave_approvals" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "leaveRequestId" TEXT NOT NULL,
    "level" INTEGER NOT NULL,
    "approverRole" TEXT NOT NULL,
    "approverId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "remarks" TEXT,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "leave_approvals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leave_cancellations" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "leaveRequestId" TEXT NOT NULL,
    "requestedById" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "approverId" TEXT,
    "approverRemarks" TEXT,
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "leave_cancellations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leave_audit_logs" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "leaveRequestId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "actorId" TEXT,
    "actorName" TEXT,
    "actorRole" TEXT,
    "changes" JSONB,
    "remarks" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "leave_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leave_notifications" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "leaveRequestId" TEXT NOT NULL,
    "sentToId" TEXT,
    "type" TEXT NOT NULL,
    "message" TEXT,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "leave_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employee_leave_loss_of_pay" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "leaveRequestId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "payrollBatchId" TEXT,
    "days" DOUBLE PRECISION NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "consumedAt" TIMESTAMP(3),

    CONSTRAINT "employee_leave_loss_of_pay_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_leave_configurations" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "workingDays" "DayOfWeek"[] DEFAULT ARRAY['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']::"DayOfWeek"[],
    "allowSaturdayHalfDay" BOOLEAN NOT NULL DEFAULT false,
    "allowLeaveWithoutApproval" BOOLEAN NOT NULL DEFAULT false,
    "lowBalanceAlertThreshold" DOUBLE PRECISION,
    "enableLowBalanceAlert" BOOLEAN NOT NULL DEFAULT false,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenant_leave_configurations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "id_sequence_patterns" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "academicYearId" TEXT,
    "entityType" TEXT NOT NULL,
    "pattern" TEXT NOT NULL,
    "currentSeq" INTEGER NOT NULL DEFAULT 0,
    "seqLength" INTEGER NOT NULL DEFAULT 4,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "id_sequence_patterns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "id_sequence_logs" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "patternId" TEXT NOT NULL,
    "generatedValue" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "id_sequence_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "zai_chats" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT 'New Chat',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "zai_chats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "zai_messages" (
    "id" TEXT NOT NULL,
    "chatId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "queryUsed" JSONB,
    "resultData" JSONB,
    "resultCount" INTEGER,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "zai_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "communications" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "type" "CommunicationType" NOT NULL,
    "senderType" "SenderType" NOT NULL DEFAULT 'user',
    "senderId" TEXT,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "actionButton" JSONB,
    "scheduledAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "status" "CommunicationStatus" NOT NULL DEFAULT 'draft',
    "targetUserIds" JSONB,
    "targetRoles" JSONB,
    "targetGroups" JSONB,
    "targetGrades" JSONB,
    "targetSections" JSONB,
    "targetEmployeeTypes" JSONB,
    "targetAudience" JSONB,
    "automationRuleId" TEXT,
    "sourceModule" TEXT,
    "sourceEvent" TEXT,
    "sourceReference" JSONB,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "communications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "communication_recipients" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "communicationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "channel" "CommunicationChannel" NOT NULL,
    "deliveryStatus" "DeliveryStatus" NOT NULL DEFAULT 'pending',
    "viewedAt" TIMESTAMP(3),
    "acknowledgedAt" TIMESTAMP(3),
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "deliveredAt" TIMESTAMP(3),
    "providerMessageId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "communication_recipients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "publications" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "type" "PublicationType" NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "circularNumber" TEXT,
    "attachments" JSONB,
    "targetUserIds" JSONB,
    "targetRoles" JSONB,
    "targetGroups" JSONB,
    "targetGrades" JSONB,
    "targetSections" JSONB,
    "targetEmployeeTypes" JSONB,
    "targetAudience" JSONB,
    "publishDate" TIMESTAMP(3),
    "expiryDate" TIMESTAMP(3),
    "priority" INTEGER NOT NULL DEFAULT 0,
    "isPinned" BOOLEAN NOT NULL DEFAULT false,
    "requireAcknowledgement" BOOLEAN NOT NULL DEFAULT false,
    "sendNotification" BOOLEAN NOT NULL DEFAULT false,
    "status" "PublicationStatus" NOT NULL DEFAULT 'draft',
    "submittedAt" TIMESTAMP(3),
    "submittedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "approvedById" TEXT,
    "approvalRemarks" TEXT,
    "rejectedAt" TIMESTAMP(3),
    "rejectedById" TEXT,
    "rejectionReason" TEXT,
    "publishedAt" TIMESTAMP(3),
    "archivedAt" TIMESTAMP(3),
    "withdrawnAt" TIMESTAMP(3),
    "revision" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "publications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "publication_revisions" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "publicationId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "changedById" TEXT,
    "changeSummary" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "publication_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_templates" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "type" "CommunicationType" NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "defaultChannel" "CommunicationChannel" NOT NULL DEFAULT 'in_app',
    "defaultPriority" INTEGER NOT NULL DEFAULT 0,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notification_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "automation_rules" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "sourceModule" TEXT NOT NULL,
    "event" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "channels" "CommunicationChannel"[] DEFAULT ARRAY['in_app']::"CommunicationChannel"[],
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "cooldownMinutes" INTEGER,
    "filterCriteria" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "automation_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "channel_configurations" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "channel" "CommunicationChannel" NOT NULL,
    "provider" TEXT,
    "config" JSONB NOT NULL,
    "isEnabled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "channel_configurations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform_syllabi" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" "SyllabusPlanStatus" NOT NULL DEFAULT 'draft',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "platform_syllabi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform_syllabus_grades" (
    "id" TEXT NOT NULL,
    "syllabusId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "platform_syllabus_grades_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform_syllabus_subjects" (
    "id" TEXT NOT NULL,
    "gradeId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "platform_syllabus_subjects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform_syllabus_units" (
    "id" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "platform_syllabus_units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform_syllabus_topics" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "platform_syllabus_topics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "syllabus_plans" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "sectionSubjectId" TEXT NOT NULL,
    "title" TEXT,
    "status" "SyllabusPlanStatus" NOT NULL DEFAULT 'draft',
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "syllabus_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "syllabus_units" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "plannedHours" INTEGER,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "syllabus_units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "syllabus_topics" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "status" "SyllabusTopicStatus" NOT NULL DEFAULT 'planned',
    "completedAt" TIMESTAMP(3),
    "completedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "syllabus_topics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "syllabus_title_tags" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "kind" "SyllabusTitleTagKind" NOT NULL,
    "label" TEXT NOT NULL,
    "labelNormalized" TEXT NOT NULL,
    "useCount" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "syllabus_title_tags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diary_entries" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "subjectId" TEXT,
    "entryDate" DATE NOT NULL,
    "type" "DiaryEntryType" NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "status" "DiaryEntryStatus" NOT NULL DEFAULT 'draft',
    "publishedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "diary_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diary_acknowledgments" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "entryId" TEXT NOT NULL,
    "enrollmentId" TEXT NOT NULL,
    "parentUserId" TEXT,
    "seenAt" TIMESTAMP(3),
    "doneAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "diary_acknowledgments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diary_entry_units" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "entryId" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "diary_entry_units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diary_entry_topics" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "entryId" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "diary_entry_topics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subject_milestones" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "weekNumber" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "notes" TEXT,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "subject_milestones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subject_milestone_units" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "milestoneId" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subject_milestone_units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subject_milestone_topics" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "milestoneId" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subject_milestone_topics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "walkthrough_requests" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "school" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "note" TEXT,
    "status" TEXT NOT NULL DEFAULT 'new',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "walkthrough_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tenants_domain_key" ON "tenants"("domain");

-- CreateIndex
CREATE INDEX "tenant_module_entitlements_tenantId_enabled_idx" ON "tenant_module_entitlements"("tenantId", "enabled");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_module_entitlements_tenantId_moduleKey_key" ON "tenant_module_entitlements"("tenantId", "moduleKey");

-- CreateIndex
CREATE UNIQUE INDEX "users_registrationToken_key" ON "users"("registrationToken");

-- CreateIndex
CREATE INDEX "users_tenantId_idx" ON "users"("tenantId");

-- CreateIndex
CREATE INDEX "users_tenantId_status_idx" ON "users"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "users_tenantId_email_key" ON "users"("tenantId", "email");

-- CreateIndex
CREATE UNIQUE INDEX "users_tenantId_phone_key" ON "users"("tenantId", "phone");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_userType_key" ON "users"("email", "userType");

-- CreateIndex
CREATE UNIQUE INDEX "users_id_tenantId_key" ON "users"("id", "tenantId");

-- CreateIndex
CREATE INDEX "roles_tenantId_idx" ON "roles"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "roles_id_tenantId_key" ON "roles"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "roles_tenantId_roleName_key" ON "roles"("tenantId", "roleName");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_code_key" ON "permissions"("code");

-- CreateIndex
CREATE INDEX "groups_tenantId_idx" ON "groups"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "groups_id_tenantId_key" ON "groups"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "groups_tenantId_groupName_key" ON "groups"("tenantId", "groupName");

-- CreateIndex
CREATE INDEX "audit_logs_tenantId_createdAt_idx" ON "audit_logs"("tenantId", "createdAt");

-- CreateIndex
CREATE INDEX "audit_logs_actorId_idx" ON "audit_logs"("actorId");

-- CreateIndex
CREATE INDEX "audit_logs_action_idx" ON "audit_logs"("action");

-- CreateIndex
CREATE INDEX "courses_tenantId_idx" ON "courses"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "courses_id_tenantId_key" ON "courses"("id", "tenantId");

-- CreateIndex
CREATE INDEX "grades_tenantId_idx" ON "grades"("tenantId");

-- CreateIndex
CREATE INDEX "grades_tenantId_courseId_idx" ON "grades"("tenantId", "courseId");

-- CreateIndex
CREATE INDEX "grades_nextGradeId_idx" ON "grades"("nextGradeId");

-- CreateIndex
CREATE UNIQUE INDEX "grades_id_tenantId_key" ON "grades"("id", "tenantId");

-- CreateIndex
CREATE INDEX "sections_tenantId_idx" ON "sections"("tenantId");

-- CreateIndex
CREATE INDEX "sections_tenantId_gradeId_idx" ON "sections"("tenantId", "gradeId");

-- CreateIndex
CREATE INDEX "sections_tenantId_structureId_idx" ON "sections"("tenantId", "structureId");

-- CreateIndex
CREATE INDEX "sections_tenantId_roomId_idx" ON "sections"("tenantId", "roomId");

-- CreateIndex
CREATE UNIQUE INDEX "sections_id_tenantId_key" ON "sections"("id", "tenantId");

-- CreateIndex
CREATE INDEX "subjects_tenantId_idx" ON "subjects"("tenantId");

-- CreateIndex
CREATE INDEX "subjects_tenantId_courseId_idx" ON "subjects"("tenantId", "courseId");

-- CreateIndex
CREATE UNIQUE INDEX "subjects_id_tenantId_key" ON "subjects"("id", "tenantId");

-- CreateIndex
CREATE INDEX "section_subjects_tenantId_idx" ON "section_subjects"("tenantId");

-- CreateIndex
CREATE INDEX "section_subjects_tenantId_sectionId_idx" ON "section_subjects"("tenantId", "sectionId");

-- CreateIndex
CREATE INDEX "section_subjects_tenantId_subjectId_idx" ON "section_subjects"("tenantId", "subjectId");

-- CreateIndex
CREATE UNIQUE INDEX "section_subjects_tenantId_sectionId_subjectId_key" ON "section_subjects"("tenantId", "sectionId", "subjectId");

-- CreateIndex
CREATE UNIQUE INDEX "section_subjects_id_tenantId_key" ON "section_subjects"("id", "tenantId");

-- CreateIndex
CREATE INDEX "academic_years_tenantId_status_idx" ON "academic_years"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "academic_years_tenantId_name_key" ON "academic_years"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "academic_years_id_tenantId_key" ON "academic_years"("id", "tenantId");

-- CreateIndex
CREATE INDEX "student_enrollments_tenantId_academicYearId_idx" ON "student_enrollments"("tenantId", "academicYearId");

-- CreateIndex
CREATE INDEX "student_enrollments_tenantId_gradeId_idx" ON "student_enrollments"("tenantId", "gradeId");

-- CreateIndex
CREATE INDEX "student_enrollments_tenantId_sectionId_idx" ON "student_enrollments"("tenantId", "sectionId");

-- CreateIndex
CREATE UNIQUE INDEX "student_enrollments_tenantId_studentId_academicYearId_key" ON "student_enrollments"("tenantId", "studentId", "academicYearId");

-- CreateIndex
CREATE UNIQUE INDEX "student_enrollments_id_tenantId_key" ON "student_enrollments"("id", "tenantId");

-- CreateIndex
CREATE INDEX "student_enrollment_electives_tenantId_enrollmentId_idx" ON "student_enrollment_electives"("tenantId", "enrollmentId");

-- CreateIndex
CREATE INDEX "student_enrollment_electives_tenantId_sectionSubjectId_idx" ON "student_enrollment_electives"("tenantId", "sectionSubjectId");

-- CreateIndex
CREATE UNIQUE INDEX "student_enrollment_electives_tenantId_enrollmentId_sectionS_key" ON "student_enrollment_electives"("tenantId", "enrollmentId", "sectionSubjectId");

-- CreateIndex
CREATE UNIQUE INDEX "teachers_userId_key" ON "teachers"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "teachers_registrationToken_key" ON "teachers"("registrationToken");

-- CreateIndex
CREATE INDEX "teachers_tenantId_idx" ON "teachers"("tenantId");

-- CreateIndex
CREATE INDEX "teachers_tenantId_status_idx" ON "teachers"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "teachers_userId_tenantId_key" ON "teachers"("userId", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "teachers_tenantId_employeeCode_key" ON "teachers"("tenantId", "employeeCode");

-- CreateIndex
CREATE UNIQUE INDEX "teachers_id_tenantId_key" ON "teachers"("id", "tenantId");

-- CreateIndex
CREATE INDEX "teacher_qualifications_tenantId_idx" ON "teacher_qualifications"("tenantId");

-- CreateIndex
CREATE INDEX "teacher_qualifications_tenantId_teacherId_idx" ON "teacher_qualifications"("tenantId", "teacherId");

-- CreateIndex
CREATE UNIQUE INDEX "teacher_qualifications_id_tenantId_key" ON "teacher_qualifications"("id", "tenantId");

-- CreateIndex
CREATE INDEX "teacher_employment_history_tenantId_idx" ON "teacher_employment_history"("tenantId");

-- CreateIndex
CREATE INDEX "teacher_employment_history_tenantId_teacherId_idx" ON "teacher_employment_history"("tenantId", "teacherId");

-- CreateIndex
CREATE UNIQUE INDEX "teacher_employment_history_id_tenantId_key" ON "teacher_employment_history"("id", "tenantId");

-- CreateIndex
CREATE INDEX "teacher_assignments_tenantId_academicYearId_idx" ON "teacher_assignments"("tenantId", "academicYearId");

-- CreateIndex
CREATE INDEX "teacher_assignments_tenantId_teacherId_idx" ON "teacher_assignments"("tenantId", "teacherId");

-- CreateIndex
CREATE INDEX "teacher_assignments_tenantId_sectionSubjectId_idx" ON "teacher_assignments"("tenantId", "sectionSubjectId");

-- CreateIndex
CREATE UNIQUE INDEX "teacher_assignments_tenantId_academicYearId_teacherId_secti_key" ON "teacher_assignments"("tenantId", "academicYearId", "teacherId", "sectionSubjectId");

-- CreateIndex
CREATE UNIQUE INDEX "teacher_assignments_id_tenantId_key" ON "teacher_assignments"("id", "tenantId");

-- CreateIndex
CREATE INDEX "teacher_capabilities_tenantId_teacherId_idx" ON "teacher_capabilities"("tenantId", "teacherId");

-- CreateIndex
CREATE INDEX "teacher_capabilities_tenantId_subjectId_idx" ON "teacher_capabilities"("tenantId", "subjectId");

-- CreateIndex
CREATE INDEX "teacher_capabilities_tenantId_courseId_idx" ON "teacher_capabilities"("tenantId", "courseId");

-- CreateIndex
CREATE INDEX "teacher_capabilities_tenantId_gradeId_idx" ON "teacher_capabilities"("tenantId", "gradeId");

-- CreateIndex
CREATE INDEX "teacher_capabilities_tenantId_sectionId_idx" ON "teacher_capabilities"("tenantId", "sectionId");

-- CreateIndex
CREATE UNIQUE INDEX "teacher_capabilities_id_tenantId_key" ON "teacher_capabilities"("id", "tenantId");

-- CreateIndex
CREATE INDEX "teacher_availability_tenantId_teacherId_idx" ON "teacher_availability"("tenantId", "teacherId");

-- CreateIndex
CREATE UNIQUE INDEX "teacher_availability_tenantId_teacherId_dayOfWeek_startTime_key" ON "teacher_availability"("tenantId", "teacherId", "dayOfWeek", "startTime", "endTime");

-- CreateIndex
CREATE UNIQUE INDEX "teacher_availability_id_tenantId_key" ON "teacher_availability"("id", "tenantId");

-- CreateIndex
CREATE INDEX "timetable_structures_tenantId_idx" ON "timetable_structures"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "timetable_structures_tenantId_name_key" ON "timetable_structures"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "timetable_structures_id_tenantId_key" ON "timetable_structures"("id", "tenantId");

-- CreateIndex
CREATE INDEX "timetable_periods_tenantId_idx" ON "timetable_periods"("tenantId");

-- CreateIndex
CREATE INDEX "timetable_periods_tenantId_structureId_idx" ON "timetable_periods"("tenantId", "structureId");

-- CreateIndex
CREATE UNIQUE INDEX "timetable_periods_tenantId_structureId_name_key" ON "timetable_periods"("tenantId", "structureId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "timetable_periods_id_tenantId_key" ON "timetable_periods"("id", "tenantId");

-- CreateIndex
CREATE INDEX "timetable_entries_tenantId_academicYearId_idx" ON "timetable_entries"("tenantId", "academicYearId");

-- CreateIndex
CREATE INDEX "timetable_entries_tenantId_sectionSubjectId_idx" ON "timetable_entries"("tenantId", "sectionSubjectId");

-- CreateIndex
CREATE INDEX "timetable_entries_tenantId_periodId_idx" ON "timetable_entries"("tenantId", "periodId");

-- CreateIndex
CREATE UNIQUE INDEX "timetable_entries_id_tenantId_key" ON "timetable_entries"("id", "tenantId");

-- CreateIndex
CREATE INDEX "buildings_tenantId_idx" ON "buildings"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "buildings_id_tenantId_key" ON "buildings"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "buildings_tenantId_name_key" ON "buildings"("tenantId", "name");

-- CreateIndex
CREATE INDEX "floors_tenantId_idx" ON "floors"("tenantId");

-- CreateIndex
CREATE INDEX "floors_tenantId_buildingId_idx" ON "floors"("tenantId", "buildingId");

-- CreateIndex
CREATE UNIQUE INDEX "floors_id_tenantId_key" ON "floors"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "floors_tenantId_buildingId_floorNumber_key" ON "floors"("tenantId", "buildingId", "floorNumber");

-- CreateIndex
CREATE INDEX "rooms_tenantId_idx" ON "rooms"("tenantId");

-- CreateIndex
CREATE INDEX "rooms_tenantId_floorId_idx" ON "rooms"("tenantId", "floorId");

-- CreateIndex
CREATE INDEX "rooms_tenantId_status_idx" ON "rooms"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "rooms_id_tenantId_key" ON "rooms"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "rooms_tenantId_floorId_roomNumber_key" ON "rooms"("tenantId", "floorId", "roomNumber");

-- CreateIndex
CREATE INDEX "hostel_blocks_tenantId_idx" ON "hostel_blocks"("tenantId");

-- CreateIndex
CREATE INDEX "hostel_blocks_tenantId_status_idx" ON "hostel_blocks"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "hostel_blocks_id_tenantId_key" ON "hostel_blocks"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "hostel_blocks_tenantId_name_key" ON "hostel_blocks"("tenantId", "name");

-- CreateIndex
CREATE INDEX "hostel_floors_tenantId_idx" ON "hostel_floors"("tenantId");

-- CreateIndex
CREATE INDEX "hostel_floors_tenantId_blockId_idx" ON "hostel_floors"("tenantId", "blockId");

-- CreateIndex
CREATE UNIQUE INDEX "hostel_floors_id_tenantId_key" ON "hostel_floors"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "hostel_floors_tenantId_blockId_floorNumber_key" ON "hostel_floors"("tenantId", "blockId", "floorNumber");

-- CreateIndex
CREATE INDEX "hostel_room_types_tenantId_idx" ON "hostel_room_types"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "hostel_room_types_id_tenantId_key" ON "hostel_room_types"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "hostel_room_types_tenantId_name_key" ON "hostel_room_types"("tenantId", "name");

-- CreateIndex
CREATE INDEX "hostel_rooms_tenantId_idx" ON "hostel_rooms"("tenantId");

-- CreateIndex
CREATE INDEX "hostel_rooms_tenantId_floorId_idx" ON "hostel_rooms"("tenantId", "floorId");

-- CreateIndex
CREATE INDEX "hostel_rooms_tenantId_roomTypeId_idx" ON "hostel_rooms"("tenantId", "roomTypeId");

-- CreateIndex
CREATE INDEX "hostel_rooms_tenantId_status_idx" ON "hostel_rooms"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "hostel_rooms_id_tenantId_key" ON "hostel_rooms"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "hostel_rooms_tenantId_floorId_roomNumber_key" ON "hostel_rooms"("tenantId", "floorId", "roomNumber");

-- CreateIndex
CREATE INDEX "hostel_sections_tenantId_idx" ON "hostel_sections"("tenantId");

-- CreateIndex
CREATE INDEX "hostel_sections_tenantId_sectionId_idx" ON "hostel_sections"("tenantId", "sectionId");

-- CreateIndex
CREATE UNIQUE INDEX "hostel_sections_id_tenantId_key" ON "hostel_sections"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "hostel_sections_tenantId_sectionId_key" ON "hostel_sections"("tenantId", "sectionId");

-- CreateIndex
CREATE INDEX "hostel_section_rooms_tenantId_sectionId_idx" ON "hostel_section_rooms"("tenantId", "sectionId");

-- CreateIndex
CREATE INDEX "hostel_section_rooms_tenantId_roomId_idx" ON "hostel_section_rooms"("tenantId", "roomId");

-- CreateIndex
CREATE UNIQUE INDEX "hostel_section_rooms_id_tenantId_key" ON "hostel_section_rooms"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "hostel_section_rooms_tenantId_sectionId_roomId_key" ON "hostel_section_rooms"("tenantId", "sectionId", "roomId");

-- CreateIndex
CREATE INDEX "hostel_staff_assignments_tenantId_blockId_idx" ON "hostel_staff_assignments"("tenantId", "blockId");

-- CreateIndex
CREATE INDEX "hostel_staff_assignments_tenantId_teacherId_idx" ON "hostel_staff_assignments"("tenantId", "teacherId");

-- CreateIndex
CREATE INDEX "hostel_staff_assignments_tenantId_role_idx" ON "hostel_staff_assignments"("tenantId", "role");

-- CreateIndex
CREATE INDEX "hostel_staff_assignments_tenantId_status_idx" ON "hostel_staff_assignments"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "hostel_staff_assignments_id_tenantId_key" ON "hostel_staff_assignments"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "hostel_staff_assignments_tenantId_blockId_teacherId_role_fr_key" ON "hostel_staff_assignments"("tenantId", "blockId", "teacherId", "role", "fromDate");

-- CreateIndex
CREATE INDEX "student_hostel_allocations_tenantId_enrollmentId_idx" ON "student_hostel_allocations"("tenantId", "enrollmentId");

-- CreateIndex
CREATE INDEX "student_hostel_allocations_tenantId_roomId_idx" ON "student_hostel_allocations"("tenantId", "roomId");

-- CreateIndex
CREATE INDEX "student_hostel_allocations_tenantId_sectionId_idx" ON "student_hostel_allocations"("tenantId", "sectionId");

-- CreateIndex
CREATE INDEX "student_hostel_allocations_tenantId_academicYearId_idx" ON "student_hostel_allocations"("tenantId", "academicYearId");

-- CreateIndex
CREATE INDEX "student_hostel_allocations_tenantId_status_idx" ON "student_hostel_allocations"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "student_hostel_allocations_id_tenantId_key" ON "student_hostel_allocations"("id", "tenantId");

-- CreateIndex
CREATE INDEX "vehicle_categories_tenantId_idx" ON "vehicle_categories"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_categories_tenantId_name_key" ON "vehicle_categories"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_categories_id_tenantId_key" ON "vehicle_categories"("id", "tenantId");

-- CreateIndex
CREATE INDEX "vehicles_tenantId_idx" ON "vehicles"("tenantId");

-- CreateIndex
CREATE INDEX "vehicles_tenantId_categoryId_idx" ON "vehicles"("tenantId", "categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "vehicles_tenantId_registrationNumber_key" ON "vehicles"("tenantId", "registrationNumber");

-- CreateIndex
CREATE UNIQUE INDEX "vehicles_id_tenantId_key" ON "vehicles"("id", "tenantId");

-- CreateIndex
CREATE INDEX "vehicle_driver_assignments_tenantId_vehicleId_idx" ON "vehicle_driver_assignments"("tenantId", "vehicleId");

-- CreateIndex
CREATE INDEX "vehicle_driver_assignments_tenantId_driverId_idx" ON "vehicle_driver_assignments"("tenantId", "driverId");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_driver_assignments_tenantId_vehicleId_driverId_key" ON "vehicle_driver_assignments"("tenantId", "vehicleId", "driverId");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_driver_assignments_id_tenantId_key" ON "vehicle_driver_assignments"("id", "tenantId");

-- CreateIndex
CREATE INDEX "pickup_areas_tenantId_idx" ON "pickup_areas"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "pickup_areas_tenantId_name_key" ON "pickup_areas"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "pickup_areas_id_tenantId_key" ON "pickup_areas"("id", "tenantId");

-- CreateIndex
CREATE INDEX "pickup_points_tenantId_idx" ON "pickup_points"("tenantId");

-- CreateIndex
CREATE INDEX "pickup_points_tenantId_areaId_idx" ON "pickup_points"("tenantId", "areaId");

-- CreateIndex
CREATE UNIQUE INDEX "pickup_points_tenantId_name_key" ON "pickup_points"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "pickup_points_id_tenantId_key" ON "pickup_points"("id", "tenantId");

-- CreateIndex
CREATE INDEX "student_transport_assignments_tenantId_enrollmentId_idx" ON "student_transport_assignments"("tenantId", "enrollmentId");

-- CreateIndex
CREATE INDEX "student_transport_assignments_tenantId_pickupPointId_idx" ON "student_transport_assignments"("tenantId", "pickupPointId");

-- CreateIndex
CREATE INDEX "student_transport_assignments_tenantId_vehicleId_idx" ON "student_transport_assignments"("tenantId", "vehicleId");

-- CreateIndex
CREATE INDEX "student_transport_assignments_tenantId_categoryId_idx" ON "student_transport_assignments"("tenantId", "categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "student_transport_assignments_tenantId_enrollmentId_key" ON "student_transport_assignments"("tenantId", "enrollmentId");

-- CreateIndex
CREATE UNIQUE INDEX "student_transport_assignments_id_tenantId_key" ON "student_transport_assignments"("id", "tenantId");

-- CreateIndex
CREATE INDEX "transport_routes_tenantId_idx" ON "transport_routes"("tenantId");

-- CreateIndex
CREATE INDEX "transport_routes_tenantId_status_idx" ON "transport_routes"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "transport_routes_tenantId_name_key" ON "transport_routes"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "transport_routes_id_tenantId_key" ON "transport_routes"("id", "tenantId");

-- CreateIndex
CREATE INDEX "transport_route_stops_tenantId_routeId_idx" ON "transport_route_stops"("tenantId", "routeId");

-- CreateIndex
CREATE UNIQUE INDEX "transport_route_stops_tenantId_pickupPointId_key" ON "transport_route_stops"("tenantId", "pickupPointId");

-- CreateIndex
CREATE UNIQUE INDEX "transport_route_stops_tenantId_routeId_sequence_key" ON "transport_route_stops"("tenantId", "routeId", "sequence");

-- CreateIndex
CREATE UNIQUE INDEX "transport_route_stops_id_tenantId_key" ON "transport_route_stops"("id", "tenantId");

-- CreateIndex
CREATE INDEX "transport_route_vehicles_tenantId_routeId_idx" ON "transport_route_vehicles"("tenantId", "routeId");

-- CreateIndex
CREATE UNIQUE INDEX "transport_route_vehicles_tenantId_vehicleId_key" ON "transport_route_vehicles"("tenantId", "vehicleId");

-- CreateIndex
CREATE UNIQUE INDEX "transport_route_vehicles_tenantId_routeId_vehicleId_key" ON "transport_route_vehicles"("tenantId", "routeId", "vehicleId");

-- CreateIndex
CREATE UNIQUE INDEX "transport_route_vehicles_id_tenantId_key" ON "transport_route_vehicles"("id", "tenantId");

-- CreateIndex
CREATE INDEX "transport_trips_tenantId_vehicleId_status_idx" ON "transport_trips"("tenantId", "vehicleId", "status");

-- CreateIndex
CREATE INDEX "transport_trips_tenantId_status_idx" ON "transport_trips"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "transport_trips_id_tenantId_key" ON "transport_trips"("id", "tenantId");

-- CreateIndex
CREATE INDEX "attendance_types_tenantId_idx" ON "attendance_types"("tenantId");

-- CreateIndex
CREATE INDEX "attendance_types_tenantId_category_idx" ON "attendance_types"("tenantId", "category");

-- CreateIndex
CREATE UNIQUE INDEX "attendance_types_tenantId_name_key" ON "attendance_types"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "attendance_types_id_tenantId_key" ON "attendance_types"("id", "tenantId");

-- CreateIndex
CREATE INDEX "attendance_sessions_tenantId_sectionId_date_idx" ON "attendance_sessions"("tenantId", "sectionId", "date");

-- CreateIndex
CREATE INDEX "attendance_sessions_tenantId_academicYearId_idx" ON "attendance_sessions"("tenantId", "academicYearId");

-- CreateIndex
CREATE INDEX "attendance_sessions_tenantId_attendanceTypeId_idx" ON "attendance_sessions"("tenantId", "attendanceTypeId");

-- CreateIndex
CREATE INDEX "attendance_sessions_tenantId_takenById_idx" ON "attendance_sessions"("tenantId", "takenById");

-- CreateIndex
CREATE UNIQUE INDEX "attendance_sessions_tenantId_sectionId_date_attendanceTypeI_key" ON "attendance_sessions"("tenantId", "sectionId", "date", "attendanceTypeId", "periodId");

-- CreateIndex
CREATE UNIQUE INDEX "attendance_sessions_id_tenantId_key" ON "attendance_sessions"("id", "tenantId");

-- CreateIndex
CREATE INDEX "attendance_marks_tenantId_enrollmentId_idx" ON "attendance_marks"("tenantId", "enrollmentId");

-- CreateIndex
CREATE INDEX "attendance_marks_tenantId_sessionId_idx" ON "attendance_marks"("tenantId", "sessionId");

-- CreateIndex
CREATE UNIQUE INDEX "attendance_marks_tenantId_sessionId_enrollmentId_key" ON "attendance_marks"("tenantId", "sessionId", "enrollmentId");

-- CreateIndex
CREATE INDEX "staff_attendance_tenantId_date_idx" ON "staff_attendance"("tenantId", "date");

-- CreateIndex
CREATE INDEX "staff_attendance_tenantId_teacherId_idx" ON "staff_attendance"("tenantId", "teacherId");

-- CreateIndex
CREATE INDEX "staff_attendance_tenantId_date_status_idx" ON "staff_attendance"("tenantId", "date", "status");

-- CreateIndex
CREATE UNIQUE INDEX "staff_attendance_tenantId_teacherId_date_key" ON "staff_attendance"("tenantId", "teacherId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "staff_attendance_id_tenantId_key" ON "staff_attendance"("id", "tenantId");

-- CreateIndex
CREATE INDEX "staff_attendance_sessions_tenantId_attendanceId_idx" ON "staff_attendance_sessions"("tenantId", "attendanceId");

-- CreateIndex
CREATE UNIQUE INDEX "staff_attendance_sessions_id_tenantId_key" ON "staff_attendance_sessions"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "parents_userId_key" ON "parents"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "parents_registrationToken_key" ON "parents"("registrationToken");

-- CreateIndex
CREATE INDEX "parents_tenantId_idx" ON "parents"("tenantId");

-- CreateIndex
CREATE INDEX "parents_tenantId_phone_idx" ON "parents"("tenantId", "phone");

-- CreateIndex
CREATE INDEX "parents_tenantId_email_idx" ON "parents"("tenantId", "email");

-- CreateIndex
CREATE INDEX "parents_tenantId_status_idx" ON "parents"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "parents_userId_tenantId_key" ON "parents"("userId", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "parents_id_tenantId_key" ON "parents"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "parents_tenantId_phone_key" ON "parents"("tenantId", "phone");

-- CreateIndex
CREATE INDEX "student_parents_tenantId_studentId_idx" ON "student_parents"("tenantId", "studentId");

-- CreateIndex
CREATE INDEX "student_parents_tenantId_parentId_idx" ON "student_parents"("tenantId", "parentId");

-- CreateIndex
CREATE UNIQUE INDEX "student_parents_tenantId_studentId_parentId_key" ON "student_parents"("tenantId", "studentId", "parentId");

-- CreateIndex
CREATE INDEX "exams_tenantId_academicYearId_idx" ON "exams"("tenantId", "academicYearId");

-- CreateIndex
CREATE INDEX "exams_tenantId_status_idx" ON "exams"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "exams_tenantId_academicYearId_name_key" ON "exams"("tenantId", "academicYearId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "exams_id_tenantId_key" ON "exams"("id", "tenantId");

-- CreateIndex
CREATE INDEX "exam_target_grades_tenantId_examId_idx" ON "exam_target_grades"("tenantId", "examId");

-- CreateIndex
CREATE INDEX "exam_target_grades_tenantId_gradeId_idx" ON "exam_target_grades"("tenantId", "gradeId");

-- CreateIndex
CREATE UNIQUE INDEX "exam_target_grades_tenantId_examId_gradeId_key" ON "exam_target_grades"("tenantId", "examId", "gradeId");

-- CreateIndex
CREATE UNIQUE INDEX "exam_target_grades_id_tenantId_key" ON "exam_target_grades"("id", "tenantId");

-- CreateIndex
CREATE INDEX "exam_target_sections_tenantId_examId_idx" ON "exam_target_sections"("tenantId", "examId");

-- CreateIndex
CREATE INDEX "exam_target_sections_tenantId_sectionId_idx" ON "exam_target_sections"("tenantId", "sectionId");

-- CreateIndex
CREATE UNIQUE INDEX "exam_target_sections_tenantId_examId_sectionId_key" ON "exam_target_sections"("tenantId", "examId", "sectionId");

-- CreateIndex
CREATE UNIQUE INDEX "exam_target_sections_id_tenantId_key" ON "exam_target_sections"("id", "tenantId");

-- CreateIndex
CREATE INDEX "exam_schedules_tenantId_examId_idx" ON "exam_schedules"("tenantId", "examId");

-- CreateIndex
CREATE INDEX "exam_schedules_tenantId_sectionId_idx" ON "exam_schedules"("tenantId", "sectionId");

-- CreateIndex
CREATE UNIQUE INDEX "exam_schedules_id_tenantId_key" ON "exam_schedules"("id", "tenantId");

-- CreateIndex
CREATE INDEX "exam_schedule_papers_tenantId_scheduleId_idx" ON "exam_schedule_papers"("tenantId", "scheduleId");

-- CreateIndex
CREATE INDEX "exam_schedule_papers_tenantId_sectionSubjectId_idx" ON "exam_schedule_papers"("tenantId", "sectionSubjectId");

-- CreateIndex
CREATE INDEX "exam_schedule_papers_tenantId_inChargeId_idx" ON "exam_schedule_papers"("tenantId", "inChargeId");

-- CreateIndex
CREATE UNIQUE INDEX "exam_schedule_papers_tenantId_scheduleId_sectionSubjectId_key" ON "exam_schedule_papers"("tenantId", "scheduleId", "sectionSubjectId");

-- CreateIndex
CREATE UNIQUE INDEX "exam_schedule_papers_id_tenantId_key" ON "exam_schedule_papers"("id", "tenantId");

-- CreateIndex
CREATE INDEX "exam_marks_tenantId_enrollmentId_idx" ON "exam_marks"("tenantId", "enrollmentId");

-- CreateIndex
CREATE INDEX "exam_marks_tenantId_examPaperId_idx" ON "exam_marks"("tenantId", "examPaperId");

-- CreateIndex
CREATE UNIQUE INDEX "exam_marks_tenantId_examPaperId_enrollmentId_key" ON "exam_marks"("tenantId", "examPaperId", "enrollmentId");

-- CreateIndex
CREATE INDEX "grading_scales_tenantId_idx" ON "grading_scales"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "grading_scales_tenantId_name_key" ON "grading_scales"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "grading_scales_id_tenantId_key" ON "grading_scales"("id", "tenantId");

-- CreateIndex
CREATE INDEX "grading_bands_tenantId_scaleId_idx" ON "grading_bands"("tenantId", "scaleId");

-- CreateIndex
CREATE UNIQUE INDEX "grading_bands_tenantId_scaleId_grade_key" ON "grading_bands"("tenantId", "scaleId", "grade");

-- CreateIndex
CREATE INDEX "holiday_categories_tenantId_idx" ON "holiday_categories"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "holiday_categories_tenantId_name_key" ON "holiday_categories"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "holiday_categories_id_tenantId_key" ON "holiday_categories"("id", "tenantId");

-- CreateIndex
CREATE INDEX "holidays_tenantId_date_idx" ON "holidays"("tenantId", "date");

-- CreateIndex
CREATE INDEX "holidays_tenantId_academicYearId_idx" ON "holidays"("tenantId", "academicYearId");

-- CreateIndex
CREATE INDEX "holidays_tenantId_categoryId_idx" ON "holidays"("tenantId", "categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "holidays_tenantId_date_name_key" ON "holidays"("tenantId", "date", "name");

-- CreateIndex
CREATE UNIQUE INDEX "holidays_id_tenantId_key" ON "holidays"("id", "tenantId");

-- CreateIndex
CREATE INDEX "tenant_holiday_rules_tenantId_idx" ON "tenant_holiday_rules"("tenantId");

-- CreateIndex
CREATE INDEX "tenant_holiday_rules_tenantId_academicYearId_idx" ON "tenant_holiday_rules"("tenantId", "academicYearId");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_holiday_rules_id_tenantId_key" ON "tenant_holiday_rules"("id", "tenantId");

-- CreateIndex
CREATE INDEX "students_tenantId_idx" ON "students"("tenantId");

-- CreateIndex
CREATE INDEX "students_tenantId_gradeId_idx" ON "students"("tenantId", "gradeId");

-- CreateIndex
CREATE INDEX "students_tenantId_sectionId_idx" ON "students"("tenantId", "sectionId");

-- CreateIndex
CREATE INDEX "students_tenantId_status_idx" ON "students"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "students_tenantId_aadhaarNumber_key" ON "students"("tenantId", "aadhaarNumber");

-- CreateIndex
CREATE UNIQUE INDEX "students_tenantId_admissionNumber_key" ON "students"("tenantId", "admissionNumber");

-- CreateIndex
CREATE UNIQUE INDEX "students_tenantId_pen_key" ON "students"("tenantId", "pen");

-- CreateIndex
CREATE UNIQUE INDEX "students_tenantId_apaarId_key" ON "students"("tenantId", "apaarId");

-- CreateIndex
CREATE UNIQUE INDEX "students_id_tenantId_key" ON "students"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "token_blacklist_token_key" ON "token_blacklist"("token");

-- CreateIndex
CREATE INDEX "uploads_tenantId_idx" ON "uploads"("tenantId");

-- CreateIndex
CREATE INDEX "uploads_tenantId_entityType_idx" ON "uploads"("tenantId", "entityType");

-- CreateIndex
CREATE INDEX "uploads_tenantId_entityId_idx" ON "uploads"("tenantId", "entityId");

-- CreateIndex
CREATE INDEX "uploads_tenantId_entityType_entityId_idx" ON "uploads"("tenantId", "entityType", "entityId");

-- CreateIndex
CREATE INDEX "fee_heads_tenantId_idx" ON "fee_heads"("tenantId");

-- CreateIndex
CREATE INDEX "fee_heads_tenantId_hostelRoomTypeId_idx" ON "fee_heads"("tenantId", "hostelRoomTypeId");

-- CreateIndex
CREATE UNIQUE INDEX "fee_heads_tenantId_name_key" ON "fee_heads"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "fee_heads_id_tenantId_key" ON "fee_heads"("id", "tenantId");

-- CreateIndex
CREATE INDEX "section_fees_tenantId_sectionId_idx" ON "section_fees"("tenantId", "sectionId");

-- CreateIndex
CREATE INDEX "section_fees_tenantId_academicYearId_idx" ON "section_fees"("tenantId", "academicYearId");

-- CreateIndex
CREATE UNIQUE INDEX "section_fees_tenantId_sectionId_academicYearId_key" ON "section_fees"("tenantId", "sectionId", "academicYearId");

-- CreateIndex
CREATE UNIQUE INDEX "section_fees_id_tenantId_key" ON "section_fees"("id", "tenantId");

-- CreateIndex
CREATE INDEX "section_fee_heads_tenantId_sectionFeeId_idx" ON "section_fee_heads"("tenantId", "sectionFeeId");

-- CreateIndex
CREATE INDEX "section_fee_heads_tenantId_feeHeadId_idx" ON "section_fee_heads"("tenantId", "feeHeadId");

-- CreateIndex
CREATE UNIQUE INDEX "section_fee_heads_tenantId_sectionFeeId_feeHeadId_key" ON "section_fee_heads"("tenantId", "sectionFeeId", "feeHeadId");

-- CreateIndex
CREATE UNIQUE INDEX "section_fee_heads_id_tenantId_key" ON "section_fee_heads"("id", "tenantId");

-- CreateIndex
CREATE INDEX "fee_terms_tenantId_sectionFeeId_idx" ON "fee_terms"("tenantId", "sectionFeeId");

-- CreateIndex
CREATE UNIQUE INDEX "fee_terms_tenantId_sectionFeeId_name_key" ON "fee_terms"("tenantId", "sectionFeeId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "fee_terms_id_tenantId_key" ON "fee_terms"("id", "tenantId");

-- CreateIndex
CREATE INDEX "student_fees_tenantId_enrollmentId_idx" ON "student_fees"("tenantId", "enrollmentId");

-- CreateIndex
CREATE UNIQUE INDEX "student_fees_enrollmentId_tenantId_key" ON "student_fees"("enrollmentId", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "student_fees_id_tenantId_key" ON "student_fees"("id", "tenantId");

-- CreateIndex
CREATE INDEX "student_fee_heads_tenantId_studentFeeId_idx" ON "student_fee_heads"("tenantId", "studentFeeId");

-- CreateIndex
CREATE INDEX "student_fee_heads_tenantId_feeHeadId_idx" ON "student_fee_heads"("tenantId", "feeHeadId");

-- CreateIndex
CREATE UNIQUE INDEX "student_fee_heads_tenantId_studentFeeId_feeHeadId_key" ON "student_fee_heads"("tenantId", "studentFeeId", "feeHeadId");

-- CreateIndex
CREATE UNIQUE INDEX "student_fee_heads_id_tenantId_key" ON "student_fee_heads"("id", "tenantId");

-- CreateIndex
CREATE INDEX "fee_payments_tenantId_studentFeeId_idx" ON "fee_payments"("tenantId", "studentFeeId");

-- CreateIndex
CREATE INDEX "fee_payments_tenantId_termId_idx" ON "fee_payments"("tenantId", "termId");

-- CreateIndex
CREATE INDEX "fee_payments_tenantId_paymentDate_idx" ON "fee_payments"("tenantId", "paymentDate");

-- CreateIndex
CREATE INDEX "fee_payments_tenantId_collectedById_idx" ON "fee_payments"("tenantId", "collectedById");

-- CreateIndex
CREATE UNIQUE INDEX "fee_payments_id_tenantId_key" ON "fee_payments"("id", "tenantId");

-- CreateIndex
CREATE INDEX "fee_refunds_tenantId_paymentId_idx" ON "fee_refunds"("tenantId", "paymentId");

-- CreateIndex
CREATE UNIQUE INDEX "fee_refunds_id_tenantId_key" ON "fee_refunds"("id", "tenantId");

-- CreateIndex
CREATE INDEX "store_categories_tenantId_name_idx" ON "store_categories"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "store_categories_id_tenantId_key" ON "store_categories"("id", "tenantId");

-- CreateIndex
CREATE INDEX "store_products_tenantId_categoryId_idx" ON "store_products"("tenantId", "categoryId");

-- CreateIndex
CREATE INDEX "store_products_tenantId_name_idx" ON "store_products"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "store_products_id_tenantId_key" ON "store_products"("id", "tenantId");

-- CreateIndex
CREATE INDEX "store_product_sections_tenantId_productId_idx" ON "store_product_sections"("tenantId", "productId");

-- CreateIndex
CREATE INDEX "store_product_sections_tenantId_sectionId_idx" ON "store_product_sections"("tenantId", "sectionId");

-- CreateIndex
CREATE UNIQUE INDEX "store_product_sections_tenantId_productId_sectionId_key" ON "store_product_sections"("tenantId", "productId", "sectionId");

-- CreateIndex
CREATE UNIQUE INDEX "store_product_sections_id_tenantId_key" ON "store_product_sections"("id", "tenantId");

-- CreateIndex
CREATE INDEX "store_kits_tenantId_idx" ON "store_kits"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "store_kits_id_tenantId_key" ON "store_kits"("id", "tenantId");

-- CreateIndex
CREATE INDEX "store_kit_items_tenantId_kitId_idx" ON "store_kit_items"("tenantId", "kitId");

-- CreateIndex
CREATE UNIQUE INDEX "store_kit_items_id_tenantId_key" ON "store_kit_items"("id", "tenantId");

-- CreateIndex
CREATE INDEX "store_kit_sections_tenantId_kitId_idx" ON "store_kit_sections"("tenantId", "kitId");

-- CreateIndex
CREATE INDEX "store_kit_sections_tenantId_sectionId_idx" ON "store_kit_sections"("tenantId", "sectionId");

-- CreateIndex
CREATE UNIQUE INDEX "store_kit_sections_tenantId_kitId_sectionId_key" ON "store_kit_sections"("tenantId", "kitId", "sectionId");

-- CreateIndex
CREATE UNIQUE INDEX "store_kit_sections_id_tenantId_key" ON "store_kit_sections"("id", "tenantId");

-- CreateIndex
CREATE INDEX "store_orders_tenantId_enrollmentId_idx" ON "store_orders"("tenantId", "enrollmentId");

-- CreateIndex
CREATE INDEX "store_orders_tenantId_academicYearId_idx" ON "store_orders"("tenantId", "academicYearId");

-- CreateIndex
CREATE UNIQUE INDEX "store_orders_id_tenantId_key" ON "store_orders"("id", "tenantId");

-- CreateIndex
CREATE INDEX "store_order_items_tenantId_orderId_idx" ON "store_order_items"("tenantId", "orderId");

-- CreateIndex
CREATE UNIQUE INDEX "store_order_items_id_tenantId_key" ON "store_order_items"("id", "tenantId");

-- CreateIndex
CREATE INDEX "store_pending_items_tenantId_orderItemId_idx" ON "store_pending_items"("tenantId", "orderItemId");

-- CreateIndex
CREATE INDEX "store_pending_items_tenantId_status_idx" ON "store_pending_items"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "store_pending_items_id_tenantId_key" ON "store_pending_items"("id", "tenantId");

-- CreateIndex
CREATE INDEX "store_dues_tenantId_orderId_idx" ON "store_dues"("tenantId", "orderId");

-- CreateIndex
CREATE INDEX "store_dues_tenantId_status_idx" ON "store_dues"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "store_dues_id_tenantId_key" ON "store_dues"("id", "tenantId");

-- CreateIndex
CREATE INDEX "store_due_payments_tenantId_dueId_idx" ON "store_due_payments"("tenantId", "dueId");

-- CreateIndex
CREATE UNIQUE INDEX "store_due_payments_id_tenantId_key" ON "store_due_payments"("id", "tenantId");

-- CreateIndex
CREATE INDEX "store_returns_tenantId_orderItemId_idx" ON "store_returns"("tenantId", "orderItemId");

-- CreateIndex
CREATE UNIQUE INDEX "store_returns_id_tenantId_key" ON "store_returns"("id", "tenantId");

-- CreateIndex
CREATE INDEX "salary_components_tenantId_idx" ON "salary_components"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "salary_components_tenantId_name_key" ON "salary_components"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "salary_components_id_tenantId_key" ON "salary_components"("id", "tenantId");

-- CreateIndex
CREATE INDEX "employee_compensations_tenantId_employeeId_idx" ON "employee_compensations"("tenantId", "employeeId");

-- CreateIndex
CREATE UNIQUE INDEX "employee_compensations_employeeId_tenantId_key" ON "employee_compensations"("employeeId", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "employee_compensations_id_tenantId_key" ON "employee_compensations"("id", "tenantId");

-- CreateIndex
CREATE INDEX "compensation_components_tenantId_compensationId_idx" ON "compensation_components"("tenantId", "compensationId");

-- CreateIndex
CREATE UNIQUE INDEX "compensation_components_tenantId_compensationId_salaryCompo_key" ON "compensation_components"("tenantId", "compensationId", "salaryComponentId");

-- CreateIndex
CREATE UNIQUE INDEX "compensation_components_id_tenantId_key" ON "compensation_components"("id", "tenantId");

-- CreateIndex
CREATE INDEX "compensation_history_tenantId_employeeId_idx" ON "compensation_history"("tenantId", "employeeId");

-- CreateIndex
CREATE INDEX "compensation_history_tenantId_changedAt_idx" ON "compensation_history"("tenantId", "changedAt");

-- CreateIndex
CREATE UNIQUE INDEX "compensation_history_id_tenantId_key" ON "compensation_history"("id", "tenantId");

-- CreateIndex
CREATE INDEX "payroll_batches_tenantId_month_year_idx" ON "payroll_batches"("tenantId", "month", "year");

-- CreateIndex
CREATE UNIQUE INDEX "payroll_batches_tenantId_month_year_key" ON "payroll_batches"("tenantId", "month", "year");

-- CreateIndex
CREATE UNIQUE INDEX "payroll_batches_id_tenantId_key" ON "payroll_batches"("id", "tenantId");

-- CreateIndex
CREATE INDEX "payroll_records_tenantId_batchId_idx" ON "payroll_records"("tenantId", "batchId");

-- CreateIndex
CREATE INDEX "payroll_records_tenantId_employeeId_idx" ON "payroll_records"("tenantId", "employeeId");

-- CreateIndex
CREATE UNIQUE INDEX "payroll_records_tenantId_batchId_employeeId_key" ON "payroll_records"("tenantId", "batchId", "employeeId");

-- CreateIndex
CREATE UNIQUE INDEX "payroll_records_id_tenantId_key" ON "payroll_records"("id", "tenantId");

-- CreateIndex
CREATE INDEX "payroll_adjustments_tenantId_recordId_idx" ON "payroll_adjustments"("tenantId", "recordId");

-- CreateIndex
CREATE UNIQUE INDEX "payroll_adjustments_id_tenantId_key" ON "payroll_adjustments"("id", "tenantId");

-- CreateIndex
CREATE INDEX "account_categories_tenantId_idx" ON "account_categories"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "account_categories_id_tenantId_key" ON "account_categories"("id", "tenantId");

-- CreateIndex
CREATE INDEX "account_transactions_tenantId_categoryId_idx" ON "account_transactions"("tenantId", "categoryId");

-- CreateIndex
CREATE INDEX "account_transactions_tenantId_transactionDate_idx" ON "account_transactions"("tenantId", "transactionDate");

-- CreateIndex
CREATE INDEX "account_transactions_tenantId_referenceType_referenceId_idx" ON "account_transactions"("tenantId", "referenceType", "referenceId");

-- CreateIndex
CREATE INDEX "account_transactions_tenantId_partyType_partyId_idx" ON "account_transactions"("tenantId", "partyType", "partyId");

-- CreateIndex
CREATE UNIQUE INDEX "account_transactions_id_tenantId_key" ON "account_transactions"("id", "tenantId");

-- CreateIndex
CREATE INDEX "visitor_purposes_tenantId_idx" ON "visitor_purposes"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "visitor_purposes_tenantId_name_key" ON "visitor_purposes"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "visitor_purposes_id_tenantId_key" ON "visitor_purposes"("id", "tenantId");

-- CreateIndex
CREATE INDEX "certificate_types_tenantId_idx" ON "certificate_types"("tenantId");

-- CreateIndex
CREATE INDEX "certificate_types_tenantId_isActive_idx" ON "certificate_types"("tenantId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "certificate_types_tenantId_name_key" ON "certificate_types"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "certificate_types_id_tenantId_key" ON "certificate_types"("id", "tenantId");

-- CreateIndex
CREATE INDEX "visitors_tenantId_visitorType_idx" ON "visitors"("tenantId", "visitorType");

-- CreateIndex
CREATE INDEX "visitors_tenantId_parentId_idx" ON "visitors"("tenantId", "parentId");

-- CreateIndex
CREATE INDEX "visitors_tenantId_purposeId_idx" ON "visitors"("tenantId", "purposeId");

-- CreateIndex
CREATE INDEX "visitors_tenantId_pointOfContactId_idx" ON "visitors"("tenantId", "pointOfContactId");

-- CreateIndex
CREATE INDEX "visitors_tenantId_approvalStatus_idx" ON "visitors"("tenantId", "approvalStatus");

-- CreateIndex
CREATE INDEX "visitors_tenantId_status_idx" ON "visitors"("tenantId", "status");

-- CreateIndex
CREATE INDEX "visitors_tenantId_createdAt_idx" ON "visitors"("tenantId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "visitors_id_tenantId_key" ON "visitors"("id", "tenantId");

-- CreateIndex
CREATE INDEX "visitor_students_tenantId_visitorId_idx" ON "visitor_students"("tenantId", "visitorId");

-- CreateIndex
CREATE INDEX "visitor_students_tenantId_studentId_idx" ON "visitor_students"("tenantId", "studentId");

-- CreateIndex
CREATE UNIQUE INDEX "visitor_students_tenantId_visitorId_studentId_key" ON "visitor_students"("tenantId", "visitorId", "studentId");

-- CreateIndex
CREATE UNIQUE INDEX "visitor_students_id_tenantId_key" ON "visitor_students"("id", "tenantId");

-- CreateIndex
CREATE INDEX "visitor_notifications_tenantId_visitorId_idx" ON "visitor_notifications"("tenantId", "visitorId");

-- CreateIndex
CREATE INDEX "visitor_notifications_tenantId_sentToId_idx" ON "visitor_notifications"("tenantId", "sentToId");

-- CreateIndex
CREATE INDEX "visitor_notifications_tenantId_isRead_idx" ON "visitor_notifications"("tenantId", "isRead");

-- CreateIndex
CREATE UNIQUE INDEX "visitor_notifications_id_tenantId_key" ON "visitor_notifications"("id", "tenantId");

-- CreateIndex
CREATE INDEX "leave_categories_tenantId_idx" ON "leave_categories"("tenantId");

-- CreateIndex
CREATE INDEX "leave_categories_tenantId_applicantType_idx" ON "leave_categories"("tenantId", "applicantType");

-- CreateIndex
CREATE UNIQUE INDEX "leave_categories_tenantId_name_applicantType_key" ON "leave_categories"("tenantId", "name", "applicantType");

-- CreateIndex
CREATE UNIQUE INDEX "leave_categories_id_tenantId_key" ON "leave_categories"("id", "tenantId");

-- CreateIndex
CREATE INDEX "employee_leave_balances_tenantId_employeeId_idx" ON "employee_leave_balances"("tenantId", "employeeId");

-- CreateIndex
CREATE INDEX "employee_leave_balances_tenantId_leaveCategoryId_idx" ON "employee_leave_balances"("tenantId", "leaveCategoryId");

-- CreateIndex
CREATE INDEX "employee_leave_balances_tenantId_academicYearId_idx" ON "employee_leave_balances"("tenantId", "academicYearId");

-- CreateIndex
CREATE UNIQUE INDEX "employee_leave_balances_tenantId_employeeId_leaveCategoryId_key" ON "employee_leave_balances"("tenantId", "employeeId", "leaveCategoryId", "academicYearId");

-- CreateIndex
CREATE UNIQUE INDEX "employee_leave_balances_id_tenantId_key" ON "employee_leave_balances"("id", "tenantId");

-- CreateIndex
CREATE INDEX "leave_balance_transactions_tenantId_balanceId_idx" ON "leave_balance_transactions"("tenantId", "balanceId");

-- CreateIndex
CREATE INDEX "leave_balance_transactions_tenantId_createdAt_idx" ON "leave_balance_transactions"("tenantId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "leave_balance_transactions_id_tenantId_key" ON "leave_balance_transactions"("id", "tenantId");

-- CreateIndex
CREATE INDEX "leave_requests_tenantId_studentId_idx" ON "leave_requests"("tenantId", "studentId");

-- CreateIndex
CREATE INDEX "leave_requests_tenantId_employeeId_idx" ON "leave_requests"("tenantId", "employeeId");

-- CreateIndex
CREATE INDEX "leave_requests_tenantId_status_idx" ON "leave_requests"("tenantId", "status");

-- CreateIndex
CREATE INDEX "leave_requests_tenantId_leaveCategoryId_idx" ON "leave_requests"("tenantId", "leaveCategoryId");

-- CreateIndex
CREATE INDEX "leave_requests_tenantId_startDate_idx" ON "leave_requests"("tenantId", "startDate");

-- CreateIndex
CREATE INDEX "leave_requests_tenantId_endDate_idx" ON "leave_requests"("tenantId", "endDate");

-- CreateIndex
CREATE UNIQUE INDEX "leave_requests_id_tenantId_key" ON "leave_requests"("id", "tenantId");

-- CreateIndex
CREATE INDEX "leave_approvals_tenantId_leaveRequestId_idx" ON "leave_approvals"("tenantId", "leaveRequestId");

-- CreateIndex
CREATE INDEX "leave_approvals_tenantId_approverId_idx" ON "leave_approvals"("tenantId", "approverId");

-- CreateIndex
CREATE INDEX "leave_approvals_tenantId_status_idx" ON "leave_approvals"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "leave_approvals_id_tenantId_key" ON "leave_approvals"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "leave_approvals_tenantId_leaveRequestId_level_key" ON "leave_approvals"("tenantId", "leaveRequestId", "level");

-- CreateIndex
CREATE INDEX "leave_cancellations_tenantId_leaveRequestId_idx" ON "leave_cancellations"("tenantId", "leaveRequestId");

-- CreateIndex
CREATE INDEX "leave_cancellations_tenantId_status_idx" ON "leave_cancellations"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "leave_cancellations_id_tenantId_key" ON "leave_cancellations"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "leave_cancellations_tenantId_leaveRequestId_key" ON "leave_cancellations"("tenantId", "leaveRequestId");

-- CreateIndex
CREATE INDEX "leave_audit_logs_tenantId_leaveRequestId_idx" ON "leave_audit_logs"("tenantId", "leaveRequestId");

-- CreateIndex
CREATE INDEX "leave_audit_logs_tenantId_createdAt_idx" ON "leave_audit_logs"("tenantId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "leave_audit_logs_id_tenantId_key" ON "leave_audit_logs"("id", "tenantId");

-- CreateIndex
CREATE INDEX "leave_notifications_tenantId_leaveRequestId_idx" ON "leave_notifications"("tenantId", "leaveRequestId");

-- CreateIndex
CREATE INDEX "leave_notifications_tenantId_sentToId_idx" ON "leave_notifications"("tenantId", "sentToId");

-- CreateIndex
CREATE INDEX "leave_notifications_tenantId_isRead_idx" ON "leave_notifications"("tenantId", "isRead");

-- CreateIndex
CREATE UNIQUE INDEX "leave_notifications_id_tenantId_key" ON "leave_notifications"("id", "tenantId");

-- CreateIndex
CREATE INDEX "employee_leave_loss_of_pay_tenantId_employeeId_idx" ON "employee_leave_loss_of_pay"("tenantId", "employeeId");

-- CreateIndex
CREATE INDEX "employee_leave_loss_of_pay_tenantId_status_idx" ON "employee_leave_loss_of_pay"("tenantId", "status");

-- CreateIndex
CREATE INDEX "employee_leave_loss_of_pay_tenantId_payrollBatchId_idx" ON "employee_leave_loss_of_pay"("tenantId", "payrollBatchId");

-- CreateIndex
CREATE UNIQUE INDEX "employee_leave_loss_of_pay_id_tenantId_key" ON "employee_leave_loss_of_pay"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "employee_leave_loss_of_pay_tenantId_leaveRequestId_key" ON "employee_leave_loss_of_pay"("tenantId", "leaveRequestId");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_leave_configurations_tenantId_key" ON "tenant_leave_configurations"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_leave_configurations_id_tenantId_key" ON "tenant_leave_configurations"("id", "tenantId");

-- CreateIndex
CREATE INDEX "id_sequence_patterns_tenantId_idx" ON "id_sequence_patterns"("tenantId");

-- CreateIndex
CREATE INDEX "id_sequence_patterns_tenantId_entityType_idx" ON "id_sequence_patterns"("tenantId", "entityType");

-- CreateIndex
CREATE UNIQUE INDEX "id_sequence_patterns_tenantId_entityType_academicYearId_key" ON "id_sequence_patterns"("tenantId", "entityType", "academicYearId");

-- CreateIndex
CREATE UNIQUE INDEX "id_sequence_patterns_id_tenantId_key" ON "id_sequence_patterns"("id", "tenantId");

-- CreateIndex
CREATE INDEX "id_sequence_logs_tenantId_entityType_idx" ON "id_sequence_logs"("tenantId", "entityType");

-- CreateIndex
CREATE INDEX "id_sequence_logs_tenantId_entityId_idx" ON "id_sequence_logs"("tenantId", "entityId");

-- CreateIndex
CREATE INDEX "id_sequence_logs_tenantId_createdAt_idx" ON "id_sequence_logs"("tenantId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "id_sequence_logs_tenantId_generatedValue_key" ON "id_sequence_logs"("tenantId", "generatedValue");

-- CreateIndex
CREATE INDEX "zai_chats_tenantId_userId_idx" ON "zai_chats"("tenantId", "userId");

-- CreateIndex
CREATE INDEX "zai_chats_tenantId_updatedAt_idx" ON "zai_chats"("tenantId", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "zai_chats_id_tenantId_key" ON "zai_chats"("id", "tenantId");

-- CreateIndex
CREATE INDEX "zai_messages_chatId_createdAt_idx" ON "zai_messages"("chatId", "createdAt");

-- CreateIndex
CREATE INDEX "communications_tenantId_type_idx" ON "communications"("tenantId", "type");

-- CreateIndex
CREATE INDEX "communications_tenantId_status_idx" ON "communications"("tenantId", "status");

-- CreateIndex
CREATE INDEX "communications_tenantId_senderId_idx" ON "communications"("tenantId", "senderId");

-- CreateIndex
CREATE INDEX "communications_tenantId_createdAt_idx" ON "communications"("tenantId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "communications_id_tenantId_key" ON "communications"("id", "tenantId");

-- CreateIndex
CREATE INDEX "communication_recipients_tenantId_userId_idx" ON "communication_recipients"("tenantId", "userId");

-- CreateIndex
CREATE INDEX "communication_recipients_tenantId_deliveryStatus_idx" ON "communication_recipients"("tenantId", "deliveryStatus");

-- CreateIndex
CREATE UNIQUE INDEX "communication_recipients_id_tenantId_key" ON "communication_recipients"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "communication_recipients_tenantId_communicationId_userId_ch_key" ON "communication_recipients"("tenantId", "communicationId", "userId", "channel");

-- CreateIndex
CREATE INDEX "publications_tenantId_type_idx" ON "publications"("tenantId", "type");

-- CreateIndex
CREATE INDEX "publications_tenantId_status_idx" ON "publications"("tenantId", "status");

-- CreateIndex
CREATE INDEX "publications_tenantId_publishDate_idx" ON "publications"("tenantId", "publishDate");

-- CreateIndex
CREATE INDEX "publications_tenantId_expiryDate_idx" ON "publications"("tenantId", "expiryDate");

-- CreateIndex
CREATE UNIQUE INDEX "publications_id_tenantId_key" ON "publications"("id", "tenantId");

-- CreateIndex
CREATE INDEX "publication_revisions_tenantId_publicationId_idx" ON "publication_revisions"("tenantId", "publicationId");

-- CreateIndex
CREATE UNIQUE INDEX "publication_revisions_id_tenantId_key" ON "publication_revisions"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "publication_revisions_tenantId_publicationId_revision_key" ON "publication_revisions"("tenantId", "publicationId", "revision");

-- CreateIndex
CREATE UNIQUE INDEX "notification_templates_id_tenantId_key" ON "notification_templates"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "notification_templates_tenantId_name_key" ON "notification_templates"("tenantId", "name");

-- CreateIndex
CREATE INDEX "automation_rules_tenantId_sourceModule_idx" ON "automation_rules"("tenantId", "sourceModule");

-- CreateIndex
CREATE INDEX "automation_rules_tenantId_isEnabled_idx" ON "automation_rules"("tenantId", "isEnabled");

-- CreateIndex
CREATE UNIQUE INDEX "automation_rules_id_tenantId_key" ON "automation_rules"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "automation_rules_tenantId_sourceModule_event_key" ON "automation_rules"("tenantId", "sourceModule", "event");

-- CreateIndex
CREATE UNIQUE INDEX "channel_configurations_tenantId_channel_key" ON "channel_configurations"("tenantId", "channel");

-- CreateIndex
CREATE UNIQUE INDEX "channel_configurations_id_tenantId_key" ON "channel_configurations"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "platform_syllabi_name_key" ON "platform_syllabi"("name");

-- CreateIndex
CREATE INDEX "platform_syllabus_grades_syllabusId_idx" ON "platform_syllabus_grades"("syllabusId");

-- CreateIndex
CREATE UNIQUE INDEX "platform_syllabus_grades_syllabusId_name_key" ON "platform_syllabus_grades"("syllabusId", "name");

-- CreateIndex
CREATE INDEX "platform_syllabus_subjects_gradeId_idx" ON "platform_syllabus_subjects"("gradeId");

-- CreateIndex
CREATE UNIQUE INDEX "platform_syllabus_subjects_gradeId_name_key" ON "platform_syllabus_subjects"("gradeId", "name");

-- CreateIndex
CREATE INDEX "platform_syllabus_units_subjectId_idx" ON "platform_syllabus_units"("subjectId");

-- CreateIndex
CREATE INDEX "platform_syllabus_topics_unitId_idx" ON "platform_syllabus_topics"("unitId");

-- CreateIndex
CREATE INDEX "syllabus_plans_tenantId_academicYearId_idx" ON "syllabus_plans"("tenantId", "academicYearId");

-- CreateIndex
CREATE INDEX "syllabus_plans_tenantId_sectionSubjectId_idx" ON "syllabus_plans"("tenantId", "sectionSubjectId");

-- CreateIndex
CREATE INDEX "syllabus_plans_tenantId_status_idx" ON "syllabus_plans"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "syllabus_plans_tenantId_academicYearId_sectionSubjectId_key" ON "syllabus_plans"("tenantId", "academicYearId", "sectionSubjectId");

-- CreateIndex
CREATE UNIQUE INDEX "syllabus_plans_id_tenantId_key" ON "syllabus_plans"("id", "tenantId");

-- CreateIndex
CREATE INDEX "syllabus_units_tenantId_planId_idx" ON "syllabus_units"("tenantId", "planId");

-- CreateIndex
CREATE UNIQUE INDEX "syllabus_units_id_tenantId_key" ON "syllabus_units"("id", "tenantId");

-- CreateIndex
CREATE INDEX "syllabus_topics_tenantId_unitId_idx" ON "syllabus_topics"("tenantId", "unitId");

-- CreateIndex
CREATE INDEX "syllabus_topics_tenantId_status_idx" ON "syllabus_topics"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "syllabus_topics_id_tenantId_key" ON "syllabus_topics"("id", "tenantId");

-- CreateIndex
CREATE INDEX "syllabus_title_tags_tenantId_subjectId_kind_idx" ON "syllabus_title_tags"("tenantId", "subjectId", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "syllabus_title_tags_tenantId_subjectId_kind_labelNormalized_key" ON "syllabus_title_tags"("tenantId", "subjectId", "kind", "labelNormalized");

-- CreateIndex
CREATE UNIQUE INDEX "syllabus_title_tags_id_tenantId_key" ON "syllabus_title_tags"("id", "tenantId");

-- CreateIndex
CREATE INDEX "diary_entries_tenantId_sectionId_entryDate_idx" ON "diary_entries"("tenantId", "sectionId", "entryDate");

-- CreateIndex
CREATE INDEX "diary_entries_tenantId_academicYearId_entryDate_idx" ON "diary_entries"("tenantId", "academicYearId", "entryDate");

-- CreateIndex
CREATE INDEX "diary_entries_tenantId_status_idx" ON "diary_entries"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "diary_entries_id_tenantId_key" ON "diary_entries"("id", "tenantId");

-- CreateIndex
CREATE INDEX "diary_acknowledgments_tenantId_entryId_idx" ON "diary_acknowledgments"("tenantId", "entryId");

-- CreateIndex
CREATE INDEX "diary_acknowledgments_tenantId_enrollmentId_idx" ON "diary_acknowledgments"("tenantId", "enrollmentId");

-- CreateIndex
CREATE UNIQUE INDEX "diary_acknowledgments_tenantId_entryId_enrollmentId_key" ON "diary_acknowledgments"("tenantId", "entryId", "enrollmentId");

-- CreateIndex
CREATE UNIQUE INDEX "diary_acknowledgments_id_tenantId_key" ON "diary_acknowledgments"("id", "tenantId");

-- CreateIndex
CREATE INDEX "diary_entry_units_tenantId_entryId_idx" ON "diary_entry_units"("tenantId", "entryId");

-- CreateIndex
CREATE UNIQUE INDEX "diary_entry_units_tenantId_entryId_unitId_key" ON "diary_entry_units"("tenantId", "entryId", "unitId");

-- CreateIndex
CREATE UNIQUE INDEX "diary_entry_units_id_tenantId_key" ON "diary_entry_units"("id", "tenantId");

-- CreateIndex
CREATE INDEX "diary_entry_topics_tenantId_entryId_idx" ON "diary_entry_topics"("tenantId", "entryId");

-- CreateIndex
CREATE UNIQUE INDEX "diary_entry_topics_tenantId_entryId_topicId_key" ON "diary_entry_topics"("tenantId", "entryId", "topicId");

-- CreateIndex
CREATE UNIQUE INDEX "diary_entry_topics_id_tenantId_key" ON "diary_entry_topics"("id", "tenantId");

-- CreateIndex
CREATE INDEX "subject_milestones_tenantId_academicYearId_sectionId_idx" ON "subject_milestones"("tenantId", "academicYearId", "sectionId");

-- CreateIndex
CREATE INDEX "subject_milestones_tenantId_subjectId_weekNumber_idx" ON "subject_milestones"("tenantId", "subjectId", "weekNumber");

-- CreateIndex
CREATE UNIQUE INDEX "subject_milestones_tenantId_academicYearId_sectionId_subjec_key" ON "subject_milestones"("tenantId", "academicYearId", "sectionId", "subjectId", "weekNumber");

-- CreateIndex
CREATE UNIQUE INDEX "subject_milestones_id_tenantId_key" ON "subject_milestones"("id", "tenantId");

-- CreateIndex
CREATE INDEX "subject_milestone_units_tenantId_milestoneId_idx" ON "subject_milestone_units"("tenantId", "milestoneId");

-- CreateIndex
CREATE UNIQUE INDEX "subject_milestone_units_tenantId_milestoneId_unitId_key" ON "subject_milestone_units"("tenantId", "milestoneId", "unitId");

-- CreateIndex
CREATE UNIQUE INDEX "subject_milestone_units_id_tenantId_key" ON "subject_milestone_units"("id", "tenantId");

-- CreateIndex
CREATE INDEX "subject_milestone_topics_tenantId_milestoneId_idx" ON "subject_milestone_topics"("tenantId", "milestoneId");

-- CreateIndex
CREATE UNIQUE INDEX "subject_milestone_topics_tenantId_milestoneId_topicId_key" ON "subject_milestone_topics"("tenantId", "milestoneId", "topicId");

-- CreateIndex
CREATE UNIQUE INDEX "subject_milestone_topics_id_tenantId_key" ON "subject_milestone_topics"("id", "tenantId");

-- CreateIndex
CREATE INDEX "walkthrough_requests_createdAt_idx" ON "walkthrough_requests"("createdAt");

-- CreateIndex
CREATE INDEX "walkthrough_requests_email_idx" ON "walkthrough_requests"("email");

-- AddForeignKey
ALTER TABLE "tenant_module_entitlements" ADD CONSTRAINT "tenant_module_entitlements_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roles" ADD CONSTRAINT "roles_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_roleId_tenantId_fkey" FOREIGN KEY ("roleId", "tenantId") REFERENCES "roles"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_roleId_tenantId_fkey" FOREIGN KEY ("roleId", "tenantId") REFERENCES "roles"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "groups" ADD CONSTRAINT "groups_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_groups" ADD CONSTRAINT "role_groups_roleId_tenantId_fkey" FOREIGN KEY ("roleId", "tenantId") REFERENCES "roles"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_groups" ADD CONSTRAINT "role_groups_groupId_tenantId_fkey" FOREIGN KEY ("groupId", "tenantId") REFERENCES "groups"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "courses" ADD CONSTRAINT "courses_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grades" ADD CONSTRAINT "grades_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grades" ADD CONSTRAINT "grades_courseId_tenantId_fkey" FOREIGN KEY ("courseId", "tenantId") REFERENCES "courses"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grades" ADD CONSTRAINT "grades_nextGradeId_fkey" FOREIGN KEY ("nextGradeId") REFERENCES "grades"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sections" ADD CONSTRAINT "sections_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sections" ADD CONSTRAINT "sections_gradeId_tenantId_fkey" FOREIGN KEY ("gradeId", "tenantId") REFERENCES "grades"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sections" ADD CONSTRAINT "sections_structureId_tenantId_fkey" FOREIGN KEY ("structureId", "tenantId") REFERENCES "timetable_structures"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sections" ADD CONSTRAINT "sections_roomId_tenantId_fkey" FOREIGN KEY ("roomId", "tenantId") REFERENCES "rooms"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sections" ADD CONSTRAINT "sections_sectionInChargeId_tenantId_fkey" FOREIGN KEY ("sectionInChargeId", "tenantId") REFERENCES "teachers"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subjects" ADD CONSTRAINT "subjects_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subjects" ADD CONSTRAINT "subjects_courseId_tenantId_fkey" FOREIGN KEY ("courseId", "tenantId") REFERENCES "courses"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "section_subjects" ADD CONSTRAINT "section_subjects_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "section_subjects" ADD CONSTRAINT "section_subjects_sectionId_tenantId_fkey" FOREIGN KEY ("sectionId", "tenantId") REFERENCES "sections"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "section_subjects" ADD CONSTRAINT "section_subjects_subjectId_tenantId_fkey" FOREIGN KEY ("subjectId", "tenantId") REFERENCES "subjects"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academic_years" ADD CONSTRAINT "academic_years_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_studentId_tenantId_fkey" FOREIGN KEY ("studentId", "tenantId") REFERENCES "students"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_academicYearId_tenantId_fkey" FOREIGN KEY ("academicYearId", "tenantId") REFERENCES "academic_years"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_gradeId_tenantId_fkey" FOREIGN KEY ("gradeId", "tenantId") REFERENCES "grades"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_sectionId_tenantId_fkey" FOREIGN KEY ("sectionId", "tenantId") REFERENCES "sections"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_enrollment_electives" ADD CONSTRAINT "student_enrollment_electives_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_enrollment_electives" ADD CONSTRAINT "student_enrollment_electives_enrollmentId_tenantId_fkey" FOREIGN KEY ("enrollmentId", "tenantId") REFERENCES "student_enrollments"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_enrollment_electives" ADD CONSTRAINT "student_enrollment_electives_sectionSubjectId_tenantId_fkey" FOREIGN KEY ("sectionSubjectId", "tenantId") REFERENCES "section_subjects"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teachers" ADD CONSTRAINT "teachers_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teachers" ADD CONSTRAINT "teachers_userId_tenantId_fkey" FOREIGN KEY ("userId", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_qualifications" ADD CONSTRAINT "teacher_qualifications_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_qualifications" ADD CONSTRAINT "teacher_qualifications_teacherId_tenantId_fkey" FOREIGN KEY ("teacherId", "tenantId") REFERENCES "teachers"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_employment_history" ADD CONSTRAINT "teacher_employment_history_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_employment_history" ADD CONSTRAINT "teacher_employment_history_teacherId_tenantId_fkey" FOREIGN KEY ("teacherId", "tenantId") REFERENCES "teachers"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_assignments" ADD CONSTRAINT "teacher_assignments_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_assignments" ADD CONSTRAINT "teacher_assignments_academicYearId_tenantId_fkey" FOREIGN KEY ("academicYearId", "tenantId") REFERENCES "academic_years"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_assignments" ADD CONSTRAINT "teacher_assignments_teacherId_tenantId_fkey" FOREIGN KEY ("teacherId", "tenantId") REFERENCES "teachers"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_assignments" ADD CONSTRAINT "teacher_assignments_sectionSubjectId_tenantId_fkey" FOREIGN KEY ("sectionSubjectId", "tenantId") REFERENCES "section_subjects"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_capabilities" ADD CONSTRAINT "teacher_capabilities_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_capabilities" ADD CONSTRAINT "teacher_capabilities_teacherId_tenantId_fkey" FOREIGN KEY ("teacherId", "tenantId") REFERENCES "teachers"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_capabilities" ADD CONSTRAINT "teacher_capabilities_subjectId_tenantId_fkey" FOREIGN KEY ("subjectId", "tenantId") REFERENCES "subjects"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_capabilities" ADD CONSTRAINT "teacher_capabilities_courseId_tenantId_fkey" FOREIGN KEY ("courseId", "tenantId") REFERENCES "courses"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_capabilities" ADD CONSTRAINT "teacher_capabilities_gradeId_tenantId_fkey" FOREIGN KEY ("gradeId", "tenantId") REFERENCES "grades"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_capabilities" ADD CONSTRAINT "teacher_capabilities_sectionId_tenantId_fkey" FOREIGN KEY ("sectionId", "tenantId") REFERENCES "sections"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_availability" ADD CONSTRAINT "teacher_availability_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_availability" ADD CONSTRAINT "teacher_availability_teacherId_tenantId_fkey" FOREIGN KEY ("teacherId", "tenantId") REFERENCES "teachers"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_structures" ADD CONSTRAINT "timetable_structures_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_periods" ADD CONSTRAINT "timetable_periods_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_periods" ADD CONSTRAINT "timetable_periods_structureId_tenantId_fkey" FOREIGN KEY ("structureId", "tenantId") REFERENCES "timetable_structures"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_academicYearId_tenantId_fkey" FOREIGN KEY ("academicYearId", "tenantId") REFERENCES "academic_years"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_periodId_tenantId_fkey" FOREIGN KEY ("periodId", "tenantId") REFERENCES "timetable_periods"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_sectionSubjectId_tenantId_fkey" FOREIGN KEY ("sectionSubjectId", "tenantId") REFERENCES "section_subjects"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_teacherAssignmentId_tenantId_fkey" FOREIGN KEY ("teacherAssignmentId", "tenantId") REFERENCES "teacher_assignments"("id", "tenantId") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "buildings" ADD CONSTRAINT "buildings_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "floors" ADD CONSTRAINT "floors_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "floors" ADD CONSTRAINT "floors_buildingId_tenantId_fkey" FOREIGN KEY ("buildingId", "tenantId") REFERENCES "buildings"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rooms" ADD CONSTRAINT "rooms_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rooms" ADD CONSTRAINT "rooms_floorId_tenantId_fkey" FOREIGN KEY ("floorId", "tenantId") REFERENCES "floors"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hostel_blocks" ADD CONSTRAINT "hostel_blocks_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hostel_floors" ADD CONSTRAINT "hostel_floors_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hostel_floors" ADD CONSTRAINT "hostel_floors_blockId_tenantId_fkey" FOREIGN KEY ("blockId", "tenantId") REFERENCES "hostel_blocks"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hostel_room_types" ADD CONSTRAINT "hostel_room_types_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hostel_rooms" ADD CONSTRAINT "hostel_rooms_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hostel_rooms" ADD CONSTRAINT "hostel_rooms_floorId_tenantId_fkey" FOREIGN KEY ("floorId", "tenantId") REFERENCES "hostel_floors"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hostel_rooms" ADD CONSTRAINT "hostel_rooms_roomTypeId_tenantId_fkey" FOREIGN KEY ("roomTypeId", "tenantId") REFERENCES "hostel_room_types"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hostel_sections" ADD CONSTRAINT "hostel_sections_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hostel_sections" ADD CONSTRAINT "hostel_sections_sectionId_tenantId_fkey" FOREIGN KEY ("sectionId", "tenantId") REFERENCES "sections"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hostel_section_rooms" ADD CONSTRAINT "hostel_section_rooms_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hostel_section_rooms" ADD CONSTRAINT "hostel_section_rooms_sectionId_tenantId_fkey" FOREIGN KEY ("sectionId", "tenantId") REFERENCES "hostel_sections"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hostel_section_rooms" ADD CONSTRAINT "hostel_section_rooms_roomId_tenantId_fkey" FOREIGN KEY ("roomId", "tenantId") REFERENCES "hostel_rooms"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hostel_staff_assignments" ADD CONSTRAINT "hostel_staff_assignments_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hostel_staff_assignments" ADD CONSTRAINT "hostel_staff_assignments_blockId_tenantId_fkey" FOREIGN KEY ("blockId", "tenantId") REFERENCES "hostel_blocks"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hostel_staff_assignments" ADD CONSTRAINT "hostel_staff_assignments_teacherId_tenantId_fkey" FOREIGN KEY ("teacherId", "tenantId") REFERENCES "teachers"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_hostel_allocations" ADD CONSTRAINT "student_hostel_allocations_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_hostel_allocations" ADD CONSTRAINT "student_hostel_allocations_enrollmentId_tenantId_fkey" FOREIGN KEY ("enrollmentId", "tenantId") REFERENCES "student_enrollments"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_hostel_allocations" ADD CONSTRAINT "student_hostel_allocations_roomId_tenantId_fkey" FOREIGN KEY ("roomId", "tenantId") REFERENCES "hostel_rooms"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_hostel_allocations" ADD CONSTRAINT "student_hostel_allocations_sectionId_tenantId_fkey" FOREIGN KEY ("sectionId", "tenantId") REFERENCES "hostel_sections"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_hostel_allocations" ADD CONSTRAINT "student_hostel_allocations_academicYearId_tenantId_fkey" FOREIGN KEY ("academicYearId", "tenantId") REFERENCES "academic_years"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_categories" ADD CONSTRAINT "vehicle_categories_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_categoryId_tenantId_fkey" FOREIGN KEY ("categoryId", "tenantId") REFERENCES "vehicle_categories"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_driver_assignments" ADD CONSTRAINT "vehicle_driver_assignments_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_driver_assignments" ADD CONSTRAINT "vehicle_driver_assignments_vehicleId_tenantId_fkey" FOREIGN KEY ("vehicleId", "tenantId") REFERENCES "vehicles"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_driver_assignments" ADD CONSTRAINT "vehicle_driver_assignments_driverId_tenantId_fkey" FOREIGN KEY ("driverId", "tenantId") REFERENCES "teachers"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pickup_areas" ADD CONSTRAINT "pickup_areas_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pickup_points" ADD CONSTRAINT "pickup_points_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pickup_points" ADD CONSTRAINT "pickup_points_areaId_tenantId_fkey" FOREIGN KEY ("areaId", "tenantId") REFERENCES "pickup_areas"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_transport_assignments" ADD CONSTRAINT "student_transport_assignments_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_transport_assignments" ADD CONSTRAINT "student_transport_assignments_enrollmentId_tenantId_fkey" FOREIGN KEY ("enrollmentId", "tenantId") REFERENCES "student_enrollments"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_transport_assignments" ADD CONSTRAINT "student_transport_assignments_pickupPointId_tenantId_fkey" FOREIGN KEY ("pickupPointId", "tenantId") REFERENCES "pickup_points"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_transport_assignments" ADD CONSTRAINT "student_transport_assignments_vehicleId_tenantId_fkey" FOREIGN KEY ("vehicleId", "tenantId") REFERENCES "vehicles"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_transport_assignments" ADD CONSTRAINT "student_transport_assignments_categoryId_tenantId_fkey" FOREIGN KEY ("categoryId", "tenantId") REFERENCES "vehicle_categories"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transport_routes" ADD CONSTRAINT "transport_routes_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transport_routes" ADD CONSTRAINT "transport_routes_startPickupPointId_tenantId_fkey" FOREIGN KEY ("startPickupPointId", "tenantId") REFERENCES "pickup_points"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transport_route_stops" ADD CONSTRAINT "transport_route_stops_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transport_route_stops" ADD CONSTRAINT "transport_route_stops_routeId_tenantId_fkey" FOREIGN KEY ("routeId", "tenantId") REFERENCES "transport_routes"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transport_route_stops" ADD CONSTRAINT "transport_route_stops_pickupPointId_tenantId_fkey" FOREIGN KEY ("pickupPointId", "tenantId") REFERENCES "pickup_points"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transport_route_vehicles" ADD CONSTRAINT "transport_route_vehicles_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transport_route_vehicles" ADD CONSTRAINT "transport_route_vehicles_routeId_tenantId_fkey" FOREIGN KEY ("routeId", "tenantId") REFERENCES "transport_routes"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transport_route_vehicles" ADD CONSTRAINT "transport_route_vehicles_vehicleId_tenantId_fkey" FOREIGN KEY ("vehicleId", "tenantId") REFERENCES "vehicles"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transport_trips" ADD CONSTRAINT "transport_trips_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transport_trips" ADD CONSTRAINT "transport_trips_vehicleId_tenantId_fkey" FOREIGN KEY ("vehicleId", "tenantId") REFERENCES "vehicles"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transport_trips" ADD CONSTRAINT "transport_trips_routeId_tenantId_fkey" FOREIGN KEY ("routeId", "tenantId") REFERENCES "transport_routes"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transport_trips" ADD CONSTRAINT "transport_trips_driverId_tenantId_fkey" FOREIGN KEY ("driverId", "tenantId") REFERENCES "teachers"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_types" ADD CONSTRAINT "attendance_types_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_academicYearId_tenantId_fkey" FOREIGN KEY ("academicYearId", "tenantId") REFERENCES "academic_years"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_sectionId_tenantId_fkey" FOREIGN KEY ("sectionId", "tenantId") REFERENCES "sections"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_attendanceTypeId_tenantId_fkey" FOREIGN KEY ("attendanceTypeId", "tenantId") REFERENCES "attendance_types"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_takenById_tenantId_fkey" FOREIGN KEY ("takenById", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_periodId_tenantId_fkey" FOREIGN KEY ("periodId", "tenantId") REFERENCES "timetable_periods"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_sectionSubjectId_tenantId_fkey" FOREIGN KEY ("sectionSubjectId", "tenantId") REFERENCES "section_subjects"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_examScheduleId_tenantId_fkey" FOREIGN KEY ("examScheduleId", "tenantId") REFERENCES "exam_schedules"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_marks" ADD CONSTRAINT "attendance_marks_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_marks" ADD CONSTRAINT "attendance_marks_sessionId_tenantId_fkey" FOREIGN KEY ("sessionId", "tenantId") REFERENCES "attendance_sessions"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_marks" ADD CONSTRAINT "attendance_marks_enrollmentId_tenantId_fkey" FOREIGN KEY ("enrollmentId", "tenantId") REFERENCES "student_enrollments"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_attendance" ADD CONSTRAINT "staff_attendance_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_attendance" ADD CONSTRAINT "staff_attendance_teacherId_tenantId_fkey" FOREIGN KEY ("teacherId", "tenantId") REFERENCES "teachers"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_attendance_sessions" ADD CONSTRAINT "staff_attendance_sessions_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_attendance_sessions" ADD CONSTRAINT "staff_attendance_sessions_attendanceId_tenantId_fkey" FOREIGN KEY ("attendanceId", "tenantId") REFERENCES "staff_attendance"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parents" ADD CONSTRAINT "parents_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parents" ADD CONSTRAINT "parents_userId_tenantId_fkey" FOREIGN KEY ("userId", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_parents" ADD CONSTRAINT "student_parents_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_parents" ADD CONSTRAINT "student_parents_studentId_tenantId_fkey" FOREIGN KEY ("studentId", "tenantId") REFERENCES "students"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_parents" ADD CONSTRAINT "student_parents_parentId_tenantId_fkey" FOREIGN KEY ("parentId", "tenantId") REFERENCES "parents"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exams" ADD CONSTRAINT "exams_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exams" ADD CONSTRAINT "exams_academicYearId_tenantId_fkey" FOREIGN KEY ("academicYearId", "tenantId") REFERENCES "academic_years"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exams" ADD CONSTRAINT "exams_gradingScaleId_tenantId_fkey" FOREIGN KEY ("gradingScaleId", "tenantId") REFERENCES "grading_scales"("id", "tenantId") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_target_grades" ADD CONSTRAINT "exam_target_grades_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_target_grades" ADD CONSTRAINT "exam_target_grades_examId_tenantId_fkey" FOREIGN KEY ("examId", "tenantId") REFERENCES "exams"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_target_grades" ADD CONSTRAINT "exam_target_grades_gradeId_tenantId_fkey" FOREIGN KEY ("gradeId", "tenantId") REFERENCES "grades"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_target_sections" ADD CONSTRAINT "exam_target_sections_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_target_sections" ADD CONSTRAINT "exam_target_sections_examId_tenantId_fkey" FOREIGN KEY ("examId", "tenantId") REFERENCES "exams"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_target_sections" ADD CONSTRAINT "exam_target_sections_sectionId_tenantId_fkey" FOREIGN KEY ("sectionId", "tenantId") REFERENCES "sections"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_schedules" ADD CONSTRAINT "exam_schedules_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_schedules" ADD CONSTRAINT "exam_schedules_examId_tenantId_fkey" FOREIGN KEY ("examId", "tenantId") REFERENCES "exams"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_schedules" ADD CONSTRAINT "exam_schedules_sectionId_tenantId_fkey" FOREIGN KEY ("sectionId", "tenantId") REFERENCES "sections"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_schedule_papers" ADD CONSTRAINT "exam_schedule_papers_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_schedule_papers" ADD CONSTRAINT "exam_schedule_papers_scheduleId_tenantId_fkey" FOREIGN KEY ("scheduleId", "tenantId") REFERENCES "exam_schedules"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_schedule_papers" ADD CONSTRAINT "exam_schedule_papers_sectionSubjectId_tenantId_fkey" FOREIGN KEY ("sectionSubjectId", "tenantId") REFERENCES "section_subjects"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_schedule_papers" ADD CONSTRAINT "exam_schedule_papers_inChargeId_tenantId_fkey" FOREIGN KEY ("inChargeId", "tenantId") REFERENCES "teachers"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_marks" ADD CONSTRAINT "exam_marks_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_marks" ADD CONSTRAINT "exam_marks_examPaperId_tenantId_fkey" FOREIGN KEY ("examPaperId", "tenantId") REFERENCES "exam_schedule_papers"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_marks" ADD CONSTRAINT "exam_marks_enrollmentId_tenantId_fkey" FOREIGN KEY ("enrollmentId", "tenantId") REFERENCES "student_enrollments"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grading_scales" ADD CONSTRAINT "grading_scales_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grading_bands" ADD CONSTRAINT "grading_bands_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grading_bands" ADD CONSTRAINT "grading_bands_scaleId_tenantId_fkey" FOREIGN KEY ("scaleId", "tenantId") REFERENCES "grading_scales"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "holiday_categories" ADD CONSTRAINT "holiday_categories_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "holidays" ADD CONSTRAINT "holidays_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "holidays" ADD CONSTRAINT "holidays_academicYearId_tenantId_fkey" FOREIGN KEY ("academicYearId", "tenantId") REFERENCES "academic_years"("id", "tenantId") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "holidays" ADD CONSTRAINT "holidays_categoryId_tenantId_fkey" FOREIGN KEY ("categoryId", "tenantId") REFERENCES "holiday_categories"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_holiday_rules" ADD CONSTRAINT "tenant_holiday_rules_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_holiday_rules" ADD CONSTRAINT "tenant_holiday_rules_academicYearId_tenantId_fkey" FOREIGN KEY ("academicYearId", "tenantId") REFERENCES "academic_years"("id", "tenantId") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "students" ADD CONSTRAINT "students_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "students" ADD CONSTRAINT "students_gradeId_tenantId_fkey" FOREIGN KEY ("gradeId", "tenantId") REFERENCES "grades"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "students" ADD CONSTRAINT "students_sectionId_tenantId_fkey" FOREIGN KEY ("sectionId", "tenantId") REFERENCES "sections"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "uploads" ADD CONSTRAINT "uploads_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_heads" ADD CONSTRAINT "fee_heads_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_heads" ADD CONSTRAINT "fee_heads_hostelRoomTypeId_tenantId_fkey" FOREIGN KEY ("hostelRoomTypeId", "tenantId") REFERENCES "hostel_room_types"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "section_fees" ADD CONSTRAINT "section_fees_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "section_fees" ADD CONSTRAINT "section_fees_sectionId_tenantId_fkey" FOREIGN KEY ("sectionId", "tenantId") REFERENCES "sections"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "section_fees" ADD CONSTRAINT "section_fees_academicYearId_tenantId_fkey" FOREIGN KEY ("academicYearId", "tenantId") REFERENCES "academic_years"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "section_fee_heads" ADD CONSTRAINT "section_fee_heads_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "section_fee_heads" ADD CONSTRAINT "section_fee_heads_sectionFeeId_tenantId_fkey" FOREIGN KEY ("sectionFeeId", "tenantId") REFERENCES "section_fees"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "section_fee_heads" ADD CONSTRAINT "section_fee_heads_feeHeadId_tenantId_fkey" FOREIGN KEY ("feeHeadId", "tenantId") REFERENCES "fee_heads"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_terms" ADD CONSTRAINT "fee_terms_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_terms" ADD CONSTRAINT "fee_terms_sectionFeeId_tenantId_fkey" FOREIGN KEY ("sectionFeeId", "tenantId") REFERENCES "section_fees"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_fees" ADD CONSTRAINT "student_fees_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_fees" ADD CONSTRAINT "student_fees_enrollmentId_tenantId_fkey" FOREIGN KEY ("enrollmentId", "tenantId") REFERENCES "student_enrollments"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_fee_heads" ADD CONSTRAINT "student_fee_heads_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_fee_heads" ADD CONSTRAINT "student_fee_heads_studentFeeId_tenantId_fkey" FOREIGN KEY ("studentFeeId", "tenantId") REFERENCES "student_fees"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_fee_heads" ADD CONSTRAINT "student_fee_heads_feeHeadId_tenantId_fkey" FOREIGN KEY ("feeHeadId", "tenantId") REFERENCES "fee_heads"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_payments" ADD CONSTRAINT "fee_payments_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_payments" ADD CONSTRAINT "fee_payments_studentFeeId_tenantId_fkey" FOREIGN KEY ("studentFeeId", "tenantId") REFERENCES "student_fees"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_payments" ADD CONSTRAINT "fee_payments_termId_tenantId_fkey" FOREIGN KEY ("termId", "tenantId") REFERENCES "fee_terms"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_payments" ADD CONSTRAINT "fee_payments_feeHeadId_tenantId_fkey" FOREIGN KEY ("feeHeadId", "tenantId") REFERENCES "fee_heads"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_payments" ADD CONSTRAINT "fee_payments_collectedById_tenantId_fkey" FOREIGN KEY ("collectedById", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_refunds" ADD CONSTRAINT "fee_refunds_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_refunds" ADD CONSTRAINT "fee_refunds_paymentId_tenantId_fkey" FOREIGN KEY ("paymentId", "tenantId") REFERENCES "fee_payments"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_refunds" ADD CONSTRAINT "fee_refunds_processedById_tenantId_fkey" FOREIGN KEY ("processedById", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_categories" ADD CONSTRAINT "store_categories_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_products" ADD CONSTRAINT "store_products_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_products" ADD CONSTRAINT "store_products_categoryId_tenantId_fkey" FOREIGN KEY ("categoryId", "tenantId") REFERENCES "store_categories"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_product_sections" ADD CONSTRAINT "store_product_sections_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_product_sections" ADD CONSTRAINT "store_product_sections_productId_tenantId_fkey" FOREIGN KEY ("productId", "tenantId") REFERENCES "store_products"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_product_sections" ADD CONSTRAINT "store_product_sections_sectionId_tenantId_fkey" FOREIGN KEY ("sectionId", "tenantId") REFERENCES "sections"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_kits" ADD CONSTRAINT "store_kits_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_kit_items" ADD CONSTRAINT "store_kit_items_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_kit_items" ADD CONSTRAINT "store_kit_items_kitId_tenantId_fkey" FOREIGN KEY ("kitId", "tenantId") REFERENCES "store_kits"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_kit_items" ADD CONSTRAINT "store_kit_items_productId_tenantId_fkey" FOREIGN KEY ("productId", "tenantId") REFERENCES "store_products"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_kit_sections" ADD CONSTRAINT "store_kit_sections_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_kit_sections" ADD CONSTRAINT "store_kit_sections_kitId_tenantId_fkey" FOREIGN KEY ("kitId", "tenantId") REFERENCES "store_kits"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_kit_sections" ADD CONSTRAINT "store_kit_sections_sectionId_tenantId_fkey" FOREIGN KEY ("sectionId", "tenantId") REFERENCES "sections"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_orders" ADD CONSTRAINT "store_orders_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_orders" ADD CONSTRAINT "store_orders_enrollmentId_tenantId_fkey" FOREIGN KEY ("enrollmentId", "tenantId") REFERENCES "student_enrollments"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_orders" ADD CONSTRAINT "store_orders_academicYearId_tenantId_fkey" FOREIGN KEY ("academicYearId", "tenantId") REFERENCES "academic_years"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_orders" ADD CONSTRAINT "store_orders_createdById_tenantId_fkey" FOREIGN KEY ("createdById", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_order_items" ADD CONSTRAINT "store_order_items_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_order_items" ADD CONSTRAINT "store_order_items_orderId_tenantId_fkey" FOREIGN KEY ("orderId", "tenantId") REFERENCES "store_orders"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_order_items" ADD CONSTRAINT "store_order_items_productId_tenantId_fkey" FOREIGN KEY ("productId", "tenantId") REFERENCES "store_products"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_order_items" ADD CONSTRAINT "store_order_items_kitId_tenantId_fkey" FOREIGN KEY ("kitId", "tenantId") REFERENCES "store_kits"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_pending_items" ADD CONSTRAINT "store_pending_items_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_pending_items" ADD CONSTRAINT "store_pending_items_orderItemId_tenantId_fkey" FOREIGN KEY ("orderItemId", "tenantId") REFERENCES "store_order_items"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_pending_items" ADD CONSTRAINT "store_pending_items_productId_tenantId_fkey" FOREIGN KEY ("productId", "tenantId") REFERENCES "store_products"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_pending_items" ADD CONSTRAINT "store_pending_items_createdById_tenantId_fkey" FOREIGN KEY ("createdById", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_dues" ADD CONSTRAINT "store_dues_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_dues" ADD CONSTRAINT "store_dues_orderId_tenantId_fkey" FOREIGN KEY ("orderId", "tenantId") REFERENCES "store_orders"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_dues" ADD CONSTRAINT "store_dues_enrollmentId_tenantId_fkey" FOREIGN KEY ("enrollmentId", "tenantId") REFERENCES "student_enrollments"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_dues" ADD CONSTRAINT "store_dues_createdById_tenantId_fkey" FOREIGN KEY ("createdById", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_dues" ADD CONSTRAINT "store_dues_updatedById_tenantId_fkey" FOREIGN KEY ("updatedById", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_due_payments" ADD CONSTRAINT "store_due_payments_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_due_payments" ADD CONSTRAINT "store_due_payments_dueId_tenantId_fkey" FOREIGN KEY ("dueId", "tenantId") REFERENCES "store_dues"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_due_payments" ADD CONSTRAINT "store_due_payments_createdById_tenantId_fkey" FOREIGN KEY ("createdById", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_returns" ADD CONSTRAINT "store_returns_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_returns" ADD CONSTRAINT "store_returns_orderItemId_tenantId_fkey" FOREIGN KEY ("orderItemId", "tenantId") REFERENCES "store_order_items"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_returns" ADD CONSTRAINT "store_returns_productId_tenantId_fkey" FOREIGN KEY ("productId", "tenantId") REFERENCES "store_products"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_returns" ADD CONSTRAINT "store_returns_createdById_tenantId_fkey" FOREIGN KEY ("createdById", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "salary_components" ADD CONSTRAINT "salary_components_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "salary_components" ADD CONSTRAINT "salary_components_createdById_tenantId_fkey" FOREIGN KEY ("createdById", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "salary_components" ADD CONSTRAINT "salary_components_updatedById_tenantId_fkey" FOREIGN KEY ("updatedById", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_compensations" ADD CONSTRAINT "employee_compensations_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_compensations" ADD CONSTRAINT "employee_compensations_employeeId_tenantId_fkey" FOREIGN KEY ("employeeId", "tenantId") REFERENCES "teachers"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_compensations" ADD CONSTRAINT "employee_compensations_createdById_tenantId_fkey" FOREIGN KEY ("createdById", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_compensations" ADD CONSTRAINT "employee_compensations_updatedById_tenantId_fkey" FOREIGN KEY ("updatedById", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compensation_components" ADD CONSTRAINT "compensation_components_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compensation_components" ADD CONSTRAINT "compensation_components_compensationId_tenantId_fkey" FOREIGN KEY ("compensationId", "tenantId") REFERENCES "employee_compensations"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compensation_components" ADD CONSTRAINT "compensation_components_salaryComponentId_tenantId_fkey" FOREIGN KEY ("salaryComponentId", "tenantId") REFERENCES "salary_components"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compensation_history" ADD CONSTRAINT "compensation_history_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compensation_history" ADD CONSTRAINT "compensation_history_employeeId_tenantId_fkey" FOREIGN KEY ("employeeId", "tenantId") REFERENCES "teachers"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compensation_history" ADD CONSTRAINT "compensation_history_compensationId_tenantId_fkey" FOREIGN KEY ("compensationId", "tenantId") REFERENCES "employee_compensations"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compensation_history" ADD CONSTRAINT "compensation_history_changedById_tenantId_fkey" FOREIGN KEY ("changedById", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_batches" ADD CONSTRAINT "payroll_batches_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_batches" ADD CONSTRAINT "payroll_batches_createdById_tenantId_fkey" FOREIGN KEY ("createdById", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_batches" ADD CONSTRAINT "payroll_batches_processedById_tenantId_fkey" FOREIGN KEY ("processedById", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_records" ADD CONSTRAINT "payroll_records_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_records" ADD CONSTRAINT "payroll_records_batchId_tenantId_fkey" FOREIGN KEY ("batchId", "tenantId") REFERENCES "payroll_batches"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_records" ADD CONSTRAINT "payroll_records_employeeId_tenantId_fkey" FOREIGN KEY ("employeeId", "tenantId") REFERENCES "teachers"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_records" ADD CONSTRAINT "payroll_records_createdById_tenantId_fkey" FOREIGN KEY ("createdById", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_adjustments" ADD CONSTRAINT "payroll_adjustments_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_adjustments" ADD CONSTRAINT "payroll_adjustments_recordId_tenantId_fkey" FOREIGN KEY ("recordId", "tenantId") REFERENCES "payroll_records"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_adjustments" ADD CONSTRAINT "payroll_adjustments_createdById_tenantId_fkey" FOREIGN KEY ("createdById", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_categories" ADD CONSTRAINT "account_categories_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_transactions" ADD CONSTRAINT "account_transactions_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_transactions" ADD CONSTRAINT "account_transactions_categoryId_tenantId_fkey" FOREIGN KEY ("categoryId", "tenantId") REFERENCES "account_categories"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_transactions" ADD CONSTRAINT "account_transactions_createdById_tenantId_fkey" FOREIGN KEY ("createdById", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_transactions" ADD CONSTRAINT "account_transactions_voidedById_tenantId_fkey" FOREIGN KEY ("voidedById", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visitor_purposes" ADD CONSTRAINT "visitor_purposes_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificate_types" ADD CONSTRAINT "certificate_types_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visitors" ADD CONSTRAINT "visitors_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visitors" ADD CONSTRAINT "visitors_parentId_tenantId_fkey" FOREIGN KEY ("parentId", "tenantId") REFERENCES "parents"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visitors" ADD CONSTRAINT "visitors_purposeId_tenantId_fkey" FOREIGN KEY ("purposeId", "tenantId") REFERENCES "visitor_purposes"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visitors" ADD CONSTRAINT "visitors_pointOfContactId_tenantId_fkey" FOREIGN KEY ("pointOfContactId", "tenantId") REFERENCES "teachers"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visitors" ADD CONSTRAINT "visitors_approvedById_tenantId_fkey" FOREIGN KEY ("approvedById", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visitors" ADD CONSTRAINT "visitors_createdById_tenantId_fkey" FOREIGN KEY ("createdById", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visitor_students" ADD CONSTRAINT "visitor_students_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visitor_students" ADD CONSTRAINT "visitor_students_visitorId_tenantId_fkey" FOREIGN KEY ("visitorId", "tenantId") REFERENCES "visitors"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visitor_students" ADD CONSTRAINT "visitor_students_studentId_tenantId_fkey" FOREIGN KEY ("studentId", "tenantId") REFERENCES "students"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visitor_notifications" ADD CONSTRAINT "visitor_notifications_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visitor_notifications" ADD CONSTRAINT "visitor_notifications_visitorId_tenantId_fkey" FOREIGN KEY ("visitorId", "tenantId") REFERENCES "visitors"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visitor_notifications" ADD CONSTRAINT "visitor_notifications_sentToId_tenantId_fkey" FOREIGN KEY ("sentToId", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_categories" ADD CONSTRAINT "leave_categories_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_leave_balances" ADD CONSTRAINT "employee_leave_balances_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_leave_balances" ADD CONSTRAINT "employee_leave_balances_employeeId_tenantId_fkey" FOREIGN KEY ("employeeId", "tenantId") REFERENCES "teachers"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_leave_balances" ADD CONSTRAINT "employee_leave_balances_leaveCategoryId_tenantId_fkey" FOREIGN KEY ("leaveCategoryId", "tenantId") REFERENCES "leave_categories"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_leave_balances" ADD CONSTRAINT "employee_leave_balances_academicYearId_tenantId_fkey" FOREIGN KEY ("academicYearId", "tenantId") REFERENCES "academic_years"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_balance_transactions" ADD CONSTRAINT "leave_balance_transactions_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_balance_transactions" ADD CONSTRAINT "leave_balance_transactions_balanceId_tenantId_fkey" FOREIGN KEY ("balanceId", "tenantId") REFERENCES "employee_leave_balances"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_leaveCategoryId_tenantId_fkey" FOREIGN KEY ("leaveCategoryId", "tenantId") REFERENCES "leave_categories"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_studentId_tenantId_fkey" FOREIGN KEY ("studentId", "tenantId") REFERENCES "students"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_enrollmentId_tenantId_fkey" FOREIGN KEY ("enrollmentId", "tenantId") REFERENCES "student_enrollments"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_employeeId_tenantId_fkey" FOREIGN KEY ("employeeId", "tenantId") REFERENCES "teachers"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_approvals" ADD CONSTRAINT "leave_approvals_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_approvals" ADD CONSTRAINT "leave_approvals_leaveRequestId_tenantId_fkey" FOREIGN KEY ("leaveRequestId", "tenantId") REFERENCES "leave_requests"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_cancellations" ADD CONSTRAINT "leave_cancellations_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_cancellations" ADD CONSTRAINT "leave_cancellations_leaveRequestId_tenantId_fkey" FOREIGN KEY ("leaveRequestId", "tenantId") REFERENCES "leave_requests"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_audit_logs" ADD CONSTRAINT "leave_audit_logs_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_audit_logs" ADD CONSTRAINT "leave_audit_logs_leaveRequestId_tenantId_fkey" FOREIGN KEY ("leaveRequestId", "tenantId") REFERENCES "leave_requests"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_notifications" ADD CONSTRAINT "leave_notifications_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_notifications" ADD CONSTRAINT "leave_notifications_leaveRequestId_tenantId_fkey" FOREIGN KEY ("leaveRequestId", "tenantId") REFERENCES "leave_requests"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_leave_loss_of_pay" ADD CONSTRAINT "employee_leave_loss_of_pay_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_leave_loss_of_pay" ADD CONSTRAINT "employee_leave_loss_of_pay_leaveRequestId_tenantId_fkey" FOREIGN KEY ("leaveRequestId", "tenantId") REFERENCES "leave_requests"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_leave_loss_of_pay" ADD CONSTRAINT "employee_leave_loss_of_pay_employeeId_tenantId_fkey" FOREIGN KEY ("employeeId", "tenantId") REFERENCES "teachers"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_leave_loss_of_pay" ADD CONSTRAINT "employee_leave_loss_of_pay_payrollBatchId_tenantId_fkey" FOREIGN KEY ("payrollBatchId", "tenantId") REFERENCES "payroll_batches"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_leave_configurations" ADD CONSTRAINT "tenant_leave_configurations_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "id_sequence_patterns" ADD CONSTRAINT "id_sequence_patterns_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "id_sequence_patterns" ADD CONSTRAINT "id_sequence_patterns_academicYearId_tenantId_fkey" FOREIGN KEY ("academicYearId", "tenantId") REFERENCES "academic_years"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "id_sequence_logs" ADD CONSTRAINT "id_sequence_logs_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "id_sequence_logs" ADD CONSTRAINT "id_sequence_logs_patternId_tenantId_fkey" FOREIGN KEY ("patternId", "tenantId") REFERENCES "id_sequence_patterns"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "zai_chats" ADD CONSTRAINT "zai_chats_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "zai_chats" ADD CONSTRAINT "zai_chats_userId_tenantId_fkey" FOREIGN KEY ("userId", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "zai_messages" ADD CONSTRAINT "zai_messages_chatId_tenantId_fkey" FOREIGN KEY ("chatId", "tenantId") REFERENCES "zai_chats"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "communications" ADD CONSTRAINT "communications_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "communications" ADD CONSTRAINT "communications_senderId_tenantId_fkey" FOREIGN KEY ("senderId", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "communications" ADD CONSTRAINT "communications_automationRuleId_tenantId_fkey" FOREIGN KEY ("automationRuleId", "tenantId") REFERENCES "automation_rules"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "communication_recipients" ADD CONSTRAINT "communication_recipients_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "communication_recipients" ADD CONSTRAINT "communication_recipients_communicationId_tenantId_fkey" FOREIGN KEY ("communicationId", "tenantId") REFERENCES "communications"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "communication_recipients" ADD CONSTRAINT "communication_recipients_userId_tenantId_fkey" FOREIGN KEY ("userId", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "publications" ADD CONSTRAINT "publications_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "publications" ADD CONSTRAINT "publications_submittedById_tenantId_fkey" FOREIGN KEY ("submittedById", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "publications" ADD CONSTRAINT "publications_approvedById_tenantId_fkey" FOREIGN KEY ("approvedById", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "publications" ADD CONSTRAINT "publications_rejectedById_tenantId_fkey" FOREIGN KEY ("rejectedById", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "publication_revisions" ADD CONSTRAINT "publication_revisions_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "publication_revisions" ADD CONSTRAINT "publication_revisions_publicationId_tenantId_fkey" FOREIGN KEY ("publicationId", "tenantId") REFERENCES "publications"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "publication_revisions" ADD CONSTRAINT "publication_revisions_changedById_tenantId_fkey" FOREIGN KEY ("changedById", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_templates" ADD CONSTRAINT "notification_templates_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "automation_rules" ADD CONSTRAINT "automation_rules_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "automation_rules" ADD CONSTRAINT "automation_rules_templateId_tenantId_fkey" FOREIGN KEY ("templateId", "tenantId") REFERENCES "notification_templates"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "channel_configurations" ADD CONSTRAINT "channel_configurations_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platform_syllabus_grades" ADD CONSTRAINT "platform_syllabus_grades_syllabusId_fkey" FOREIGN KEY ("syllabusId") REFERENCES "platform_syllabi"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platform_syllabus_subjects" ADD CONSTRAINT "platform_syllabus_subjects_gradeId_fkey" FOREIGN KEY ("gradeId") REFERENCES "platform_syllabus_grades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platform_syllabus_units" ADD CONSTRAINT "platform_syllabus_units_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "platform_syllabus_subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platform_syllabus_topics" ADD CONSTRAINT "platform_syllabus_topics_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "platform_syllabus_units"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "syllabus_plans" ADD CONSTRAINT "syllabus_plans_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "syllabus_plans" ADD CONSTRAINT "syllabus_plans_academicYearId_tenantId_fkey" FOREIGN KEY ("academicYearId", "tenantId") REFERENCES "academic_years"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "syllabus_plans" ADD CONSTRAINT "syllabus_plans_sectionSubjectId_tenantId_fkey" FOREIGN KEY ("sectionSubjectId", "tenantId") REFERENCES "section_subjects"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "syllabus_units" ADD CONSTRAINT "syllabus_units_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "syllabus_units" ADD CONSTRAINT "syllabus_units_planId_tenantId_fkey" FOREIGN KEY ("planId", "tenantId") REFERENCES "syllabus_plans"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "syllabus_topics" ADD CONSTRAINT "syllabus_topics_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "syllabus_topics" ADD CONSTRAINT "syllabus_topics_unitId_tenantId_fkey" FOREIGN KEY ("unitId", "tenantId") REFERENCES "syllabus_units"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "syllabus_title_tags" ADD CONSTRAINT "syllabus_title_tags_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "syllabus_title_tags" ADD CONSTRAINT "syllabus_title_tags_subjectId_tenantId_fkey" FOREIGN KEY ("subjectId", "tenantId") REFERENCES "subjects"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diary_entries" ADD CONSTRAINT "diary_entries_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diary_entries" ADD CONSTRAINT "diary_entries_academicYearId_tenantId_fkey" FOREIGN KEY ("academicYearId", "tenantId") REFERENCES "academic_years"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diary_entries" ADD CONSTRAINT "diary_entries_sectionId_tenantId_fkey" FOREIGN KEY ("sectionId", "tenantId") REFERENCES "sections"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diary_entries" ADD CONSTRAINT "diary_entries_subjectId_tenantId_fkey" FOREIGN KEY ("subjectId", "tenantId") REFERENCES "subjects"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diary_acknowledgments" ADD CONSTRAINT "diary_acknowledgments_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diary_acknowledgments" ADD CONSTRAINT "diary_acknowledgments_entryId_tenantId_fkey" FOREIGN KEY ("entryId", "tenantId") REFERENCES "diary_entries"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diary_acknowledgments" ADD CONSTRAINT "diary_acknowledgments_enrollmentId_tenantId_fkey" FOREIGN KEY ("enrollmentId", "tenantId") REFERENCES "student_enrollments"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diary_entry_units" ADD CONSTRAINT "diary_entry_units_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diary_entry_units" ADD CONSTRAINT "diary_entry_units_entryId_tenantId_fkey" FOREIGN KEY ("entryId", "tenantId") REFERENCES "diary_entries"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diary_entry_units" ADD CONSTRAINT "diary_entry_units_unitId_tenantId_fkey" FOREIGN KEY ("unitId", "tenantId") REFERENCES "syllabus_units"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diary_entry_topics" ADD CONSTRAINT "diary_entry_topics_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diary_entry_topics" ADD CONSTRAINT "diary_entry_topics_entryId_tenantId_fkey" FOREIGN KEY ("entryId", "tenantId") REFERENCES "diary_entries"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diary_entry_topics" ADD CONSTRAINT "diary_entry_topics_topicId_tenantId_fkey" FOREIGN KEY ("topicId", "tenantId") REFERENCES "syllabus_topics"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subject_milestones" ADD CONSTRAINT "subject_milestones_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subject_milestones" ADD CONSTRAINT "subject_milestones_academicYearId_tenantId_fkey" FOREIGN KEY ("academicYearId", "tenantId") REFERENCES "academic_years"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subject_milestones" ADD CONSTRAINT "subject_milestones_sectionId_tenantId_fkey" FOREIGN KEY ("sectionId", "tenantId") REFERENCES "sections"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subject_milestones" ADD CONSTRAINT "subject_milestones_subjectId_tenantId_fkey" FOREIGN KEY ("subjectId", "tenantId") REFERENCES "subjects"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subject_milestone_units" ADD CONSTRAINT "subject_milestone_units_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subject_milestone_units" ADD CONSTRAINT "subject_milestone_units_milestoneId_tenantId_fkey" FOREIGN KEY ("milestoneId", "tenantId") REFERENCES "subject_milestones"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subject_milestone_units" ADD CONSTRAINT "subject_milestone_units_unitId_tenantId_fkey" FOREIGN KEY ("unitId", "tenantId") REFERENCES "syllabus_units"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subject_milestone_topics" ADD CONSTRAINT "subject_milestone_topics_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subject_milestone_topics" ADD CONSTRAINT "subject_milestone_topics_milestoneId_tenantId_fkey" FOREIGN KEY ("milestoneId", "tenantId") REFERENCES "subject_milestones"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subject_milestone_topics" ADD CONSTRAINT "subject_milestone_topics_topicId_tenantId_fkey" FOREIGN KEY ("topicId", "tenantId") REFERENCES "syllabus_topics"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

