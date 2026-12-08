"use client"
import { PulseCard } from "@/components/dashboard/pulse-card"
import { InsightPanel, InsightBars, InsightDonut } from "@/components/dashboard/insight-charts"
import { GraduationCap, Users, CalendarCheck2, UserCheck, IndianRupee, CalendarOff, ChartPie } from "lucide-react"
export default function Preview() {
  const cards = [
    { title: "Students", value: "2,160", description: "Active enrollments", icon: GraduationCap, tone: "blue" as const, delta: 6.2 },
    { title: "Staff", value: "148", description: "Active staff profiles", icon: Users, tone: "emerald" as const, delta: 2.8 },
    { title: "Student attendance", value: "96.8%", description: "2,091 present today", icon: CalendarCheck2, tone: "cyan" as const, delta: 1.1 },
    { title: "Staff present", value: "95.3%", description: "141 present today", icon: UserCheck, tone: "violet" as const, delta: .9 },
    { title: "Fees this month", value: "₹18,60,000", description: "312 payments", icon: IndianRupee, tone: "amber" as const, delta: 12.4 },
    { title: "Leave pending", value: "8", description: "Awaiting approval", icon: CalendarOff, tone: "amber" as const, delta: 2 },
  ]
  return <div className="dark"><main className="min-h-screen space-y-5 bg-[#041724] p-6 text-slate-100"><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{cards.map(card => <PulseCard key={card.title} {...card} comparison={{ value: card.delta, unit: card.title === "Leave pending" ? "" : "%", label: "vs last month", description: "Illustrative visual fixture", positiveIsGood: card.title !== "Leave pending" }} />)}</div><div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]"><InsightPanel title="Monthly fee collection" description="Amount in lakh"><InsightBars data={[2.1,2.5,2.8,3.2,3.8,4.2].map((value,i) => ({ name: ["Jan","Feb","Mar","Apr","May","Jun"][i], value }))} /></InsightPanel><InsightPanel icon={ChartPie} title="Student attendance" description="Today's attendance overview"><InsightDonut label="Total students" recordLabel="students" data={[{name:"Present",value:2091},{name:"Absent",value:69}]} /></InsightPanel></div></main></div>
}
