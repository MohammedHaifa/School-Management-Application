"use client"

import { useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { motion } from "framer-motion"
import {
  BookOpen,
  Layers,
  Plus,
  MoreHorizontal,
  Pencil,
  Trash2,
  LayoutGrid,
  ArrowLeft,
  User,
  DoorOpen,
  ListOrdered,
} from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Can } from "@/components/shared/can"
import { useCourse } from "@/hooks/use-courses"
import { CreateGradeDialog } from "@/components/grades/create-grade-dialog"
import { EditGradeDialog } from "@/components/grades/edit-grade-dialog"
import { DeleteGradeDialog } from "@/components/grades/delete-grade-dialog"
import { CreateSectionDialog } from "@/components/sections/create-section-dialog"
import { EditSectionDialog } from "@/components/sections/edit-section-dialog"
import { DeleteSectionDialog } from "@/components/sections/delete-section-dialog"
import { GenerateRollNumbersDialog } from "@/components/sections/generate-roll-numbers-dialog"
import type { CourseDetail, CourseGradeNested, CourseSectionSummary } from "@/lib/api/courses"
import type { Section } from "@/lib/api/sections"

export default function CourseDetailPage() {
  const params = useParams()
  const router = useRouter()
  const courseId = params.courseId as string
  const { data, isLoading } = useCourse(courseId)

  const course = ((data as any)?.data || data) as CourseDetail | undefined

  const [isCreateGradeOpen, setIsCreateGradeOpen] = useState(false)
  const [isEditGradeOpen, setIsEditGradeOpen] = useState(false)
  const [isDeleteGradeOpen, setIsDeleteGradeOpen] = useState(false)
  const [selectedGrade, setSelectedGrade] = useState<CourseGradeNested | null>(null)

  const [isCreateSectionOpen, setIsCreateSectionOpen] = useState(false)
  const [isEditSectionOpen, setIsEditSectionOpen] = useState(false)
  const [isDeleteSectionOpen, setIsDeleteSectionOpen] = useState(false)
  const [isRollNumbersOpen, setIsRollNumbersOpen] = useState(false)
  const [selectedSection, setSelectedSection] = useState<CourseSectionSummary | null>(null)
  const [createSectionGrade, setCreateSectionGrade] = useState<CourseGradeNested | null>(null)

  const handleEditGrade = (grade: CourseGradeNested) => {
    setSelectedGrade(grade)
    setIsEditGradeOpen(true)
  }

  const handleDeleteGrade = (grade: CourseGradeNested) => {
    setSelectedGrade(grade)
    setIsDeleteGradeOpen(true)
  }

  const handleCreateSection = (grade: CourseGradeNested) => {
    setCreateSectionGrade(grade)
    setIsCreateSectionOpen(true)
  }

  const handleEditSection = (section: CourseSectionSummary, grade: CourseGradeNested) => {
    setSelectedSection(section)
    setSelectedGrade(grade)
    setIsDeleteSectionOpen(false)
    setIsRollNumbersOpen(false)
    setIsEditSectionOpen(true)
  }

  const handleAssignRollNumbers = (section: CourseSectionSummary, grade: CourseGradeNested) => {
    setSelectedSection(section)
    setSelectedGrade(grade)
    setIsEditSectionOpen(false)
    setIsDeleteSectionOpen(false)
    setIsRollNumbersOpen(true)
  }

  const handleDeleteSection = (section: CourseSectionSummary, grade: CourseGradeNested) => {
    setSelectedSection(section)
    setSelectedGrade(grade)
    setIsEditSectionOpen(false)
    setIsRollNumbersOpen(false)
    setIsDeleteSectionOpen(true)
  }

  const sectionAsSection = (s: CourseSectionSummary, grade: CourseGradeNested): Section =>
    ({
      id: s.id,
      tenantId: s.tenantId || "",
      gradeId: s.gradeId || grade.id,
      sectionName: s.sectionName,
      roomId: s.roomId,
      sectionInChargeId: s.sectionInChargeId,
      createdAt: s.createdAt || "",
      updatedAt: s.updatedAt || "",
      grade: {
        id: grade.id,
        gradeName: grade.gradeName,
        courseId: courseId,
      },
      room: s.room
        ? {
            id: s.room.id,
            roomNumber: s.room.roomNumber,
            roomName: s.room.roomName,
            roomType: "classroom",
            capacity: 0,
            floor: {
              id: "",
              floorNumber: 0,
              building: { id: "", name: "" },
            },
          }
        : null,
      sectionInCharge: s.sectionInCharge || null,
    }) as Section

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    )
  }

  if (!course) {
    return (
      <div className="space-y-6">
        <Button variant="ghost" onClick={() => router.push("/courses")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>
        <p className="text-muted-foreground">Course not found.</p>
      </div>
    )
  }

  const grades = Array.isArray(course.grades) ? course.grades : []
  const gradeCount = course.gradeCount ?? grades.length
  const sectionCount =
    course.sectionCount ?? grades.reduce((sum, g) => sum + (g.sections?.length || 0), 0)

  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Academic Structure", href: "/courses" },
          { label: course.courseName },
        ]}
      />
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="space-y-6"
      >
        <PageHeader
          title={course.courseName}
          description={
            [
              course.platformSyllabus?.name ? `Curriculum: ${course.platformSyllabus.name}` : null,
              course.description || "Grades and sections for this course",
            ]
              .filter(Boolean)
              .join(" · ")
          }
        >
          <Button variant="ghost" onClick={() => router.push("/courses")}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Courses
          </Button>
          <Can permission="grades:write">
            <Button onClick={() => setIsCreateGradeOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Grade
            </Button>
          </Can>
        </PageHeader>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Grades</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <Layers className="h-5 w-5 text-primary" />
                <span className="text-2xl font-bold">{gradeCount}</span>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Sections</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <LayoutGrid className="h-5 w-5 text-primary" />
                <span className="text-2xl font-bold">{sectionCount}</span>
              </div>
            </CardContent>
          </Card>
        </div>

        {grades.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Layers className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-lg font-medium">No grades yet</p>
              <p className="text-sm text-muted-foreground mb-4 text-center max-w-sm">
                Add grades under this course, then add sections under each grade.
              </p>
              <Can permission="grades:write">
                <Button onClick={() => setIsCreateGradeOpen(true)}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Grade
                </Button>
              </Can>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {grades.map((grade) => (
              <motion.div
                key={grade.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
              >
                <Card>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 shrink-0">
                          <Layers className="h-5 w-5 text-primary" />
                        </div>
                        <div className="min-w-0">
                          <CardTitle className="text-base truncate">{grade.gradeName}</CardTitle>
                          <p className="text-sm text-muted-foreground">
                            {grade.sections?.length || 0} sections
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Can permission="sections:write">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleCreateSection(grade)}
                          >
                            <Plus className="mr-1 h-3.5 w-3.5" />
                            Add Section
                          </Button>
                        </Can>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <Can permission="grades:edit">
                              <DropdownMenuItem onClick={() => handleEditGrade(grade)}>
                                <Pencil className="mr-2 h-4 w-4" />
                                Edit Grade
                              </DropdownMenuItem>
                            </Can>
                            <DropdownMenuSeparator />
                            <Can permission="grades:delete">
                              <DropdownMenuItem
                                className="text-destructive focus:text-destructive"
                                onClick={() => handleDeleteGrade(grade)}
                              >
                                <Trash2 className="mr-2 h-4 w-4" />
                                Delete Grade
                              </DropdownMenuItem>
                            </Can>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  </CardHeader>

                  {grade.sections && grade.sections.length > 0 ? (
                    <CardContent>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                        {grade.sections.map((section) => (
                          <div
                            key={section.id}
                            className="group relative rounded-lg border bg-card p-3 hover:shadow-md transition-all"
                          >
                            <div className="flex items-start justify-between gap-1">
                              <div className="flex items-center gap-2 min-w-0">
                                <LayoutGrid className="h-4 w-4 text-primary shrink-0" />
                                <p className="font-medium text-sm truncate">{section.sectionName}</p>
                              </div>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                                  >
                                    <MoreHorizontal className="h-3 w-3" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <Can permission="sections:edit">
                                    <DropdownMenuItem
                                      onSelect={() => handleEditSection(section, grade)}
                                    >
                                      <Pencil className="mr-2 h-4 w-4" />
                                      Edit
                                    </DropdownMenuItem>
                                  </Can>
                                  <DropdownMenuItem
                                    onSelect={() => handleAssignRollNumbers(section, grade)}
                                  >
                                    <ListOrdered className="mr-2 h-4 w-4" />
                                    Auto assign roll numbers
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  <Can permission="sections:delete">
                                    <DropdownMenuItem
                                      className="text-destructive focus:text-destructive"
                                      onSelect={() => handleDeleteSection(section, grade)}
                                    >
                                      <Trash2 className="mr-2 h-4 w-4" />
                                      Delete
                                    </DropdownMenuItem>
                                  </Can>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                            <div className="mt-2 space-y-1">
                              {section.sectionInCharge?.fullName ? (
                                <p className="text-xs text-muted-foreground flex items-center gap-1 truncate">
                                  <User className="h-3 w-3 shrink-0" />
                                  {section.sectionInCharge.fullName}
                                </p>
                              ) : null}
                              {section.room ? (
                                <p className="text-xs text-muted-foreground flex items-center gap-1 truncate">
                                  <DoorOpen className="h-3 w-3 shrink-0" />
                                  {section.room.roomNumber}
                                  {section.room.roomName ? ` · ${section.room.roomName}` : ""}
                                </p>
                              ) : null}
                              {!section.sectionInCharge && !section.room ? (
                                <Badge variant="outline" className="text-[10px]">
                                  No room / in-charge
                                </Badge>
                              ) : null}
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  ) : (
                    <CardContent>
                      <div className="flex flex-col items-center justify-center py-6 text-center">
                        <LayoutGrid className="h-8 w-8 text-muted-foreground mb-2" />
                        <p className="text-sm text-muted-foreground">No sections in this grade</p>
                        <Can permission="sections:write">
                          <Button
                            variant="link"
                            size="sm"
                            onClick={() => handleCreateSection(grade)}
                          >
                            Add Section
                          </Button>
                        </Can>
                      </div>
                    </CardContent>
                  )}
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </motion.div>

      <CreateGradeDialog
        open={isCreateGradeOpen}
        onOpenChange={setIsCreateGradeOpen}
        courseId={courseId}
        courseName={course.courseName}
        lockCourse
      />
      <EditGradeDialog
        open={isEditGradeOpen}
        onOpenChange={setIsEditGradeOpen}
        grade={
          selectedGrade
            ? {
                id: selectedGrade.id,
                tenantId: selectedGrade.tenantId || "",
                courseId: selectedGrade.courseId || courseId,
                gradeName: selectedGrade.gradeName,
                createdAt: selectedGrade.createdAt || "",
                updatedAt: selectedGrade.updatedAt || "",
                course: { courseName: course.courseName },
              }
            : null
        }
        courseName={course.courseName}
        lockCourse
      />
      <DeleteGradeDialog
        open={isDeleteGradeOpen}
        onOpenChange={setIsDeleteGradeOpen}
        grade={selectedGrade ? { id: selectedGrade.id, gradeName: selectedGrade.gradeName } : null}
      />

      <CreateSectionDialog
        open={isCreateSectionOpen}
        onOpenChange={setIsCreateSectionOpen}
        gradeId={createSectionGrade?.id}
        gradeName={createSectionGrade?.gradeName}
        courseId={courseId}
        courseName={course.courseName}
        lockHierarchy
      />
      <EditSectionDialog
        open={isEditSectionOpen}
        onOpenChange={setIsEditSectionOpen}
        section={
          selectedSection && selectedGrade
            ? sectionAsSection(selectedSection, selectedGrade)
            : null
        }
        courseName={course.courseName}
        gradeName={selectedGrade?.gradeName}
        lockHierarchy
      />
      <DeleteSectionDialog
        open={isDeleteSectionOpen}
        onOpenChange={setIsDeleteSectionOpen}
        section={
          selectedSection && selectedGrade
            ? sectionAsSection(selectedSection, selectedGrade)
            : null
        }
      />
      <GenerateRollNumbersDialog
        open={isRollNumbersOpen}
        onOpenChange={setIsRollNumbersOpen}
        section={
          selectedSection && selectedGrade
            ? sectionAsSection(selectedSection, selectedGrade)
            : null
        }
      />
    </>
  )
}
