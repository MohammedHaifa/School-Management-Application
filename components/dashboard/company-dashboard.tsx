"use client"

import Link from "next/link"
import { motion } from "framer-motion"
import { Building2, Users, ArrowRight, LibraryBig, CalendarCheck2, Wallet, Handshake } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { WalkthroughRequestsTable } from "@/components/dashboard/walkthrough-requests-table"

const COMPANY_CARDS = [
  {
    title: "Tenants",
    description: "Schools and institutes on the platform",
    href: "/tenants",
    icon: Building2,
  },
  {
    title: "Billing",
    description: "Annual licences, payments, and SMS / WhatsApp limits",
    href: "/billing",
    icon: Wallet,
  },
  {
    title: "Referrals",
    description: "Who referred each school",
    href: "/referrals",
    icon: Handshake,
  },
  {
    title: "Company users",
    description: "Platform administrators",
    href: "/company-users",
    icon: Users,
  },
  {
    title: "Curriculum",
    description: "Board syllabus indexes (units and topics)",
    href: "/curriculum",
    icon: LibraryBig,
  },
  {
    title: "Walkthroughs",
    description: "Schools that booked a demo from the public page",
    href: "/walkthroughs",
    icon: CalendarCheck2,
  },
] as const

export function CompanyDashboard({ displayName }: { displayName: string }) {
  const hour = new Date().getHours()
  const greeting =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening"

  return (
    <div className="space-y-8">
      <PageHeader
        title={`${greeting}, ${displayName}`}
        description="Platform workspace — manage tenants, billing, and company users."
      />

      <motion.div
        initial="hidden"
        animate="show"
        variants={{
          hidden: { opacity: 0 },
          show: { opacity: 1, transition: { staggerChildren: 0.06 } },
        }}
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
      >
        {COMPANY_CARDS.map((card) => {
          const Icon = card.icon
          return (
            <motion.div
              key={card.href}
              variants={{
                hidden: { opacity: 0, y: 12 },
                show: { opacity: 1, y: 0 },
              }}
            >
              <Link href={card.href} className="group block h-full">
                <Card
                  className={cn(
                    "h-full border-border/60 transition-all duration-200",
                    "hover:border-primary/30 hover:shadow-[0_4px_16px_rgba(0,0,0,0.08)]",
                  )}
                >
                  <CardHeader className="flex flex-row items-start gap-3 space-y-0">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <CardTitle className="flex items-center justify-between gap-2 text-base">
                        <span>{card.title}</span>
                        <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                      </CardTitle>
                      <CardDescription className="text-xs">
                        {card.description}
                      </CardDescription>
                    </div>
                  </CardHeader>
                </Card>
              </Link>
            </motion.div>
          )
        })}
      </motion.div>

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Walkthrough requests</h2>
          <p className="text-sm text-muted-foreground">
            Schools that booked a walkthrough from the EduX public page.
          </p>
        </div>
        <WalkthroughRequestsTable />
      </section>
    </div>
  )
}
