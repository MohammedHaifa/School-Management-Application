"use client"

import { motion } from "framer-motion"
import Link from "next/link"
import { Boxes, Bus, MapPin, Route, ArrowRight, ClipboardList, Users, IndianRupee } from "lucide-react"
import { isPublicTransportRoutesEnabled } from "@/lib/transport/public-flags"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { usePermission } from "@/hooks/use-permission"

const modules = [
  {
    title: "My roster",
    description: "Vehicles assigned to you and the students riding each one.",
    icon: ClipboardList,
    href: "/transportation/my-roster",
    permission: "transport:read",
    color: "from-sky-500 to-sky-600",
    lightColor: "bg-sky-50 dark:bg-sky-950/30",
    iconColor: "text-sky-600 dark:text-sky-400",
  },
  {
    title: "Vehicle Categories",
    description: "Bus, van, car, or auto types and seat counts used when adding vehicles.",
    icon: Boxes,
    href: "/transportation/vehicle-categories",
    permission: "transport:read",
    color: "from-blue-500 to-blue-600",
    lightColor: "bg-blue-50 dark:bg-blue-950/30",
    iconColor: "text-blue-600 dark:text-blue-400",
  },
  {
    title: "Vehicles",
    description: "Register buses and assign drivers on the same page.",
    icon: Bus,
    href: "/transportation/vehicles",
    permission: "transport:read",
    color: "from-emerald-500 to-emerald-600",
    lightColor: "bg-emerald-50 dark:bg-emerald-950/30",
    iconColor: "text-emerald-600 dark:text-emerald-400",
  },
  {
    title: "Pickup Points",
    description: "Stops with a name, optional address, and GPS coordinates.",
    icon: MapPin,
    href: "/transportation/pickup-points",
    permission: "transport:read",
    color: "from-rose-500 to-rose-600",
    lightColor: "bg-rose-50 dark:bg-rose-950/30",
    iconColor: "text-rose-600 dark:text-rose-400",
  },
  {
    title: "Routes",
    description: "Build an ordered stop list and draw the blue driving path.",
    icon: Route,
    href: "/transportation/routes",
    permission: "transport:read",
    color: "from-indigo-500 to-indigo-600",
    lightColor: "bg-indigo-50 dark:bg-indigo-950/30",
    iconColor: "text-indigo-600 dark:text-indigo-400",
    flag: "routes" as const,
  },
  {
    title: "Transport fees",
    description: "Annual charges by pickup area and vehicle category.",
    icon: IndianRupee,
    href: "/transportation/fees",
    permission: "transport:read",
    color: "from-amber-500 to-amber-600",
    lightColor: "bg-amber-50 dark:bg-amber-950/30",
    iconColor: "text-amber-600 dark:text-amber-400",
  },
  {
    title: "Transport Assignments",
    description: "Link a student to a pickup point and, optionally, a vehicle.",
    icon: Users,
    href: "/transportation/assignments",
    permission: "transport:assign",
    color: "from-violet-500 to-violet-600",
    lightColor: "bg-violet-50 dark:bg-violet-950/30",
    iconColor: "text-violet-600 dark:text-violet-400",
  },
]

const containerVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.08 } },
}

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { type: "spring" as const, stiffness: 100, damping: 15 } },
}

export default function TransportationPage() {
  const canRead = usePermission("transport:read")
  const canAssign = usePermission("transport:assign")

  const routesEnabled = isPublicTransportRoutesEnabled()
  const visible = modules.filter((item) => {
    if ("flag" in item && item.flag === "routes" && !routesEnabled) return false
    if (item.permission === "transport:assign") return canAssign
    return canRead
  })

  return (
    <div className="space-y-6">
      <Breadcrumbs items={[{ label: "Transportation" }]} />
      <PageHeader
        title="Transportation"
        description="Vehicles, drivers, pickup points, and student assignments"
      />

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="grid gap-6 md:grid-cols-2"
      >
        {visible.map((item) => {
          const Icon = item.icon
          return (
            <motion.div key={item.href} variants={cardVariants}>
              <Link href={item.href} className="block h-full group">
                <Card className="relative h-full overflow-hidden transition-all duration-300 hover:shadow-lg hover:-translate-y-1 border-border/50">
                  <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${item.color}`} />
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div className={`rounded-xl p-3 ${item.lightColor}`}>
                        <Icon className={`h-6 w-6 ${item.iconColor}`} />
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </div>
                    <CardTitle className="text-xl mt-4">{item.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription className="text-sm leading-relaxed">{item.description}</CardDescription>
                  </CardContent>
                </Card>
              </Link>
            </motion.div>
          )
        })}
      </motion.div>
    </div>
  )
}
