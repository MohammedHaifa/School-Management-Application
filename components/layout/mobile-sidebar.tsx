"use client"

import { useEffect } from "react"
import { usePathname } from "next/navigation"
import { X } from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import { Button } from "@/components/ui/button"
import { SidebarNav } from "./sidebar-nav"
import { SidebarBrand } from "./app-brand"
import { useUIStore } from "@/stores/ui-store"
import { useIsRtl } from "@/lib/i18n/use-translations"

export function MobileSidebar() {
  const pathname = usePathname()
  const { mobileSidebarOpen, setMobileSidebarOpen } = useUIStore()
  const isRtl = useIsRtl()
  const offscreenX = isRtl ? 280 : -280

  // Close mobile sidebar on route change
  useEffect(() => {
    setMobileSidebarOpen(false)
  }, [pathname, setMobileSidebarOpen])

  return (
    <AnimatePresence>
      {mobileSidebarOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 bg-background/80 backdrop-blur-sm lg:hidden"
            onClick={() => setMobileSidebarOpen(false)}
          />

          {/* Sidebar */}
          <motion.aside
            initial={{ x: offscreenX }}
            animate={{ x: 0 }}
            exit={{ x: offscreenX }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className="fixed start-0 top-0 z-50 flex h-screen w-[280px] flex-col border-e border-sidebar-border bg-sidebar lg:hidden"
          >
            {/* Header */}
            <div className="flex h-16 items-center justify-between border-b border-sidebar-border px-4">
              <SidebarBrand showName />
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-sidebar-foreground/70"
                onClick={() => setMobileSidebarOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            {/* Navigation */}
            <SidebarNav collapsed={false} />
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}
