"use client"

import { useEffect, useState } from "react"
import { useForm } from "react-hook-form"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardFooter } from "@/components/ui/card"
import { FileUpload } from "@/components/shared/file-upload"
import { TenantServicesPicker } from "@/components/tenants/tenant-services-picker"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import type { CreateTenantRequest, Tenant, TenantInviteChannel } from "@/lib/api/types"
import { domainRules, emailRules, entityNameRules, personNameRules, phoneRules, pincodeRules } from "@/lib/form-validation"

export type SubscriptionPlan = "free" | "starter" | "growth" | "enterprise"

export interface TenantFormValues {
  schoolName: string
  domain: string
  caption: string
  logo: string
  contactAddressStreet: string
  contactAddressCity: string
  contactAddressState: string
  contactAddressZip: string
  contactPhone: string
  contactEmail: string
  adminFullName: string
  adminPhone: string
  adminEmail: string
  subscriptionPlan: SubscriptionPlan
  enabledModules?: string[]
  inviteChannel?: TenantInviteChannel
}

export function buildTenantPayload(data: TenantFormValues, logoUrl: string): CreateTenantRequest {
  return {
    schoolName: data.schoolName,
    domain: data.domain,
    caption: data.caption,
    logo: logoUrl,
    contactAddress: {
      street: data.contactAddressStreet,
      city: data.contactAddressCity,
      state: data.contactAddressState,
      zip: data.contactAddressZip,
    },
    contactPhone: data.contactPhone,
    contactEmail: data.contactEmail,
    adminFullName: data.adminFullName,
    adminPhone: data.adminPhone,
    adminEmail: data.adminEmail,
    subscriptionPlan: data.subscriptionPlan,
    enabledModules: data.enabledModules,
    ...(data.inviteChannel ? { inviteChannel: data.inviteChannel } : {}),
  }
}

interface TenantFormProps {
  mode: "create" | "edit"
  tenant?: Tenant | null
  isPending?: boolean
  submitLabel: string
  initialEnabledModules?: string[]
  moduleUsage?: Record<string, Record<string, number>>
  onSubmit: (payload: CreateTenantRequest) => void
  onCancel: () => void
}

export function TenantForm({
  mode,
  tenant,
  isPending,
  submitLabel,
  initialEnabledModules,
  moduleUsage,
  onSubmit,
  onCancel,
}: TenantFormProps) {
  const [subscriptionPlan, setSubscriptionPlan] = useState<SubscriptionPlan>(
    tenant?.subscriptionPlan ?? "free",
  )
  const [logoUrl, setLogoUrl] = useState(tenant?.logo || "")
  const [enabledModules, setEnabledModules] = useState<string[]>(initialEnabledModules ?? [])
  const [inviteChannel, setInviteChannel] = useState<TenantInviteChannel>("sms")
  const [pendingPayload, setPendingPayload] = useState<CreateTenantRequest | null>(null)
  const [tempTenantId] = useState(() => `temp-${Date.now()}`)
  const logoEntityId = mode === "edit" && tenant?.id ? tenant.id : tempTenantId

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<TenantFormValues>({
    defaultValues: {
      subscriptionPlan: "free",
      logo: "",
    },
  })

  useEffect(() => {
    if (!tenant) return
    const admin = tenant.users?.[0]
    reset({
      schoolName: tenant.schoolName,
      domain: tenant.domain || "",
      caption: tenant.caption || "",
      logo: tenant.logo || "",
      contactAddressStreet: tenant.contactAddress?.street || "",
      contactAddressCity: tenant.contactAddress?.city || "",
      contactAddressState: tenant.contactAddress?.state || "",
      contactAddressZip: tenant.contactAddress?.zip || "",
      contactPhone: tenant.contactPhone || "",
      contactEmail: tenant.contactEmail || "",
      adminFullName: admin?.fullName || "",
      adminPhone: admin?.phone || "",
      adminEmail: admin?.email || "",
      subscriptionPlan: tenant.subscriptionPlan || "free",
    })
    setSubscriptionPlan(tenant.subscriptionPlan || "free")
    setLogoUrl(tenant.logo || "")
  }, [tenant, reset])

  useEffect(() => {
    if (initialEnabledModules) setEnabledModules(initialEnabledModules)
  }, [initialEnabledModules])

  const disabledWithData = (initialEnabledModules ?? []).filter((key) => {
    if (enabledModules.includes(key)) return false
    const counts = moduleUsage?.[key]
    if (!counts) return false
    return Object.values(counts).some((n) => Number(n) > 0)
  })

  const submit = (data: TenantFormValues) => {
    const payload = buildTenantPayload(
      {
        ...data,
        subscriptionPlan,
        enabledModules,
        ...(mode === "create" ? { inviteChannel } : {}),
      },
      logoUrl,
    )
    if (mode === "edit" && disabledWithData.length) {
      setPendingPayload(payload)
      return
    }
    onSubmit(payload)
  }

  return (
    <Card className="max-w-3xl">
      <form onSubmit={handleSubmit(submit)}>
        <CardContent className="space-y-8 pt-6">
          <section className="space-y-4">
            <h3 className="text-sm font-medium text-foreground border-b pb-2">School Information</h3>

            <div className="space-y-2">
              <Label htmlFor="schoolName">School Name</Label>
              <Input
                id="schoolName"
                placeholder="Enter school name"
                {...register("schoolName", entityNameRules({ required: true, label: "School name" }))}
                maxLength={80}
                className={errors.schoolName ? "border-destructive" : ""}
              />
              {errors.schoolName && <p className="text-sm text-destructive">{errors.schoolName.message}</p>}
            </div>

            <div className="space-y-2">
              <Label>School Logo</Label>
              <FileUpload
                category="tenants"
                entityId={logoEntityId}
                documentType="logo"
                value={logoUrl}
                onUploadComplete={(url) => {
                  setLogoUrl(url)
                  setValue("logo", url)
                }}
                accept="image/*"
                maxSize={2 * 1024 * 1024}
                compact
              />
              <p className="text-xs text-muted-foreground">Upload a logo for the school (max 2MB)</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="domain">Domain</Label>
              <Input
                id="domain"
                placeholder="rsl.eduxsol.com"
                {...register("domain", domainRules({ required: true }))}
                className={errors.domain ? "border-destructive" : ""}
              />
              <p className="text-xs text-muted-foreground">
                The host the school opens. Locally, use localhost:3000.
              </p>
              {errors.domain && <p className="text-sm text-destructive">{errors.domain.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="caption">Caption</Label>
              <Textarea
                id="caption"
                placeholder="Enter a brief description or tagline for the school"
                rows={2}
                {...register("caption", { required: "Caption is required" })}
                className={errors.caption ? "border-destructive" : ""}
              />
              {errors.caption && <p className="text-sm text-destructive">{errors.caption.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="subscriptionPlan">Subscription Plan</Label>
              <Select
                value={subscriptionPlan}
                onValueChange={(v) => setSubscriptionPlan(v as SubscriptionPlan)}
              >
                <SelectTrigger id="subscriptionPlan">
                  <SelectValue placeholder="Select plan" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="free">Free</SelectItem>
                  <SelectItem value="starter">Starter</SelectItem>
                  <SelectItem value="growth">Growth</SelectItem>
                  <SelectItem value="enterprise">Enterprise</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </section>

          <section className="space-y-4">
            <h3 className="text-sm font-medium text-foreground border-b pb-2">Contact Address</h3>

            <div className="space-y-2">
              <Label htmlFor="contactAddressStreet">Street</Label>
              <Input
                id="contactAddressStreet"
                placeholder="123 Main St"
                {...register("contactAddressStreet", { required: "Street is required" })}
                className={errors.contactAddressStreet ? "border-destructive" : ""}
              />
              {errors.contactAddressStreet && (
                <p className="text-sm text-destructive">{errors.contactAddressStreet.message}</p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="contactAddressCity">City</Label>
                <Input
                  id="contactAddressCity"
                  placeholder="Springfield"
                  {...register("contactAddressCity", { required: "City is required" })}
                  className={errors.contactAddressCity ? "border-destructive" : ""}
                />
                {errors.contactAddressCity && (
                  <p className="text-sm text-destructive">{errors.contactAddressCity.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="contactAddressState">State</Label>
                <Input
                  id="contactAddressState"
                  placeholder="IL"
                  {...register("contactAddressState", { required: "State is required" })}
                  className={errors.contactAddressState ? "border-destructive" : ""}
                />
                {errors.contactAddressState && (
                  <p className="text-sm text-destructive">{errors.contactAddressState.message}</p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="contactAddressZip">ZIP Code</Label>
              <Input
                id="contactAddressZip"
                placeholder="515591"
                {...register("contactAddressZip", pincodeRules({ required: true, label: "ZIP code" }))}
                maxLength={6}
                className={errors.contactAddressZip ? "border-destructive" : ""}
              />
              {errors.contactAddressZip && (
                <p className="text-sm text-destructive">{errors.contactAddressZip.message}</p>
              )}
            </div>
          </section>

          <section className="space-y-4">
            <h3 className="text-sm font-medium text-foreground border-b pb-2">Contact Information</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="contactPhone">Contact Phone</Label>
                <Input
                  id="contactPhone"
                  placeholder="+917416557472"
                  type="tel"
                  {...register("contactPhone", phoneRules({ required: true, label: "Contact phone" }))}
                  maxLength={15}
                  className={errors.contactPhone ? "border-destructive" : ""}
                />
                {errors.contactPhone && <p className="text-sm text-destructive">{errors.contactPhone.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="contactEmail">Contact Email</Label>
                <Input
                  id="contactEmail"
                  type="email"
                  placeholder="contact@school.com"
                  {...register("contactEmail", emailRules({ required: true, label: "Contact email" }))}
                  className={errors.contactEmail ? "border-destructive" : ""}
                />
                {errors.contactEmail && <p className="text-sm text-destructive">{errors.contactEmail.message}</p>}
              </div>
            </div>
          </section>

          <section className="space-y-4">
            <h3 className="text-sm font-medium text-foreground border-b pb-2">Admin Information</h3>
            <div className="space-y-2">
              <Label htmlFor="adminFullName">Admin Full Name</Label>
              <Input
                id="adminFullName"
                placeholder="John Doe"
                {...register("adminFullName", personNameRules({ required: true, label: "Admin name" }))}
                maxLength={50}
                className={errors.adminFullName ? "border-destructive" : ""}
              />
              {errors.adminFullName && <p className="text-sm text-destructive">{errors.adminFullName.message}</p>}
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="adminPhone">Admin Phone</Label>
                <Input
                  id="adminPhone"
                  placeholder="+917416557472"
                  type="tel"
                  {...register("adminPhone", phoneRules({ required: true, label: "Admin phone" }))}
                  maxLength={15}
                  className={errors.adminPhone ? "border-destructive" : ""}
                />
                {errors.adminPhone && <p className="text-sm text-destructive">{errors.adminPhone.message}</p>}
                {mode === "create" && (
                  <p className="text-xs text-muted-foreground">Used if you send the setup link by SMS or WhatsApp.</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="adminEmail">Admin Email</Label>
                <Input
                  id="adminEmail"
                  type="email"
                  placeholder="admin@school.com"
                  {...register("adminEmail", emailRules({ required: true, label: "Admin email" }))}
                  className={errors.adminEmail ? "border-destructive" : ""}
                />
                {errors.adminEmail && <p className="text-sm text-destructive">{errors.adminEmail.message}</p>}
              </div>
            </div>
            {mode === "create" && (
              <div className="space-y-2">
                <Label htmlFor="inviteChannel">Send setup link via</Label>
                <Select
                  value={inviteChannel}
                  onValueChange={(v) => setInviteChannel(v as TenantInviteChannel)}
                >
                  <SelectTrigger id="inviteChannel">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sms">SMS</SelectItem>
                    <SelectItem value="whatsapp">WhatsApp</SelectItem>
                    <SelectItem value="none">Don't send — copy the link</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  The setup link is always shown after create. You can copy it if the send fails.
                </p>
              </div>
            )}
          </section>

          <TenantServicesPicker enabled={enabledModules} onChange={setEnabledModules} usage={moduleUsage} />
        </CardContent>

        <CardFooter className="flex justify-between border-t px-6 py-4">
          <Button type="button" variant="outline" onClick={onCancel} disabled={isPending}>
            Cancel
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {submitLabel}
          </Button>
        </CardFooter>
      </form>

      <AlertDialog open={!!pendingPayload} onOpenChange={(open) => !open && setPendingPayload(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Turn off product services?</AlertDialogTitle>
            <AlertDialogDescription>
              You are disabling {disabledWithData.join(", ")}. Existing records are kept. Staff and parents will lose
              access until you turn these back on.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingPayload) onSubmit(pendingPayload)
                setPendingPayload(null)
              }}
            >
              Save and disable
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}
