"use client"

import { useEffect, useMemo, useState } from "react"
import { useFormContext } from "react-hook-form"
import { Building2, Layers, DoorOpen } from "lucide-react"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useBuildings, useRooms } from "@/hooks/use-buildings"
import { useSections } from "@/hooks/use-sections"
import type { Building, Floor, Room } from "@/lib/api/buildings"
import type { Section } from "@/lib/api/sections"

interface RoomSelectorProps {
  /** The field name in the form to store the selected roomId */
  fieldName?: string
  /** Optional initial roomId to pre-select (for edit mode) */
  initialRoomId?: string
  /**
   * When editing a section, pass its id so its current classroom stays selectable
   * even though it is already assigned.
   */
  excludeSectionId?: string
  /** Whether the field is required */
  required?: boolean
  /** Custom labels for the dropdowns */
  labels?: {
    building?: string
    floor?: string
    room?: string
  }
}

export function RoomSelector({
  fieldName = "roomId",
  initialRoomId,
  excludeSectionId,
  required = false,
  labels,
}: RoomSelectorProps) {
  const { data: buildingsData, isLoading: buildingsLoading } = useBuildings()
  const { data: sectionsData } = useSections()
  const { setValue, formState: { errors } } = useFormContext()

  const buildings: Building[] = buildingsData?.data ?? []
  const sections: Section[] = useMemo(() => {
    const payload = (sectionsData as any)?.data
    if (Array.isArray(payload?.rows)) return payload.rows as Section[]
    if (Array.isArray(payload)) return payload as Section[]
    if (Array.isArray(sectionsData)) return sectionsData as Section[]
    return []
  }, [sectionsData])

  /** roomId -> section display label for rooms already dedicated to another section */
  const occupiedRooms = useMemo(() => {
    const map = new Map<string, string>()
    for (const section of sections) {
      if (!section.roomId) continue
      if (excludeSectionId && section.id === excludeSectionId) continue
      const gradeName = section.grade?.gradeName
      const label = gradeName
        ? `${gradeName} - ${section.sectionName}`
        : section.sectionName
      map.set(section.roomId, label)
    }
    return map
  }, [sections, excludeSectionId])

  const [selectedBuildingId, setSelectedBuildingId] = useState<string>("")
  const [selectedFloorId, setSelectedFloorId] = useState<string>("")
  const [selectedRoomId, setSelectedRoomId] = useState<string>(initialRoomId ?? "")

  // On mount, if initialRoomId is provided, resolve the building/floor hierarchy
  useEffect(() => {
    if (initialRoomId && buildings.length > 0) {
      // Find which room this is by checking all floors
      for (const building of buildings) {
        for (const floor of building.floors ?? []) {
          const room = floor.rooms?.find((r) => r.id === initialRoomId)
          if (room) {
            setSelectedBuildingId(building.id)
            setSelectedFloorId(floor.id)
            setSelectedRoomId(room.id)
            setValue(fieldName, room.id)
            return
          }
        }
      }
    }
  }, [initialRoomId, buildings, fieldName, setValue])

  const selectedBuilding = buildings.find((b) => b.id === selectedBuildingId)
  const floors: Floor[] = selectedBuilding?.floors ?? []
  const { data: roomsData, isLoading: roomsLoading } = useRooms(selectedFloorId || undefined)
  const roomsFromFloor: Room[] = (selectedBuilding?.floors ?? []).find((f) => f.id === selectedFloorId)?.rooms ?? []
  const roomsFromApi: Room[] = Array.isArray(roomsData)
    ? roomsData
    : Array.isArray((roomsData as { data?: Room[] } | undefined)?.data)
      ? ((roomsData as { data: Room[] }).data)
      : []
  const rooms: Room[] = roomsFromApi.length > 0 ? roomsFromApi : roomsFromFloor
  const visibleRooms = rooms.filter((room) => !room.status || room.status === "active")

  const handleBuildingChange = (buildingId: string) => {
    setSelectedBuildingId(buildingId)
    setSelectedFloorId("")
    setSelectedRoomId("")
    setValue(fieldName, "")
  }

  const handleFloorChange = (floorId: string) => {
    setSelectedFloorId(floorId)
    setSelectedRoomId("")
    setValue(fieldName, "")
  }

  const handleRoomChange = (roomId: string) => {
    if (occupiedRooms.has(roomId)) return
    setSelectedRoomId(roomId)
    setValue(fieldName, roomId, { shouldValidate: true })
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-muted-foreground" />
            <span>{labels?.building ?? "Building"}</span>
            {required && <span className="text-destructive">*</span>}
          </div>
        </Label>
        <Select
          value={selectedBuildingId}
          onValueChange={handleBuildingChange}
          disabled={buildingsLoading}
        >
          <SelectTrigger>
            <SelectValue placeholder={buildingsLoading ? "Loading buildings..." : "Select a building"} />
          </SelectTrigger>
          <SelectContent>
            {buildings.map((building) => (
              <SelectItem key={building.id} value={building.id}>
                {building.name}
                {building.code ? ` (${building.code})` : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label>
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-muted-foreground" />
            <span>{labels?.floor ?? "Floor"}</span>
          </div>
        </Label>
        <Select
          value={selectedFloorId}
          onValueChange={handleFloorChange}
          disabled={!selectedBuildingId}
        >
          <SelectTrigger>
            <SelectValue placeholder={!selectedBuildingId ? "Select a building first" : "Select a floor"} />
          </SelectTrigger>
          <SelectContent>
            {floors.map((floor) => (
              <SelectItem key={floor.id} value={floor.id}>
                {floor.name ?? `Floor ${floor.floorNumber}`}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label>
          <div className="flex items-center gap-2">
            <DoorOpen className="h-4 w-4 text-muted-foreground" />
            <span>{labels?.room ?? "Room"}</span>
            {required && <span className="text-destructive">*</span>}
          </div>
        </Label>
        <Select
          value={selectedRoomId}
          onValueChange={handleRoomChange}
          disabled={!selectedFloorId}
        >
          <SelectTrigger>
            <SelectValue
              placeholder={
                !selectedFloorId
                  ? "Select a floor first"
                  : roomsLoading
                    ? "Loading rooms..."
                    : visibleRooms.length === 0
                      ? "No rooms on this floor"
                      : "Select a room"
              }
            />
          </SelectTrigger>
          <SelectContent>
            {visibleRooms.length === 0 && selectedFloorId && !roomsLoading ? (
              <div className="px-2 py-4 text-center text-sm text-muted-foreground">
                No rooms found for this floor.
              </div>
            ) : null}
            {visibleRooms.map((room) => {
                const occupiedBy = occupiedRooms.get(room.id)
                return (
                  <SelectItem key={room.id} value={room.id} disabled={Boolean(occupiedBy)}>
                    {room.roomNumber || room.id}
                    {room.roomName ? ` - ${room.roomName}` : ""}
                    {room.capacity != null ? ` (${room.capacity})` : ""}
                    {occupiedBy ? ` — assigned to ${occupiedBy}` : ""}
                  </SelectItem>
                )
              })}
          </SelectContent>
        </Select>
        {errors[fieldName] && (
          <p className="text-sm text-destructive">{String(errors[fieldName]?.message ?? "")}</p>
        )}
        {occupiedRooms.size > 0 && (
          <p className="text-xs text-muted-foreground">
            Rooms already assigned to another section are disabled.
          </p>
        )}
      </div>
    </div>
  )
}
