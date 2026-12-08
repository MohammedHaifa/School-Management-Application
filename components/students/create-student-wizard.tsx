"use client"

import { useEffect, useRef, useState } from "react"
import { useForm, FormProvider } from "react-hook-form"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { motion, AnimatePresence } from "framer-motion"
import { ChevronLeft, ChevronRight, Check, ArrowLeft } from "lucide-react"
import { cn, filterNullValues } from "@/lib/utils"
import { toast } from "@/components/ui/sonner"
import { useCreateStudent, useUpdateStudent } from "@/hooks/use-students"
import { useActiveAcademicYear } from "@/hooks/use-academic-years"
import { StudentBasicInfo } from "./wizard-steps/basic-info"
import { StudentPersonalFamily } from "./wizard-steps/personal-family"
import { StudentAcademicTransport } from "./wizard-steps/academic-transport"
import { StudentDocumentsAddress } from "./wizard-steps/documents-address"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import type { Student } from "@/lib/api/students"

interface StudentWizardPageProps {
  studentToEdit?: Student | null
}

const STEPS = [
  { id: 1, title: "Basic Info", description: "Student details" },
  { id: 2, title: "Personal & Family", description: "Personal and family information" },
  { id: 3, title: "Academic", description: "Academic background" },
  { id: 4, title: "Documents & Address", description: "Upload documents and address" },
]

const STEP_FIELDS: Record<number, string[]> = {
  1: ["firstName", "middleName", "lastName", "dateOfBirth", "gender", "gradeId", "sectionId"],
  2: [
    "aadhaarNumber", "pen", "apaarId",
    "fatherName", "fatherPhone", "fatherEmail", "fatherAadhaar",
    "motherName", "motherPhone", "motherEmail", "motherAadhaar",
    "guardianName", "guardianContact", "guardianEmail", "guardianAadhaar",
  ],
  3: ["classApplyingFor", "previousSchoolName", "previousClassAttended", "transferCertificateNo"],
  4: ["permanentAddress", "state", "pincode", "bankAccountDetails"],
}

export function StudentWizardPage({ studentToEdit }: StudentWizardPageProps) {
  const router = useRouter()
  const [currentStep, setCurrentStep] = useState(1)
  const [createdStudentId, setCreatedStudentId] = useState<string | null>(null)
  const isEditMode = !!studentToEdit

  const methods = useForm({
    defaultValues: {
      residentialStatus: "Day Scholar",
    },
  })
  const createStudent = useCreateStudent()
  const updateStudent = useUpdateStudent()
  const { data: activeYearRes } = useActiveAcademicYear()
  const activeYear = (activeYearRes as { data?: { id?: string } } | null)?.data || activeYearRes
  const hasActiveYear = Boolean((activeYear as { id?: string } | null)?.id)

  const studentId = studentToEdit?.id || createdStudentId
  const seededStudentId = useRef<string | null>(null)

  useEffect(() => {
    if (!isEditMode || !studentToEdit?.id) return
    if (seededStudentId.current === studentToEdit.id) return
    seededStudentId.current = studentToEdit.id
    methods.reset({
      firstName: studentToEdit.firstName,
      middleName: studentToEdit.middleName,
      lastName: studentToEdit.lastName,
      dateOfBirth: studentToEdit.dateOfBirth,
      gender: studentToEdit.gender,
      gradeId: studentToEdit.gradeId,
      sectionId: studentToEdit.sectionId,
      aadhaarNumber: studentToEdit.aadhaarNumber,
      casteCategory: studentToEdit.casteCategory,
      subCaste: studentToEdit.subCaste,
      religion: studentToEdit.religion,
      motherTongue: studentToEdit.motherTongue,
      nationality: studentToEdit.nationality,
      identificationMarks: studentToEdit.identificationMarks,
      fatherName: studentToEdit.fatherName,
      fatherOccupation: studentToEdit.fatherOccupation,
      fatherPhone: studentToEdit.fatherPhone,
      fatherAadhaar: studentToEdit.fatherAadhaar,
      motherName: studentToEdit.motherName,
      motherOccupation: studentToEdit.motherOccupation,
      motherPhone: studentToEdit.motherPhone,
      motherAadhaar: studentToEdit.motherAadhaar,
      guardianName: studentToEdit.guardianName,
      guardianRelation: studentToEdit.guardianRelation,
      guardianContact: studentToEdit.guardianContact,
      classApplyingFor: studentToEdit.classApplyingFor,
      mediumOfInstruction: studentToEdit.mediumOfInstruction,
      previousSchoolName: studentToEdit.previousSchoolName,
      previousClassAttended: studentToEdit.previousClassAttended,
      transferCertificateNo: studentToEdit.transferCertificateNo,
      dateOfIssueTC: studentToEdit.dateOfIssueTC,
      modeOfTransport: studentToEdit.modeOfTransport,
      pickupPointId: studentToEdit.pickupPointId || "",
      residentialStatus: studentToEdit.residentialStatus || "Day Scholar",
      studentPassportPhoto: studentToEdit.studentPassportPhoto,
      fatherPassportPhoto: studentToEdit.fatherPassportPhoto,
      motherPassportPhoto: studentToEdit.motherPassportPhoto,
      guardianPassportPhoto: studentToEdit.guardianPassportPhoto,
      studentAadhaarCopy: studentToEdit.studentAadhaarCopy,
      parentsAadharCopy: studentToEdit.parentsAadharCopy,
      birthCertificateCopy: studentToEdit.birthCertificateCopy,
      casteCertificateCopy: studentToEdit.casteCertificateCopy,
      tcCopy: studentToEdit.tcCopy,
      conductCertificateCopy: studentToEdit.conductCertificateCopy,
      previousYearsMarksheetCopy: studentToEdit.previousYearsMarksheetCopy,
      incomeCertificateCopy: studentToEdit.incomeCertificateCopy,
      permanentAddress: studentToEdit.permanentAddress,
      state: studentToEdit.state,
      pincode: studentToEdit.pincode,
      feePaymentMode: studentToEdit.feePaymentMode,
      bankAccountDetails: studentToEdit.bankAccountDetails,
      midDayMealEligibility: studentToEdit.midDayMealEligibility,
    })
    setCreatedStudentId(studentToEdit.id)
  }, [isEditMode, studentToEdit, methods])

  const isFirstStep = currentStep === 1
  const isLastStep = currentStep === STEPS.length
  const isLoading = createStudent.isPending || updateStudent.isPending

  const goToStudents = () => {
    router.push("/students")
  }

  const handleNext = async () => {
    const fields = STEP_FIELDS[currentStep]
    const isValid = fields.length > 0 ? await methods.trigger(fields) : true
    if (!isValid) {
      const labels: Record<string, string> = {
        firstName: "First name",
        lastName: "Last name",
        dateOfBirth: "Date of birth",
        gender: "Gender",
        gradeId: "Grade",
        sectionId: "Section",
        fatherEmail: "Father email",
        fatherPhone: "Father phone",
        motherEmail: "Mother email",
        motherPhone: "Mother phone",
        guardianEmail: "Guardian email",
        guardianContact: "Guardian phone",
        aadhaarNumber: "Aadhaar number",
        pincode: "Pincode",
      }
      const missing = fields
        .filter((field) => methods.getFieldState(field).invalid)
        .map((field) => labels[field] || field)
      toast.error(missing.length ? `Please fix: ${missing.join(", ")}` : "Please fix the highlighted fields.")
      return
    }
    if (!isEditMode && currentStep === 1 && !hasActiveYear) {
      toast.error("Activate an academic year before adding students.")
      return
    }

    const formData = methods.getValues()

    if (!isEditMode && currentStep === 1) {
      createStudent.mutate(
        {
          firstName: formData.firstName,
          middleName: formData.middleName,
          lastName: formData.lastName,
          dateOfBirth: formData.dateOfBirth,
          gender: formData.gender,
          gradeId: formData.gradeId,
          sectionId: formData.sectionId,
        },
        {
          onSuccess: (response: any) => {
            const newStudentId = response.data?.id || response.data?.data?.id
            if (newStudentId) {
              setCreatedStudentId(newStudentId)
              setCurrentStep(2)
            }
          },
        },
      )
    } else if (currentStep === 2) {
      if (!studentId) return
      updateStudent.mutate(
        {
          id: studentId,
          data: filterNullValues({
            aadhaarNumber: formData.aadhaarNumber,
            casteCategory: formData.casteCategory,
            subCaste: formData.subCaste,
            religion: formData.religion,
            motherTongue: formData.motherTongue,
            nationality: formData.nationality,
            identificationMarks: formData.identificationMarks,
            fatherName: formData.fatherName,
            fatherOccupation: formData.fatherOccupation,
            fatherPhone: formData.fatherPhone,
            fatherEmail: formData.fatherEmail,
            fatherAadhaar: formData.fatherAadhaar,
            isFatherPrimary: formData.isFatherPrimary,
            motherName: formData.motherName,
            motherOccupation: formData.motherOccupation,
            motherPhone: formData.motherPhone,
            motherEmail: formData.motherEmail,
            motherAadhaar: formData.motherAadhaar,
            isMotherPrimary: formData.isMotherPrimary,
            guardianName: formData.guardianName,
            guardianRelation: formData.guardianRelation,
            guardianOccupation: formData.guardianOccupation,
            guardianContact: formData.guardianContact,
            guardianEmail: formData.guardianEmail,
            guardianAadhaar: formData.guardianAadhaar,
            isGuardianPrimary: formData.isGuardianPrimary,
          }),
        },
        {
          onSuccess: () => {
            setCurrentStep(3)
          },
        },
      )
    } else if (currentStep === 3) {
      if (!studentId) return
      updateStudent.mutate(
        {
          id: studentId,
          data: {
            ...filterNullValues({
              classApplyingFor: formData.classApplyingFor,
              mediumOfInstruction: formData.mediumOfInstruction,
              previousSchoolName: formData.previousSchoolName,
              previousClassAttended: formData.previousClassAttended,
              transferCertificateNo: formData.transferCertificateNo,
              dateOfIssueTC: formData.dateOfIssueTC,
              modeOfTransport: formData.modeOfTransport,
              residentialStatus: formData.residentialStatus,
            }),
            pickupPointId: formData.pickupPointId || null,
          },
        },
        {
          onSuccess: () => {
            setCurrentStep(4)
          },
        },
      )
    } else if (currentStep < STEPS.length) {
      setCurrentStep((prev) => prev + 1)
    }
  }

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => prev - 1)
    }
  }

  const handleFinish = async () => {
    const isValid = await methods.trigger()
    if (!isValid || !studentId) return

    const formData = methods.getValues()

    if (isEditMode) {
      updateStudent.mutate(
        {
          id: studentId,
          data: {
            ...filterNullValues({
              firstName: formData.firstName,
              middleName: formData.middleName,
              lastName: formData.lastName,
              dateOfBirth: formData.dateOfBirth,
              gender: formData.gender,
              bloodGroup: formData.bloodGroup,
              gradeId: formData.gradeId,
              sectionId: formData.sectionId,
              aadhaarNumber: formData.aadhaarNumber,
              casteCategory: formData.casteCategory,
              subCaste: formData.subCaste,
              religion: formData.religion,
              motherTongue: formData.motherTongue,
              nationality: formData.nationality,
              identificationMarks: formData.identificationMarks,
              fatherName: formData.fatherName,
              fatherOccupation: formData.fatherOccupation,
              fatherPhone: formData.fatherPhone,
              fatherAadhaar: formData.fatherAadhaar,
              motherName: formData.motherName,
              motherOccupation: formData.motherOccupation,
              motherPhone: formData.motherPhone,
              motherAadhaar: formData.motherAadhaar,
              guardianName: formData.guardianName,
              guardianRelation: formData.guardianRelation,
              guardianOccupation: formData.guardianOccupation,
              guardianContact: formData.guardianContact,
              guardianAadhaar: formData.guardianAadhaar,
              classApplyingFor: formData.classApplyingFor,
              mediumOfInstruction: formData.mediumOfInstruction,
              previousSchoolName: formData.previousSchoolName,
              previousClassAttended: formData.previousClassAttended,
              transferCertificateNo: formData.transferCertificateNo,
              dateOfIssueTC: formData.dateOfIssueTC,
              modeOfTransport: formData.modeOfTransport,
              residentialStatus: formData.residentialStatus,
              studentPassportPhoto: formData.studentPassportPhoto,
              fatherPassportPhoto: formData.fatherPassportPhoto,
              motherPassportPhoto: formData.motherPassportPhoto,
              guardianPassportPhoto: formData.guardianPassportPhoto,
              studentAadhaarCopy: formData.studentAadhaarCopy,
              parentsAadharCopy: formData.parentsAadharCopy,
              birthCertificateCopy: formData.birthCertificateCopy,
              casteCertificateCopy: formData.casteCertificateCopy,
              tcCopy: formData.tcCopy,
              conductCertificateCopy: formData.conductCertificateCopy,
              previousYearsMarksheetCopy: formData.previousYearsMarksheetCopy,
              incomeCertificateCopy: formData.incomeCertificateCopy,
              permanentAddress: formData.permanentAddress,
              state: formData.state,
              pincode: formData.pincode,
              feePaymentMode: formData.feePaymentMode,
              bankAccountDetails: formData.bankAccountDetails,
              midDayMealEligibility: formData.midDayMealEligibility,
            }),
            pickupPointId: formData.pickupPointId || null,
          },
        },
        {
          onSuccess: goToStudents,
        },
      )
    } else {
      updateStudent.mutate(
        {
          id: studentId,
          data: filterNullValues({
            studentPassportPhoto: formData.studentPassportPhoto,
            fatherPassportPhoto: formData.fatherPassportPhoto,
            motherPassportPhoto: formData.motherPassportPhoto,
            guardianPassportPhoto: formData.guardianPassportPhoto,
            studentAadhaarCopy: formData.studentAadhaarCopy,
            parentsAadharCopy: formData.parentsAadharCopy,
            birthCertificateCopy: formData.birthCertificateCopy,
            casteCertificateCopy: formData.casteCertificateCopy,
            tcCopy: formData.tcCopy,
            conductCertificateCopy: formData.conductCertificateCopy,
            previousYearsMarksheetCopy: formData.previousYearsMarksheetCopy,
            incomeCertificateCopy: formData.incomeCertificateCopy,
            permanentAddress: formData.permanentAddress,
            state: formData.state,
            pincode: formData.pincode,
            feePaymentMode: formData.feePaymentMode,
            bankAccountDetails: formData.bankAccountDetails,
            midDayMealEligibility: formData.midDayMealEligibility,
          }),
        },
        {
          onSuccess: goToStudents,
        },
      )
    }
  }

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "Students", href: "/students" },
          { label: isEditMode ? "Edit Student" : "Add Student" },
        ]}
      />
      <PageHeader
        title={isEditMode ? "Edit Student" : "Add New Student"}
        description={isEditMode ? "Update student information" : "Create a new student profile"}
      >
        <Button variant="outline" onClick={goToStudents}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Students
        </Button>
      </PageHeader>
      {!hasActiveYear && !isEditMode && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          No academic year is active. Activate one under Academic Years before adding students.
        </div>
      )}

      <div className="flex items-center justify-between">
        {STEPS.map((step, index) => (
          <div key={step.id} className="flex flex-1 items-center">
            <div className="flex flex-1 flex-col items-center">
              <div
                className={cn(
                  "flex h-10 w-10 items-center justify-center rounded-full border-2 transition-colors",
                  currentStep > step.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : currentStep === step.id
                      ? "border-primary text-primary"
                      : "border-muted-foreground/30 text-muted-foreground",
                )}
              >
                {currentStep > step.id ? <Check className="h-5 w-5" /> : step.id}
              </div>
              <div className="mt-2 hidden text-center sm:block">
                <p className={cn("text-sm font-medium", currentStep >= step.id ? "text-foreground" : "text-muted-foreground")}>
                  {step.title}
                </p>
                <p className="text-xs text-muted-foreground">{step.description}</p>
              </div>
            </div>
            {index < STEPS.length - 1 ? (
              <div className={cn("h-0.5 flex-1 transition-colors", currentStep > step.id ? "bg-primary" : "bg-muted-foreground/30")} />
            ) : null}
          </div>
        ))}
      </div>

      <FormProvider {...methods}>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            void handleNext()
          }}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={currentStep}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
            >
              {currentStep === 1 && <StudentBasicInfo />}
              {currentStep === 2 && <StudentPersonalFamily />}
              {currentStep === 3 && <StudentAcademicTransport />}
              {currentStep === 4 && <StudentDocumentsAddress studentId={studentId || ""} />}
            </motion.div>
          </AnimatePresence>
        </form>
      </FormProvider>

      <div className="flex items-center justify-between border-t pt-4">
        <Button type="button" variant="outline" onClick={handleBack} disabled={isFirstStep || isLoading}>
          <ChevronLeft className="mr-2 h-4 w-4" />
          Back
        </Button>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" onClick={goToStudents} disabled={isLoading}>
            Cancel
          </Button>
          {isLastStep ? (
            <Button type="button" onClick={handleFinish} disabled={isLoading}>
              {isLoading ? "Saving..." : isEditMode ? "Update Student" : "Finish"}
            </Button>
          ) : (
            <Button type="button" onClick={handleNext} disabled={isLoading}>
              {isLoading ? (isEditMode ? "Updating..." : "Creating...") : "Next"}
              <ChevronRight className="ml-2 h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
