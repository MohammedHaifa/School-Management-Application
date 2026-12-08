"use client"

import { useState } from "react"
import { Plus, Shield } from "lucide-react"
import { motion } from "framer-motion"

import { PageHeader } from "@/components/shared/page-header"
import { Can } from "@/components/shared/can"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/shared/empty-state"
import { RolesTable } from "@/components/roles/roles-table"
import { RoleDialog } from "@/components/roles/role-dialog"
import { useRoles } from "@/hooks/use-roles"
import type { Role } from "@/lib/api/roles"

export default function RolesPage() {
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const { data, isLoading } = useRoles()

  const roles: Role[] = Array.isArray(data) ? data : []

  return (
    <div className="space-y-8">
      <PageHeader
        title="Roles & Permissions"
        description="Review every default role against the product matrix, then confirm each role can open the screens it should and is blocked from the rest."
      >
        <Can permission="roles:write">
          <Button onClick={() => setIsCreateOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Create Role
          </Button>
        </Can>
      </PageHeader>
      <p className="text-sm text-muted-foreground">
        Open each role below and compare its permissions with the product matrix in{" "}
        <code className="text-xs">docs/rbac-role-test-matrix.md</code>. File a follow-up bug for any extra or missing verb.
      </p>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
        {!isLoading && roles.length === 0 ? (
          <EmptyState
            icon={Shield}
            title="No roles found"
            description="Get started by creating your first role with specific permissions."
            action={{
              label: "Create Role",
              onClick: () => setIsCreateOpen(true),
            }}
          />
        ) : (
          <RolesTable roles={roles} isLoading={isLoading} />
        )}
      </motion.div>

      <RoleDialog open={isCreateOpen} onOpenChange={setIsCreateOpen} mode="create" />
    </div>
  )
}
