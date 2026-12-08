"use client"

import { useEffect, useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { ArrowLeft, ListOrdered, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { createSalaryComponent, getSalaryComponent, updateSalaryComponent } from "@/lib/api/payroll"
import { toast } from "@/components/ui/sonner"
import { useQueryClient } from "@tanstack/react-query"

const COMPONENT_TYPES = [
  { value: "EARNING", label: "Earning" },
  { value: "DEDUCTION", label: "Deduction" },
]

export function SalaryComponentForm({ componentId }: { componentId?: string }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const isEdit = Boolean(componentId)
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [type, setType] = useState("EARNING")
  const [sortOrder, setSortOrder] = useState(0)
  const [isActive, setIsActive] = useState(true)
  const [loading, setLoading] = useState(isEdit)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!componentId) return
    let cancelled = false
    ;(async () => {
      try {
        const response = await getSalaryComponent(componentId)
        const row = response?.data || response
        if (cancelled || !row) return
        setName(row.name || "")
        setDescription(row.description || "")
        setType(row.type || "EARNING")
        setSortOrder(Number(row.sortOrder) || 0)
        setIsActive(row.isActive !== false)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Could not load salary head")
        router.push("/payroll/salary-components")
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [componentId, router])

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) {
      toast.error("Enter a name, for example Basic or HRA.")
      return
    }
    setSaving(true)
    try {
      if (isEdit && componentId) {
        await updateSalaryComponent(componentId, {
          name: name.trim(),
          description: description.trim() || undefined,
          type,
          sortOrder,
          isActive,
        })
        toast.success("Salary head updated")
      } else {
        await createSalaryComponent({
          name: name.trim(),
          description: description.trim() || undefined,
          type,
          sortOrder,
        })
        toast.success("Salary head created")
      }
      await queryClient.invalidateQueries({ queryKey: ["salary-components"] })
      router.push("/payroll/salary-components")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save salary head")
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        Loading salary head…
      </div>
    )
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => router.push("/payroll/salary-components")}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{isEdit ? "Edit salary head" : "Add salary head"}</h1>
          <p className="text-sm text-muted-foreground">
            {isEdit ? "Update this earning or deduction used on staff packages." : "Create a reusable earning or deduction such as Basic, HRA, or PF."}
          </p>
        </div>
      </div>

      <Card className="max-w-2xl">
        <form onSubmit={onSubmit}>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                <ListOrdered className="h-5 w-5 text-primary" />
              </div>
              <div>
                <CardTitle>{isEdit ? "Salary head details" : "New salary head"}</CardTitle>
                <CardDescription>These heads are assigned amounts on Staff Salary.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">
                Name <span className="text-destructive">*</span>
              </Label>
              <Input id="name" value={name} maxLength={80} onChange={(event) => setName(event.target.value)} placeholder="e.g. Basic Salary" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Input
                id="description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Optional"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Type</Label>
                <Select value={type} onValueChange={setType}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {COMPONENT_TYPES.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="sortOrder">Sort order</Label>
                <Input
                  id="sortOrder"
                  type="number"
                  value={sortOrder}
                  onChange={(event) => setSortOrder(Number(event.target.value))}
                />
              </div>
            </div>
            {isEdit && (
              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={isActive ? "active" : "inactive"} onValueChange={(value) => setIsActive(value === "active")}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </CardContent>
          <CardFooter className="justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => router.push("/payroll/salary-components")}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving || !name.trim()}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isEdit ? "Save changes" : "Create salary head"}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </motion.div>
  )
}
