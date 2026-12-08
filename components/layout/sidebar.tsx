"use client"

import { ChevronLeft, ChevronRight } from "lucide-react"
import { motion } from "framer-motion"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { SidebarNav } from "./sidebar-nav"
import { SidebarBrand } from "./app-brand"
import { useUIStore } from "@/stores/ui-store"

export function Sidebar() {
  const { sidebarCollapsed, toggleSidebar } = useUIStore()

  return (
    <motion.aside
      initial={false}
      animate={{ width: sidebarCollapsed ? 72 : 260 }}
      transition={{ duration: 0.2, ease: "easeInOut" }}
      className={cn(
        "fixed start-0 top-0 z-30 flex h-screen flex-col border-e border-sidebar-border bg-sidebar shadow-[1px_0_4px_rgba(0,0,0,0.04),2px_0_8px_rgba(0,0,0,0.04)] rtl:shadow-[-1px_0_4px_rgba(0,0,0,0.04),-2px_0_8px_rgba(0,0,0,0.04)]",
        "hidden lg:flex",
      )}
    >
      {/* Header */}
      <div className="flex h-16 items-center justify-between border-b border-sidebar-border px-4">
        <SidebarBrand collapsed={sidebarCollapsed} />
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 shrink-0 text-sidebar-foreground/70 hover:text-sidebar-foreground"
          onClick={toggleSidebar}
        >
          {sidebarCollapsed ? (
            <ChevronRight className="h-4 w-4 rtl:rotate-180" />
          ) : (
            <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
          )}
        </Button>
      </div>

      {/* Navigation */}
      <SidebarNav collapsed={sidebarCollapsed} />

      {/* Footer */}
      {!sidebarCollapsed && (
        <div className="border-t border-sidebar-border p-4">
          <p className="text-xs text-sidebar-foreground/50 text-center">EduX</p>
        </div>
      )}
    </motion.aside>
  )
}
