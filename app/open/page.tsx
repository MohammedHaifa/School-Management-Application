import type { Metadata } from "next"
import { OpenSchool } from "@/components/edux-app/open-school"

export const metadata: Metadata = {
  title: "Find your school",
  robots: { index: false, follow: false },
}

export default async function OpenPage({
  searchParams,
}: {
  searchParams: Promise<{ domain?: string; change?: string }>
}) {
  const params = await searchParams
  return <OpenSchool initialDomain={params.domain || ""} changeSchool={params.change === "1"} />
}
