"use client"

import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { Card, CardContent } from "@/components/ui/card"

export function RoutesFeatureDisabled() {
  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "Transportation", href: "/transportation" },
          { label: "Routes" },
        ]}
      />
      <PageHeader title="Routes" description="Build driving routes from pickup points." />
      <Card>
        <CardContent className="py-10 text-sm text-muted-foreground">
          Route builder is not enabled on this school yet.
        </CardContent>
      </Card>
    </div>
  )
}
