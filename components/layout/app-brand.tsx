"use client"

import { useState } from "react"
import Image from "next/image"
import { GraduationCap } from "lucide-react"
import { cn } from "@/lib/utils"
import { config } from "@/lib/config"
import { useAuthStore } from "@/stores/auth-store"
import { useDomainResolver, useSessionTenant } from "@/hooks/use-auth"
import { normalizeTenantInfo } from "@/lib/auth/tenant-brand"

export const EDUX_WORDMARK_SRC = "/edux-wordmark.png"
export const EDUX_MARK_SRC = "/edux-mark.png"
export const EDUX_LOCKUP_SRC = "/edux-logo.png"
export const EDUX_WORDMARK = { width: 1240, height: 492 }

export function EduXWordmark({
  className,
  height = 28,
}: {
  className?: string
  height?: number
}) {
  const width = Math.round((height * EDUX_WORDMARK.width) / EDUX_WORDMARK.height)
  return (
    <Image
      src={EDUX_WORDMARK_SRC}
      alt="EduX"
      width={width}
      height={height}
      className={cn(
        "h-auto max-w-full rounded-md bg-white object-contain object-left px-1.5 py-0.5 transition duration-200 hover:scale-105 hover:opacity-80",
        className,
      )}
      style={{ height, width: "auto" }}
      priority
    />
  )
}

export function EduXMark({ className, size = 36 }: { className?: string; size?: number }) {
  return (
    <Image
      src={EDUX_MARK_SRC}
      alt="EduX"
      width={size}
      height={size}
      className={cn(
        "shrink-0 rounded-full bg-white object-contain ring-1 ring-black/10 transition duration-200 hover:scale-105 hover:opacity-80",
        className,
      )}
      style={{ width: size, height: size }}
      priority
    />
  )
}

export function useAppBrand() {
  const domainQuery = useDomainResolver()
  const sessionQuery = useSessionTenant()
  const tenantInfo = useAuthStore((state) => state.tenantInfo)
  const isCompany = config.isCompanyHost

  const tenant =
    normalizeTenantInfo(sessionQuery.data) ||
    normalizeTenantInfo(domainQuery.data) ||
    normalizeTenantInfo(tenantInfo)

  return {
    isCompany,
    name: isCompany ? "EduX" : tenant?.schoolName || "",
    caption: isCompany ? null : tenant?.caption || null,
    logoUrl: isCompany ? null : tenant?.logo || null,
    isLoading: !isCompany && !tenant?.schoolName && (sessionQuery.isLoading || domainQuery.isLoading),
  }
}

interface BrandMarkProps {
  className?: string
  size?: number
}

export function BrandMark({ className, size = 36 }: BrandMarkProps) {
  const { isCompany, name, logoUrl } = useAppBrand()
  const [failed, setFailed] = useState(false)
  const showSchoolLogo = !isCompany && !!logoUrl && !failed

  if (isCompany) {
    return <EduXMark className={className} size={size} />
  }

  if (showSchoolLogo && logoUrl) {
    return (
      <Image
        src={logoUrl}
        alt={name}
        width={size}
        height={size}
        className={cn("shrink-0 rounded-xl bg-background object-cover ring-1 ring-border/60", className)}
        style={{ width: size, height: size }}
        onError={() => setFailed(true)}
      />
    )
  }

  return (
    <div
      className={cn("flex shrink-0 items-center justify-center rounded-xl gradient-primary", className)}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <GraduationCap className="h-[55%] w-[55%] text-white" />
    </div>
  )
}

/** Header identity: school name on tenant; EduX wordmark on company mobile. */
export function HeaderIdentity() {
  const { isCompany, name, caption, isLoading } = useAppBrand()

  if (isCompany) {
    return (
      <div className="min-w-0 flex-1 lg:hidden">
        <EduXWordmark height={32} />
      </div>
    )
  }

  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <BrandMark size={40} />
      <div className="min-w-0">
        {name ? (
          <p
            className="truncate text-sm font-semibold leading-tight tracking-tight text-foreground sm:text-base"
            title={name}
          >
            {name}
          </p>
        ) : (
          <span
            className={
              isLoading
                ? "block h-4 w-44 animate-pulse rounded bg-muted"
                : "truncate text-sm font-semibold text-foreground"
            }
          >
            {isLoading ? null : "School"}
          </span>
        )}
        {caption ? (
          <p className="truncate text-xs text-muted-foreground" title={caption}>
            {caption}
          </p>
        ) : null}
      </div>
    </div>
  )
}

interface SidebarBrandProps {
  collapsed?: boolean
  /** Force the wordmark. Tenant defaults to logo-only in the desktop sidebar. */
  showName?: boolean
}

/** Sidebar / mobile drawer mark. Tenant shows school logo; company shows the EduX wordmark. */
export function SidebarBrand({ collapsed = false, showName }: SidebarBrandProps) {
  const { isCompany, name } = useAppBrand()

  if (isCompany) {
    return (
      <div className="flex min-w-0 items-center overflow-hidden">
        {collapsed ? <EduXMark size={32} /> : <EduXWordmark height={32} />}
      </div>
    )
  }

  const shouldShowName = showName ?? false

  return (
    <div className="flex min-w-0 items-center gap-3 overflow-hidden">
      <BrandMark size={36} />
      {shouldShowName ? (
        <span className="truncate text-sm font-semibold text-sidebar-foreground" title={name}>
          {name}
        </span>
      ) : null}
    </div>
  )
}
