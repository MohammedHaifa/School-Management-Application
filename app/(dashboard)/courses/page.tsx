"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import Link from "next/link"
import { BookOpen, Plus, MoreHorizontal, Pencil, Trash2, Layers, LayoutGrid } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { EmptyState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useCourses } from "@/hooks/use-courses"
import { CreateCourseDialog } from "@/components/courses/create-course-dialog"
import { EditCourseDialog } from "@/components/courses/edit-course-dialog"
import { DeleteCourseDialog } from "@/components/courses/delete-course-dialog"
import { Can } from "@/components/shared/can"
import type { Course } from "@/lib/api/courses"

export default function CoursesPage() {
  const { data, isLoading } = useCourses()

  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null)

  const courses = (data?.data?.rows || []) as Course[]

  const handleEdit = (course: Course, e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setSelectedCourse(course)
    setIsEditOpen(true)
  }

  const handleDelete = (course: Course, e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setSelectedCourse(course)
    setIsDeleteOpen(true)
  }

  return (
    <>
      <Breadcrumbs items={[{ label: "Academic Structure" }]} />
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="space-y-6"
      >
        <PageHeader
          title="Academic Structure"
          description="Manage courses, grades, and sections in one place — like building blocks"
        >
          <Can permission="courses:write">
            <Button onClick={() => setIsCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Course
            </Button>
          </Can>
        </PageHeader>

        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          </div>
        ) : courses.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No courses yet"
            description="Start by adding a course (e.g. High School, Primary). Then open it to add grades and sections."
            action={{
              label: "Add Course",
              onClick: () => setIsCreateOpen(true),
            }}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {courses.map((course) => (
              <motion.div
                key={course.id}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.2 }}
              >
                <Link href={`/courses/${course.id}`}>
                  <Card className="group cursor-pointer hover:shadow-lg transition-all duration-200 h-full">
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 group-hover:bg-primary/15 transition-colors shrink-0">
                            <BookOpen className="h-6 w-6 text-primary" />
                          </div>
                          <div className="min-w-0">
                            <CardTitle className="text-lg truncate">{course.courseName}</CardTitle>
                            {course.platformSyllabus?.name ? (
                              <p className="text-xs text-primary mt-0.5 truncate">
                                {course.platformSyllabus.name}
                              </p>
                            ) : null}
                            {course.description ? (
                              <p className="text-sm text-muted-foreground line-clamp-2 mt-0.5">
                                {course.description}
                              </p>
                            ) : null}
                          </div>
                        </div>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild onClick={(e) => e.preventDefault()}>
                            <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0">
                              <MoreHorizontal className="h-4 w-4" />
                              <span className="sr-only">Open menu</span>
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" onClick={(e) => e.preventDefault()}>
                            <Can permission="courses:edit">
                              <DropdownMenuItem onClick={(e) => handleEdit(course, e as any)}>
                                <Pencil className="mr-2 h-4 w-4" />
                                Edit
                              </DropdownMenuItem>
                            </Can>
                            <DropdownMenuSeparator />
                            <Can permission="courses:delete">
                              <DropdownMenuItem
                                className="text-destructive focus:text-destructive"
                                onClick={(e) => handleDelete(course, e as any)}
                              >
                                <Trash2 className="mr-2 h-4 w-4" />
                                Delete
                              </DropdownMenuItem>
                            </Can>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center gap-4 text-sm text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5">
                          <Layers className="h-4 w-4" />
                          {course.gradeCount ?? 0} grades
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <LayoutGrid className="h-4 w-4" />
                          {course.sectionCount ?? 0} sections
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              </motion.div>
            ))}
          </div>
        )}
      </motion.div>

      <CreateCourseDialog open={isCreateOpen} onOpenChange={setIsCreateOpen} />
      <EditCourseDialog
        open={isEditOpen}
        onOpenChange={setIsEditOpen}
        course={selectedCourse}
      />
      <DeleteCourseDialog
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        course={selectedCourse}
      />
    </>
  )
}
