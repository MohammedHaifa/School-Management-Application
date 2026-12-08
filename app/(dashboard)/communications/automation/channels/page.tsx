"use client"

import { useEffect, useState } from "react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { toast } from "sonner"
import { isValidPhone } from "@/lib/form-validation"
import type { ChannelConfiguration, ChannelConfigUpdatePayload, CommunicationChannel } from "@/lib/api/communication"
import * as communicationApi from "@/lib/api/communication"
import { RefreshCw, Mail, MessageSquare, Bell, Smartphone, MessageCircle, Send } from "lucide-react"

const channelMeta: Record<CommunicationChannel, { label: string; icon: any; description: string; providerPlaceholder: string; configPlaceholder: string }> = {
  in_app: {
    label: "In-App Notifications",
    icon: Bell,
    description: "Built-in notification system. Always available.",
    providerPlaceholder: "",
    configPlaceholder: "",
  },
  email: {
    label: "Email",
    icon: Mail,
    description: "Send notifications via email. Requires an email provider.",
    providerPlaceholder: "sendgrid",
    configPlaceholder: '{\n  "apiKey": "SG.xxxx",\n  "fromAddress": "noreply@school.com"\n}',
  },
  sms: {
    label: "SMS",
    icon: MessageSquare,
    description: "Send notifications via SMS. Provider is COMM_SMS_PROVIDER (twilio or quick_sms), overridable here.",
    providerPlaceholder: "twilio or quick_sms",
    configPlaceholder:
      '{\n  "provider": "quick_sms",\n  "authenticKey": "xxxx",\n  "senderId": "XXXXXX",\n  "route": "1",\n  "templateId": ""\n}',
  },
  whatsapp: {
    label: "WhatsApp",
    icon: MessageCircle,
    description:
      "Send notifications via Meta WhatsApp Cloud API (approved templates). Use env vars or JSON config below.",
    providerPlaceholder: "meta",
    configPlaceholder:
      '{\n  "phoneNumberId": "123456789012345",\n  "apiKey": "EAAJIx...",\n  "fromNumber": "+91XXXXXXXXXX"\n}',
  },
  push: {
    label: "Push Notifications",
    icon: Smartphone,
    description:
      "Desktop and installed-app alerts via Web Push. Enabled when VAPID keys are set on the server. Users are asked for permission after they sign in.",
    providerPlaceholder: "web-push",
    configPlaceholder: "Uses VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY from the environment.",
  },
}

const ALL_CHANNELS: CommunicationChannel[] = ["in_app", "email", "sms", "whatsapp", "push"]

export default function ChannelsPage() {
  const [channels, setChannels] = useState<ChannelConfiguration[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [formData, setFormData] = useState<Record<string, { provider: string; config: string; isEnabled: boolean }>>({})

  // WhatsApp test send
  const [testPhone, setTestPhone] = useState("")
  const [testTemplate, setTestTemplate] = useState("general_announcement")
  const [testing, setTesting] = useState(false)
  const [templates, setTemplates] = useState<communicationApi.WhatsAppTemplateInfo[]>([])

  const fetchChannels = async () => {
    setLoading(true)
    try {
      const data = await communicationApi.getChannelConfigurations()
      setChannels(data)
      const fd: Record<string, any> = {}
      data.forEach((c) => {
        fd[c.channel] = {
          provider: c.provider || "",
          config: c.config ? JSON.stringify(c.config, null, 2) : "",
          isEnabled: c.isEnabled,
        }
      })
      ALL_CHANNELS.forEach((ch) => {
        if (!fd[ch]) {
          fd[ch] = {
            provider: ch === "whatsapp" ? "meta" : "",
            config: "",
            isEnabled: ch === "in_app",
          }
        }
      })
      setFormData(fd)
    } catch (e: any) {
      toast.error(e.message || "Failed to load channel configs")
    } finally {
      setLoading(false)
    }
  }

  const fetchTemplates = async () => {
    try {
      const list = await communicationApi.listWhatsAppTemplates()
      setTemplates(list)
    } catch {
      // Non-fatal — templates list is optional for UI
    }
  }

  useEffect(() => {
    fetchChannels()
    fetchTemplates()
  }, [])

  const handleUpdateField = (channel: CommunicationChannel, field: string, value: any) => {
    setFormData((prev) => ({
      ...prev,
      [channel]: { ...prev[channel], [field]: value },
    }))
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      const updates: ChannelConfigUpdatePayload[] = (Object.entries(formData) as [CommunicationChannel, any][]).map(([channel, data]) => {
        let configObj: any = undefined
        if (data.config && data.config.trim()) {
          try {
            configObj = JSON.parse(data.config)
          } catch {
            toast.error(`Invalid JSON in ${channelMeta[channel].label} config`)
            throw new Error("Invalid JSON")
          }
        }
        return {
          channel,
          provider: data.provider || undefined,
          config: configObj,
          isEnabled: data.isEnabled,
        }
      })
      await communicationApi.updateChannelConfigurations(updates)
      toast.success("Channel configurations saved")
      fetchChannels()
    } catch (e: any) {
      if (e.message !== "Invalid JSON") {
        toast.error(e.message || "Failed to save")
      }
    } finally {
      setSaving(false)
    }
  }

  const handleWhatsAppTest = async () => {
    if (!testPhone.trim()) {
      toast.error("Enter a phone number to test")
      return
    }
    if (!isValidPhone(testPhone)) {
      toast.error("Enter a valid phone number (10–15 digits)")
      return
    }
    setTesting(true)
    try {
      const result = await communicationApi.sendWhatsAppTest({
        phone: testPhone.trim(),
        templateKey: testTemplate,
        recipientName: "Test Recipient",
        title: "WhatsApp Test",
        body: "This is a test message from EduX channel configuration.",
      })
      if (result.status === "failed") {
        toast.error(result.reason || "WhatsApp test failed")
      } else if (result.dryRun) {
        toast.success(result.reason || "Dry-run OK — check server logs (not sent to Meta)")
      } else {
        toast.success(`Sent. Message ID: ${result.providerMessageId || "n/a"}`)
      }
    } catch (e: any) {
      toast.error(e.message || "WhatsApp test failed")
    } finally {
      setTesting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-6">
        <Breadcrumbs items={[{ label: "Communications" }, { label: "Automation" }, { label: "Channels" }]} />
        <PageHeader title="Channel Configuration" description="Configure notification delivery channels" />
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-48 bg-muted animate-pulse rounded-lg" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumbs items={[{ label: "Communications" }, { label: "Automation" }, { label: "Channels" }]} />
      <PageHeader title="Channel Configuration" description="Configure notification delivery channels (in-app, email, SMS, WhatsApp, push)">
        <div className="flex gap-2">
          <Button variant="outline" onClick={fetchChannels} disabled={loading}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-2">
        {(Object.entries(channelMeta) as [CommunicationChannel, typeof channelMeta[CommunicationChannel]][]).map(([channel, meta]) => {
          const data = formData[channel] || { provider: "", config: "", isEnabled: channel === "in_app" }
          const Icon = meta.icon
          const isInApp = channel === "in_app"

          return (
            <Card key={channel}>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Icon className="h-5 w-5" />
                  {meta.label}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">{meta.description}</p>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id={`enabled-${channel}`}
                    checked={data.isEnabled}
                    onChange={(e) => handleUpdateField(channel, "isEnabled", e.target.checked)}
                    disabled={isInApp}
                    className="h-4 w-4 rounded"
                  />
                  <Label htmlFor={`enabled-${channel}`}>
                    {isInApp ? "Always enabled" : "Enable this channel"}
                  </Label>
                </div>

                {!isInApp && data.isEnabled && (
                  <>
                    <div className="space-y-2">
                      <Label>Provider</Label>
                      <Input
                        placeholder={meta.providerPlaceholder}
                        value={data.provider}
                        onChange={(e) => handleUpdateField(channel, "provider", e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Configuration (JSON)</Label>
                      <Textarea
                        placeholder={meta.configPlaceholder}
                        value={data.config}
                        onChange={(e) => handleUpdateField(channel, "config", e.target.value)}
                        rows={6}
                        className="font-mono text-xs"
                      />
                    </div>
                  </>
                )}

                {channel === "whatsapp" && data.isEnabled && (
                  <div className="rounded-md border p-3 space-y-3 bg-muted/30">
                    <p className="text-sm font-medium">Send test message</p>
                    <p className="text-xs text-muted-foreground">
                      Uses Meta template <code className="text-xs">general_announcement</code> (or selected key).
                      Requires approved templates + credentials (or dry-run mode).
                    </p>
                    <div className="space-y-2">
                      <Label>Phone (E.164 or 10-digit India)</Label>
                      <Input
                        type="tel"
                        placeholder="+919876543210"
                        value={testPhone}
                        onChange={(e) => setTestPhone(e.target.value)}
                        maxLength={16}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Template key</Label>
                      <select
                        className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                        value={testTemplate}
                        onChange={(e) => setTestTemplate(e.target.value)}
                      >
                        {(templates.length
                          ? templates
                          : [
                              { key: "general_announcement", metaName: "general_announcement", language: "en", description: "" },
                              { key: "student_absent", metaName: "student_absent", language: "en", description: "" },
                              { key: "fee_reminder", metaName: "fee_reminder", language: "en", description: "" },
                            ]
                        ).map((t) => (
                          <option key={t.key} value={t.key}>
                            {t.key} ({t.metaName})
                          </option>
                        ))}
                      </select>
                    </div>
                    <Button type="button" size="sm" onClick={handleWhatsAppTest} disabled={testing}>
                      <Send className="h-4 w-4 mr-2" />
                      {testing ? "Sending..." : "Send test"}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
