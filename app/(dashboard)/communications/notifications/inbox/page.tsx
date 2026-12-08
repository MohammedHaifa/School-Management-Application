"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { Button } from "@/components/ui/button"
import { useCommunicationInbox, useAcknowledgeCommunication } from "@/hooks/use-communication-inbox"
import { NotificationCard } from "@/components/communication/notification-card"
import { Inbox, CheckCheck } from "lucide-react"
import { toast } from "@/components/ui/sonner"

export default function NotificationInboxPage() {
  const router = useRouter()
  const { items, loading, error, refetch } = useCommunicationInbox({ limit: 100 })
  const { acknowledge, markAllRead } = useAcknowledgeCommunication()
  const [acknowledging, setAcknowledging] = useState<string | null>(null)
  const [markingAll, setMarkingAll] = useState(false)

  useEffect(() => {
    refetch()
  }, [refetch])

  const handleAcknowledge = async (communicationId: string) => {
    setAcknowledging(communicationId)
    await acknowledge(communicationId, "viewed")
    setAcknowledging(null)
    refetch()
  }

  const handleOpen = async (item: any) => {
    if (!item.viewedAt && item.communicationId) {
      await acknowledge(item.communicationId, "viewed")
    }
    const link = item.deepLink || item.communication?.actionButton?.link
    if (link) {
      router.push(link)
    } else {
      refetch()
    }
  }

  const handleMarkAll = async () => {
    setMarkingAll(true)
    const n = await markAllRead()
    setMarkingAll(false)
    toast.success(n > 0 ? `Marked ${n} as read` : "Nothing to mark")
    refetch()
  }

  const unreadItems = items?.filter((item) => !item.viewedAt) || []
  const readItems = items?.filter((item) => item.viewedAt) || []

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumbs
        items={[
          { label: "Communications", href: "/communications" },
          { label: "Notifications", href: "/communications/notifications" },
          { label: "Inbox" },
        ]}
      />
      <PageHeader
        title="Notification Inbox"
        description="System and school messages for your account"
      >
        <div className="flex flex-wrap gap-2">
          {unreadItems.length > 0 && (
            <Button variant="outline" onClick={handleMarkAll} disabled={markingAll || loading}>
              <CheckCheck className="mr-2 h-4 w-4" />
              {markingAll ? "Marking…" : "Mark all read"}
            </Button>
          )}
          <Button variant="outline" onClick={() => refetch()} disabled={loading}>
            Refresh
          </Button>
        </div>
      </PageHeader>

      {error && (
        <p className="text-sm text-destructive">{error}</p>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 bg-muted animate-pulse rounded-lg" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <Inbox className="h-12 w-12 mx-auto mb-4 opacity-50" />
          <p className="font-medium text-foreground mb-1">No notifications yet</p>
          <p className="text-sm">Leave approvals, absences, fees, and circulars will appear here.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {unreadItems.length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-3">
                Unread ({unreadItems.length})
              </h3>
              <div className="space-y-3">
                {unreadItems.map((item) => (
                  <NotificationCard
                    key={item.id}
                    communication={
                      {
                        ...item.communication,
                        id: item.communicationId || item.communication?.id,
                      } as any
                    }
                    isUnread
                    deepLink={(item as any).deepLink}
                    onAcknowledge={handleAcknowledge}
                    onOpen={() => handleOpen(item)}
                    acknowledging={acknowledging === item.communicationId}
                  />
                ))}
              </div>
            </div>
          )}

          {readItems.length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-3">
                Read ({readItems.length})
              </h3>
              <div className="space-y-3">
                {readItems.map((item) => (
                  <NotificationCard
                    key={item.id}
                    communication={item.communication as any}
                    showActions={false}
                    deepLink={(item as any).deepLink}
                    onOpen={() => handleOpen(item)}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
