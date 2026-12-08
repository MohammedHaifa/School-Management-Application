"use client"

import { useFormContext } from "react-hook-form"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { HierarchicalFilter } from "@/components/shared/hierarchical-filter"
import { DatePickerInput } from "@/components/ui/date-picker"
import { personNameRules } from "@/lib/form-validation"

const GENDERS = ["Male", "Female", "Other"]

export function StudentBasicInfo() {
  const {
    register,
    setValue,
    watch,
    formState: { errors },
  } = useFormContext()

  register("dateOfBirth", { required: "Date of birth is required" })
  register("gender", { required: "Gender is required" })

  const dateOfBirth = watch("dateOfBirth")

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* First Name */}
        <div className="space-y-2">
          <Label htmlFor="firstName">
            First Name <span className="text-destructive">*</span>
          </Label>
          <Input
            id="firstName"
            {...register("firstName", personNameRules({ required: true, label: "First name" }))}
            maxLength={50}
            placeholder="Enter first name"
          />
          {errors.firstName && <p className="text-sm text-destructive">{errors.firstName.message as string}</p>}
        </div>

        {/* Middle Name */}
        <div className="space-y-2">
          <Label htmlFor="middleName">Middle Name</Label>
          <Input id="middleName" {...register("middleName", personNameRules({ label: "Middle name" }))} maxLength={50} placeholder="Enter middle name" />
          {errors.middleName && <p className="text-sm text-destructive">{errors.middleName.message as string}</p>}
        </div>

        {/* Last Name */}
        <div className="space-y-2">
          <Label htmlFor="lastName">Last Name</Label>
          <Input
            id="lastName"
            {...register("lastName", personNameRules({ label: "Last name" }))}
            maxLength={50}
            placeholder="Enter last name"
          />
          {errors.lastName && <p className="text-sm text-destructive">{errors.lastName.message as string}</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="space-y-2">
          <Label>
            Date of Birth <span className="text-destructive">*</span>
          </Label>
          <DatePickerInput
            value={dateOfBirth ? new Date(dateOfBirth) : undefined}
            onChange={(date) => {
              setValue("dateOfBirth", date?.toISOString() || "", { shouldValidate: true })
            }}
            placeholder="Pick date of birth"
            maxDate={new Date()}
            minDate={new Date(new Date().getFullYear() - 25, 0, 1)}
            openToDate={new Date(new Date().getFullYear() - 8, 5, 1)}
          />
          {errors.dateOfBirth && <p className="text-sm text-destructive">{errors.dateOfBirth.message as string}</p>}
        </div>

        {/* Gender */}
        <div className="space-y-2">
          <Label htmlFor="gender">
            Gender <span className="text-destructive">*</span>
          </Label>
          <Select onValueChange={(value) => setValue("gender", value, { shouldValidate: true })}>
            <SelectTrigger>
              <SelectValue placeholder="Select gender" />
            </SelectTrigger>
            <SelectContent>
              {GENDERS.map((gender) => (
                <SelectItem key={gender} value={gender}>
                  {gender}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.gender && <p className="text-sm text-destructive">{errors.gender.message as string}</p>}
        </div>
      </div>

      {/* Hierarchical Filter for Grade & Section */}
      <div className="space-y-2">
        <Label>
          Grade & Section <span className="text-destructive">*</span>
        </Label>
        <HierarchicalFilter
          filters={["courses", "grades", "sections"]}
          required={{ courseId: false, gradeId: true, sectionId: true }}
          compact
          autoSelectFirst
          persistFilters={false}
        />
      </div>
    </div>
  )
}
