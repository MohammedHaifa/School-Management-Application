"use client"
import { useFormContext } from "react-hook-form"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { DatePickerInput } from "@/components/ui/date-picker"
import { usePickupPoints } from "@/hooks/use-transportation"
import { maxLengthRules } from "@/lib/form-validation"

const SCHOOL_TRANSPORT_VALUE = "School Bus"

export function StudentAcademicTransport() {
  const { register, watch, setValue } = useFormContext()
  const { data: pickupPoints = [] } = usePickupPoints({ isActive: "true" })
  const modeOfTransport = watch("modeOfTransport")
  const isSchoolTransport = modeOfTransport === SCHOOL_TRANSPORT_VALUE

  return (
    <div className="space-y-6">
      {/* Academic Information */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold">Academic Information</h3>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="classApplyingFor">Class Applying For</Label>
            <Input id="classApplyingFor" {...register("classApplyingFor", maxLengthRules(40, "Class applying for"))} maxLength={40} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="mediumOfInstruction">Medium of Instruction</Label>
            <Select
              value={watch("mediumOfInstruction")}
              onValueChange={(value) => setValue("mediumOfInstruction", value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select medium" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="English">English</SelectItem>
                <SelectItem value="Telugu">Telugu</SelectItem>
                <SelectItem value="Hindi">Hindi</SelectItem>
                <SelectItem value="Kannada">Kannada</SelectItem>
                <SelectItem value="Tamil">Tamil</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="previousSchoolName">Previous School Name</Label>
            <Input id="previousSchoolName" {...register("previousSchoolName", maxLengthRules(80, "Previous school name"))} maxLength={80} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="previousClass">Previous Class</Label>
            <Input id="previousClass" {...register("previousClassAttended", maxLengthRules(40, "Previous class"))} maxLength={40} />
          </div>
        </div>
      </div>

      {/* Transfer Certificate Details */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold">Transfer Certificate Details</h3>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="transferCertificateNo">TC Number</Label>
            <Input id="transferCertificateNo" {...register("transferCertificateNo", maxLengthRules(40, "TC number"))} maxLength={40} />
          </div>

          <div className="space-y-2">
            <Label>TC Issue Date</Label>
            <DatePickerInput
              value={watch("dateOfIssueTC") ? new Date(watch("dateOfIssueTC")) : undefined}
              onChange={(date) => {
                setValue("dateOfIssueTC", date?.toISOString() || "")
              }}
              placeholder="Pick TC issue date"
              maxDate={new Date()}
              minDate={new Date("1900-01-01")}
            />
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="text-lg font-semibold">Residential status</h3>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="residentialStatus">Hosteler or Day Scholar</Label>
            <Select
              value={watch("residentialStatus") || "Day Scholar"}
              onValueChange={(value) => setValue("residentialStatus", value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select residential status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Day Scholar">Day Scholar</SelectItem>
                <SelectItem value="Hosteler">Hosteler</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Hosteler opts this student into the hostel for this year. Room is allocated later
              under Hostel → Student Allocations.
            </p>
          </div>
        </div>
      </div>

      {/* Transport Details */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold">Transport Details</h3>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="modeOfTransport">Mode of Transport</Label>
            <Select
              value={watch("modeOfTransport")}
              onValueChange={(value) => {
                setValue("modeOfTransport", value)
                if (value !== SCHOOL_TRANSPORT_VALUE) {
                  setValue("pickupPointId", "")
                }
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select transport mode" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="School Bus">School Transport</SelectItem>
                <SelectItem value="Private Transport">Private Transport</SelectItem>
                <SelectItem value="Walking">Walking</SelectItem>
                <SelectItem value="Bicycle">Bicycle</SelectItem>
                <SelectItem value="Public Transport">Public Transport</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              School Transport opts this student into the school bus for this year. Pickup can
              be set now; the vehicle comes from that stop&apos;s route.
            </p>
          </div>

          {isSchoolTransport ? (
            <div className="space-y-2">
              <Label htmlFor="pickupPointId">Pickup Point</Label>
              <Select
                value={watch("pickupPointId") || "__none"}
                onValueChange={(value) => setValue("pickupPointId", value === "__none" ? "" : value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Assign later" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">Assign later</SelectItem>
                  {pickupPoints.map((point: { id: string; name: string; route?: { name: string } | null }) => (
                    <SelectItem key={point.id} value={point.id}>
                      {point.name}
                      {point.route?.name ? ` · ${point.route.name}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Optional. Leave empty to show as Unassigned until a stop is chosen under
                Transportation → Assignments.
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
