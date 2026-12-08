"use client"

import { useState, useEffect, useRef } from "react"
import React from "react"
import { useForm, FormProvider } from "react-hook-form"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { motion, AnimatePresence } from "framer-motion"
import { ChevronLeft, ChevronRight, Check, ArrowLeft } from "lucide-react"
import { cn } from "@/lib/utils"
import { useCreateTeacher, useUpdateTeacher } from "@/hooks/use-teachers"
import { TeacherBasicProfile } from "./wizard-steps/basic-profile"
import { TeacherQualifications } from "./wizard-steps/qualifications"
import { TeacherEmploymentHistory } from "./wizard-steps/employment-history"
import type { Teacher, CreateTeacherRequest } from "@/lib/api/teachers"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"

function emptyToNull<T>(value: T): T | null {
  if (value === "" || value === undefined) return null
  if (typeof value === "number" && Number.isNaN(value)) return null
  return value
}

function omitEmpty<T extends Record<string, unknown>>(obj: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(obj).filter(([, value]) => value !== null && value !== undefined && value !== ""),
  ) as Partial<T>
}

function normalizeGender(value?: string | null) {
  const raw = String(value || "").trim()
  if (!raw) return ""
  const match = ["Male", "Female", "Other"].find((item) => item.toLowerCase() === raw.toLowerCase())
  return match || ""
}

function normalizeEmployeeType(value?: string | null) {
  const raw = String(value || "").trim().toLowerCase()
  const allowed = [
    "teacher",
    "driver",
    "clerk",
    "office_boy",
    "admin",
    "accountant",
    "security",
    "cleaner",
    "other",
  ]
  return allowed.includes(raw) ? raw : "teacher"
}

function staffFormValues(teacher: Teacher) {
  const toDateInput = (value?: string | null) => (value ? String(value).split("T")[0] : "")
  return {
    id: teacher.id,
    fullName: teacher.fullName ?? "",
    email: teacher.email ?? "",
    phone: teacher.phone ?? "",
    gender: normalizeGender(teacher.gender),
    employeeCode: teacher.employeeCode ?? "",
    employeeType: normalizeEmployeeType(teacher.employeeType),
    profilePhotoUrl: teacher.profilePhotoUrl ?? "",
    dateOfBirth: toDateInput(teacher.dateOfBirth),
    dateOfJoining: toDateInput(teacher.dateOfJoining),
    yearsOfExperience: teacher.yearsOfExperience ?? "",
    userId: teacher.userId ?? "",
    linkToUser: Boolean(teacher.userId),
    governmentIdType: teacher.governmentIdType ?? "",
    governmentIdNumber: teacher.governmentIdNumber ?? "",
    governmentIdUrl: teacher.governmentIdUrl ?? "",
    drivingLicenseNumber: teacher.drivingLicenseNumber ?? "",
    drivingLicenseUrl: teacher.drivingLicenseUrl ?? "",
    drivingExperienceYears: teacher.drivingExperienceYears ?? "",
    vehicleType: teacher.vehicleType ?? "",
    licenseExpiryDate: toDateInput(teacher.licenseExpiryDate),
    medicalCertificateUrl: teacher.medicalCertificateUrl ?? "",
    qualifications: teacher.qualifications ?? [],
    employmentHistory: teacher.employmentHistory ?? [],
  }
}

function staffPayload(formData: Record<string, any>) {
  const employeeType = formData.employeeType || "teacher"
  const payload: Record<string, unknown> = {
    fullName: formData.fullName,
    email: emptyToNull(formData.email),
    phone: emptyToNull(formData.phone),
    gender: emptyToNull(formData.gender) || undefined,
    employeeCode: emptyToNull(formData.employeeCode),
    employeeType,
    profilePhotoUrl: emptyToNull(formData.profilePhotoUrl),
    dateOfBirth: emptyToNull(formData.dateOfBirth),
    dateOfJoining: emptyToNull(formData.dateOfJoining),
    yearsOfExperience: emptyToNull(formData.yearsOfExperience),
    userId: emptyToNull(formData.userId),
    governmentIdType: emptyToNull(formData.governmentIdType),
    governmentIdNumber: emptyToNull(formData.governmentIdNumber),
    governmentIdUrl: emptyToNull(formData.governmentIdUrl),
  }
  if (employeeType === "driver") {
    payload.drivingLicenseNumber = emptyToNull(formData.drivingLicenseNumber)
    payload.drivingLicenseUrl = emptyToNull(formData.drivingLicenseUrl)
    payload.drivingExperienceYears = emptyToNull(formData.drivingExperienceYears)
    payload.vehicleType = emptyToNull(formData.vehicleType)
    payload.licenseExpiryDate = emptyToNull(formData.licenseExpiryDate)
    payload.medicalCertificateUrl = emptyToNull(formData.medicalCertificateUrl)
  }
  return omitEmpty(payload)
}

interface StaffWizardPageProps {
  teacherToEdit?: Teacher | null
}

const STEPS = [
  { id: 1, title: "Basic Profile", description: "Employee information" },
  { id: 2, title: "Qualifications", description: "Academic qualifications" },
  { id: 3, title: "Employment History", description: "Work experience" },
]

export function StaffWizardPage({ teacherToEdit }: StaffWizardPageProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const seededTeacherId = useRef<string | null>(null)
  const requestedStep = Number(searchParams.get("step") || "1")
  const initialStep = requestedStep >= 1 && requestedStep <= STEPS.length ? requestedStep : 1
  const [currentStep, setCurrentStep] = useState(initialStep)
  const isEditMode = !!teacherToEdit

  const methods = useForm({
    defaultValues: teacherToEdit
      ? staffFormValues(teacherToEdit)
      : {
          employeeType: "teacher",
          gender: "",
        },
  })
  const createTeacher = useCreateTeacher()
  const updateTeacher = useUpdateTeacher()

  const teacherId = teacherToEdit?.id || null

  useEffect(() => {
    if (!teacherToEdit?.id) return
    if (seededTeacherId.current === teacherToEdit.id) return
    seededTeacherId.current = teacherToEdit.id
    methods.reset(staffFormValues(teacherToEdit))
    setCurrentStep(initialStep)
  }, [teacherToEdit, methods, initialStep])

  const goToStep = (step: number) => {
    setCurrentStep(step)
    if (teacherId) {
      router.replace(`/teachers/${teacherId}/edit?step=${step}`, { scroll: false })
    }
  }

  const isFirstStep = currentStep === 1
  const isLastStep = currentStep === STEPS.length
  const isLoading = createTeacher.isPending || updateTeacher.isPending

  const validateProfile = async () => {
    const ok = await methods.trigger(["fullName", "email", "phone", "gender", "employeeType"])
    const formData = methods.getValues()
    let valid = ok
    if (!formData.gender) {
      methods.setError("gender", { type: "required", message: "Please select a gender" })
      valid = false
    }
    if (!formData.employeeType) {
      methods.setError("employeeType", { type: "required", message: "Please select an employee type" })
      valid = false
    }
    if (!formData.dateOfBirth) {
      methods.setError("dateOfBirth", { type: "required", message: "Date of birth is required" })
      valid = false
    }
    if (!formData.dateOfJoining) {
      methods.setError("dateOfJoining", { type: "required", message: "Date of joining is required" })
      valid = false
    }
    return valid
  }

  const handleNext = async () => {
    if (currentStep === 1) {
      const profileOk = await validateProfile()
      if (!profileOk) return
    } else {
      const isValid = await methods.trigger()
      if (!isValid) return
    }

    const formData = methods.getValues()

    if (!isEditMode && currentStep === 1) {
      createTeacher.mutate(staffPayload(formData) as CreateTeacherRequest, {
        onSuccess: (response: any) => {
          const newTeacherId = response.data?.id || response.data?.data?.id
          if (newTeacherId) {
            router.replace(`/teachers/${newTeacherId}/edit?step=2`)
          }
        },
      })
    } else if (currentStep < STEPS.length) {
      goToStep(currentStep + 1)
    }
  }

  const handleBack = () => {
    if (currentStep > 1) {
      goToStep(currentStep - 1)
    }
  }

  const handleFinish = async () => {
    if (isEditMode && teacherId) {
      const profileOk = await validateProfile()
      if (!profileOk) {
        goToStep(1)
        return
      }
      const formData = methods.getValues()
      updateTeacher.mutate(
        {
          teacherId,
          data: staffPayload(formData),
        },
        {
          onSuccess: () => {
            router.push("/teachers")
          },
        },
      )
    } else {
      // In create mode, just navigate back
      router.push("/teachers")
    }
  }

  const handleCancel = () => {
    router.push("/teachers")
  }

  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Staff & Curriculum", href: "/staff-curriculum" },
          { label: "Staff", href: "/teachers" },
          { label: isEditMode ? "Edit Staff" : "Add Staff" },
        ]}
      />
      <div className="flex flex-col gap-6">
        <PageHeader
          title={isEditMode ? "Edit Staff" : "Add New Staff"}
          description={isEditMode ? "Update employee information" : "Create a new employee profile"}
        >
          <Button variant="outline" onClick={handleCancel}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Staff
          </Button>
        </PageHeader>

        {/* Progress Steps */}
        <div className="flex items-center justify-between mb-2">
          {STEPS.map((step, index) => (
            <div key={step.id} className="flex items-center flex-1">
              <div className="flex flex-col items-center flex-1">
                <div
                  className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center border-2 transition-colors",
                    currentStep > step.id
                      ? "bg-primary border-primary text-primary-foreground"
                      : currentStep === step.id
                        ? "border-primary text-primary"
                        : "border-muted-foreground/30 text-muted-foreground",
                  )}
                >
                  {currentStep > step.id ? <Check className="h-5 w-5" /> : step.id}
                </div>
                <div className="text-center mt-2 hidden sm:block">
                  <p
                    className={cn(
                      "text-sm font-medium",
                      currentStep >= step.id ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {step.title}
                  </p>
                  <p className="text-xs text-muted-foreground">{step.description}</p>
                </div>
              </div>
              {index < STEPS.length - 1 && (
                <div
                  className={cn(
                    "h-0.5 flex-1 transition-colors",
                    currentStep > step.id ? "bg-primary" : "bg-muted-foreground/30",
                  )}
                />
              )}
            </div>
          ))}
        </div>

        {/* Form Steps */}
        <FormProvider {...methods}>
          <form className="flex-1" onSubmit={(event) => event.preventDefault()}>
            <AnimatePresence mode="wait">
              <motion.div
                key={currentStep}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
              >
                {currentStep === 1 && <TeacherBasicProfile />}
                {currentStep === 2 && <TeacherQualifications teacherId={teacherId || ""} />}
                {currentStep === 3 && <TeacherEmploymentHistory teacherId={teacherId || ""} />}
              </motion.div>
            </AnimatePresence>
          </form>
        </FormProvider>

        {/* Navigation Buttons */}
        <div className="flex items-center justify-between pt-4 border-t">
          <Button type="button" variant="outline" onClick={handleBack} disabled={isFirstStep || isLoading}>
            <ChevronLeft className="h-4 w-4 mr-2" />
            Back
          </Button>

          <div className="flex gap-2">
            <Button type="button" variant="ghost" onClick={handleCancel} disabled={isLoading}>
              Cancel
            </Button>

            {isLastStep ? (
              <Button type="button" onClick={handleFinish} disabled={isLoading}>
                {isLoading ? "Saving..." : isEditMode ? "Update Staff" : "Finish"}
              </Button>
            ) : (
              <Button type="button" onClick={handleNext} disabled={isLoading}>
                {isLoading ? (isEditMode ? "Updating..." : "Creating...") : "Next"}
                <ChevronRight className="h-4 w-4 ml-2" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
