"use client"

import { useFormContext } from "react-hook-form"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { aadhaarRules, emailRules, maxLengthRules, personNameRules, phoneRules } from "@/lib/form-validation"

function FieldError({ message }: { message?: unknown }) {
  if (!message) return null
  return <p className="text-sm text-destructive">{String(message)}</p>
}

export function StudentPersonalFamily() {
  const { register, watch, setValue, formState: { errors } } = useFormContext()
  return (
    <div className="space-y-6">
      {/* Personal Details Section */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold">Personal Details</h3>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="aadhaarNumber">Aadhaar Number</Label>
            <Input id="aadhaarNumber" placeholder="XXXX-XXXX-XXXX" {...register("aadhaarNumber", aadhaarRules({ label: "Aadhaar number" }))} maxLength={14} />
            <FieldError message={errors.aadhaarNumber?.message} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="pen">PEN (Permanent Education Number)</Label>
            <Input id="pen" placeholder="Enter PEN" {...register("pen", maxLengthRules(20, "PEN"))} maxLength={20} />
            <FieldError message={errors.pen?.message} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="apaarId">APAAR ID</Label>
            <Input id="apaarId" placeholder="Enter APAAR ID" {...register("apaarId", maxLengthRules(20, "APAAR ID"))} maxLength={20} />
            <FieldError message={errors.apaarId?.message} />
            <p className="text-xs text-muted-foreground">Auto-generated lifelong identifier based on PEN</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="casteCategory">Caste Category</Label>
            <Select
              value={watch("casteCategory")}
              onValueChange={(value) => setValue("casteCategory", value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="General">General</SelectItem>
                <SelectItem value="OBC">OBC</SelectItem>
                <SelectItem value="SC">SC</SelectItem>
                <SelectItem value="ST">ST</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="subCaste">Sub-Caste</Label>
            <Input id="subCaste" {...register("subCaste", maxLengthRules(50, "Sub-caste"))} maxLength={50} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="religion">Religion</Label>
            <Input id="religion" {...register("religion", maxLengthRules(40, "Religion"))} maxLength={40} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="motherTongue">Mother Tongue</Label>
            <Input id="motherTongue" {...register("motherTongue", maxLengthRules(40, "Mother tongue"))} maxLength={40} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="nationality">Nationality</Label>
            <Input id="nationality" defaultValue="Indian" {...register("nationality", maxLengthRules(40, "Nationality"))} maxLength={40} />
          </div>

          <div className="space-y-2 col-span-2">
            <Label htmlFor="identificationMarks">Identification Marks</Label>
            <Textarea
              id="identificationMarks"
              placeholder="Any visible identification marks"
              {...register("identificationMarks", maxLengthRules(200, "Identification marks"))}
              maxLength={200}
            />
          </div>
        </div>
      </div>

      {/* Father's Details */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">Father's Details</h3>
          <label className="flex items-center gap-2 cursor-pointer">
            <Checkbox
              checked={watch("isFatherPrimary") || false}
              onCheckedChange={(checked) => {
                setValue("isFatherPrimary", checked)
                if (checked) {
                  setValue("isMotherPrimary", false)
                  setValue("isGuardianPrimary", false)
                }
              }}
            />
            <span className="text-sm text-muted-foreground">Primary Parent</span>
          </label>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label htmlFor="fatherName">Full Name</Label>
            <Input id="fatherName" {...register("fatherName", personNameRules({ label: "Father name" }))} maxLength={50} />
            <FieldError message={errors.fatherName?.message} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="fatherOccupation">Occupation</Label>
            <Input id="fatherOccupation" {...register("fatherOccupation", maxLengthRules(50, "Occupation"))} maxLength={50} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="fatherPhone">Phone Number</Label>
            <Input id="fatherPhone" type="tel" {...register("fatherPhone", phoneRules({ label: "Father phone" }))} maxLength={15} />
            <FieldError message={errors.fatherPhone?.message} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="fatherEmail">Email</Label>
            <Input id="fatherEmail" type="email" {...register("fatherEmail", emailRules({ label: "Father email" }))} maxLength={254} />
            <FieldError message={errors.fatherEmail?.message} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="fatherAadhaar">Aadhaar Number</Label>
            <Input id="fatherAadhaar" {...register("fatherAadhaar", aadhaarRules({ label: "Father Aadhaar" }))} maxLength={14} />
            <FieldError message={errors.fatherAadhaar?.message} />
          </div>
        </div>
      </div>

      {/* Mother's Details */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">Mother's Details</h3>
          <label className="flex items-center gap-2 cursor-pointer">
            <Checkbox
              checked={watch("isMotherPrimary") || false}
              onCheckedChange={(checked) => {
                setValue("isMotherPrimary", checked)
                if (checked) {
                  setValue("isFatherPrimary", false)
                  setValue("isGuardianPrimary", false)
                }
              }}
            />
            <span className="text-sm text-muted-foreground">Primary Parent</span>
          </label>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label htmlFor="motherName">Full Name</Label>
            <Input id="motherName" {...register("motherName", personNameRules({ label: "Mother name" }))} maxLength={50} />
            <FieldError message={errors.motherName?.message} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="motherOccupation">Occupation</Label>
            <Input id="motherOccupation" {...register("motherOccupation", maxLengthRules(50, "Occupation"))} maxLength={50} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="motherPhone">Phone Number</Label>
            <Input id="motherPhone" type="tel" {...register("motherPhone", phoneRules({ label: "Mother phone" }))} maxLength={15} />
            <FieldError message={errors.motherPhone?.message} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="motherEmail">Email</Label>
            <Input id="motherEmail" type="email" {...register("motherEmail", emailRules({ label: "Mother email" }))} maxLength={254} />
            <FieldError message={errors.motherEmail?.message} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="motherAadhaar">Aadhaar Number</Label>
            <Input id="motherAadhaar" {...register("motherAadhaar", aadhaarRules({ label: "Mother Aadhaar" }))} maxLength={14} />
            <FieldError message={errors.motherAadhaar?.message} />
          </div>
        </div>
      </div>

      {/* Guardian Details (Optional) */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">Guardian Details (Optional)</h3>
          <label className="flex items-center gap-2 cursor-pointer">
            <Checkbox
              checked={watch("isGuardianPrimary") || false}
              onCheckedChange={(checked) => {
                setValue("isGuardianPrimary", checked)
                if (checked) {
                  setValue("isFatherPrimary", false)
                  setValue("isMotherPrimary", false)
                }
              }}
            />
            <span className="text-sm text-muted-foreground">Primary Parent</span>
          </label>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label htmlFor="guardianName">Full Name</Label>
            <Input id="guardianName" {...register("guardianName", personNameRules({ label: "Guardian name" }))} maxLength={50} />
            <FieldError message={errors.guardianName?.message} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="guardianRelation">Relation</Label>
            <Input id="guardianRelation" {...register("guardianRelation", maxLengthRules(30, "Relation"))} maxLength={30} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="guardianContact">Phone Number</Label>
            <Input id="guardianContact" type="tel" {...register("guardianContact", phoneRules({ label: "Guardian phone" }))} maxLength={15} />
            <FieldError message={errors.guardianContact?.message} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="guardianEmail">Email</Label>
            <Input id="guardianEmail" type="email" {...register("guardianEmail", emailRules({ label: "Guardian email" }))} maxLength={254} />
            <FieldError message={errors.guardianEmail?.message} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="guardianOccupation">Occupation</Label>
            <Input id="guardianOccupation" {...register("guardianOccupation", maxLengthRules(50, "Occupation"))} maxLength={50} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="guardianAadhaar">Aadhaar Number</Label>
            <Input id="guardianAadhaar" {...register("guardianAadhaar", aadhaarRules({ label: "Guardian Aadhaar" }))} maxLength={14} />
            <FieldError message={errors.guardianAadhaar?.message} />
          </div>
        </div>
      </div>
    </div>
  )
}