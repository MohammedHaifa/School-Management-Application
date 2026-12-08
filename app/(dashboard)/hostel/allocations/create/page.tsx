"use client"

import { Suspense, useMemo, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { motion } from "framer-motion"
import { ArrowLeft, BedDouble, Loader2 } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { StudentSearch } from "@/components/shared/student-search"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { HostelFeeQuoteCard } from "@/components/hostel/hostel-fee-quote"
import { toast } from "@/components/ui/sonner"
import { useAcademicYears } from "@/hooks/use-academic-years"
import { useCreateHostelAllocation, useHostelBlocks, useHostelFloors, useHostelFeePreview, useHostelRooms, useHostelSections } from "@/hooks/use-hostel"
import { unwrapList } from "@/lib/api/hostel"

const asList = unwrapList

function AllocateStudentForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const create = useCreateHostelAllocation()
  const academicYears = useAcademicYears()
  const yearList = asList<{ id: string; name: string; status: string }>(academicYears.data)
  const activeYear = yearList.find((year) => year.status === "active") || null

  const [enrollmentId, setEnrollmentId] = useState(searchParams.get("enrollmentId") || "")
  const [blockId, setBlockId] = useState("")
  const [floorId, setFloorId] = useState("")
  const [roomId, setRoomId] = useState("")
  const [sectionId, setSectionId] = useState("")

  const blocks = useHostelBlocks()
  const floors = useHostelFloors(blockId || undefined)
  const rooms = useHostelRooms(floorId ? { floorId } : undefined)
  const sections = useHostelSections()
  const { data: feePreview, isFetching: feePreviewLoading } = useHostelFeePreview(
    { enrollmentId: enrollmentId || undefined, roomId: roomId || undefined },
    Boolean(roomId || enrollmentId),
  )

  const blockList = asList<{ id: string; name: string }>(blocks.data)
  const floorList = asList<{ id: string; floorNumber: number; name?: string | null; _count?: { rooms: number } }>(floors.data)
  const roomList = asList<{
    id: string
    roomNumber: string
    capacity: number
    roomType?: { name: string }
    _count?: { studentAllocations: number }
  }>(rooms.data)
  const sectionList = asList<{ id: string; section?: { sectionName?: string } }>(sections.data)

  const roomOptions = useMemo(
    () =>
      roomList.map((room) => {
        const occupied = room._count?.studentAllocations ?? 0
        return { ...room, occupied, full: occupied >= room.capacity }
      }),
    [roomList],
  )

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!enrollmentId || !roomId) return
    try {
      const result = await create.mutateAsync({
        enrollmentId,
        roomId,
        sectionId: sectionId || null,
        academicYearId: activeYear?.id || "",
        applyHostelFee: feePreview?.amount != null,
      })
      const allocation = result && "data" in result ? result.data : result
      const hostelFee = allocation?.hostelFee
      if (hostelFee?.applyError) {
        toast.error(hostelFee.applyError)
      } else if (hostelFee?.applied && hostelFee.newAmount != null) {
        toast.success(`Hostel fee set to ₹${Number(hostelFee.newAmount).toLocaleString("en-IN")}`)
      }
      router.push("/hostel/allocations")
    } catch {
      // hook toasts the failure
    }
  }

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "Hostel", href: "/hostel/blocks" },
          { label: "Allocations", href: "/hostel/allocations" },
          { label: "Allocate student" },
        ]}
      />
      <PageHeader
        title="Allocate student"
        description={`Only hostelers are listed. Allocating a priced room sets the Hostel line on their student fee${activeYear?.name ? ` for ${activeYear.name}` : ""}.`}
      >
        <Button variant="outline" onClick={() => router.push("/hostel/allocations")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>
      </PageHeader>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
        <form onSubmit={handleSubmit} className="max-w-2xl space-y-6">
          <Card>
            <CardHeader className="px-6 py-4">
              <div className="flex items-center gap-2">
                <BedDouble className="h-5 w-5 text-primary" />
                <span className="font-semibold">Allocation details</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-4 px-6 pb-6 pt-0">
              <StudentSearch
                value={enrollmentId}
                required
                extraFilters={{ hostelOptedIn: "true" }}
                hint="Only hostelers assigned to you are listed."
                onSelect={(enrollment) => setEnrollmentId(enrollment?.id || "")}
              />

              <div className="space-y-2">
                <Label>Hostel block *</Label>
                <Select value={blockId} onValueChange={(value) => { setBlockId(value); setFloorId(""); setRoomId("") }}>
                  <SelectTrigger><SelectValue placeholder="Select block" /></SelectTrigger>
                  <SelectContent>
                    {blockList.map((block) => (
                      <SelectItem key={block.id} value={block.id}>{block.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Floor *</Label>
                <Select value={floorId} onValueChange={(value) => { setFloorId(value); setRoomId("") }} disabled={!blockId}>
                  <SelectTrigger><SelectValue placeholder="Select floor" /></SelectTrigger>
                  <SelectContent>
                    {floorList.map((floor) => (
                      <SelectItem key={floor.id} value={floor.id}>
                        Floor {floor.floorNumber}{floor.name ? ` · ${floor.name}` : ""} ({floor._count?.rooms ?? 0} rooms)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Room *</Label>
                <Select value={roomId} onValueChange={setRoomId} disabled={!floorId}>
                  <SelectTrigger><SelectValue placeholder="Select room" /></SelectTrigger>
                  <SelectContent>
                    {roomOptions.map((room) => (
                      <SelectItem key={room.id} value={room.id} disabled={room.full}>
                        {room.roomNumber} ({room.roomType?.name}) — {room.occupied}/{room.capacity}
                        {room.full ? " · full" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Hostel section</Label>
                <Select value={sectionId || "__auto"} onValueChange={(value) => setSectionId(value === "__auto" ? "" : value)}>
                  <SelectTrigger><SelectValue placeholder="Auto from room if mapped" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__auto">Auto from room if mapped</SelectItem>
                    {sectionList.map((section) => (
                      <SelectItem key={section.id} value={section.id}>
                        {section.section?.sectionName || "Section"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <HostelFeeQuoteCard preview={feePreview} isLoading={feePreviewLoading} />
            </CardContent>
          </Card>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => router.push("/hostel/allocations")}>
              Cancel
            </Button>
            <Button type="submit" disabled={create.isPending || !enrollmentId || !roomId}>
              {create.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Allocate student
            </Button>
          </div>
        </form>
      </motion.div>
    </div>
  )
}

export default function AllocateStudentPage() {
  return (
    <Suspense fallback={<div className="text-sm text-muted-foreground">Loading…</div>}>
      <AllocateStudentForm />
    </Suspense>
  )
}
