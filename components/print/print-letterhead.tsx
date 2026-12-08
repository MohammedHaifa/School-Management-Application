"use client"

import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import {
  formatSchoolAddress,
  type PrintLetterheadConfig,
  type PrintSchoolIdentity,
} from "@/lib/print/letterhead"

interface PrintLetterheadProps {
  school: PrintSchoolIdentity
  letterhead: PrintLetterheadConfig
  className?: string
}

export function PrintLetterhead({ school, letterhead, className }: PrintLetterheadProps) {
  const address = formatSchoolAddress(school.contactAddress)
  const centered = letterhead.logoPosition === "center"
  const contactBits = [
    letterhead.showPhone ? school.contactPhone : "",
    letterhead.showEmail ? school.contactEmail : "",
  ].filter(Boolean)

  return (
    <header
      className={cn(
        "border-b-2 border-zinc-900 pb-3 text-zinc-900",
        centered && "text-center",
        className,
      )}
    >
      <div className={cn("flex gap-3", centered ? "flex-col items-center" : "items-start")}>
        {letterhead.showLogo && school.logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={school.logo}
            alt=""
            className="h-16 w-16 shrink-0 object-contain"
          />
        ) : null}
        <div className="min-w-0 space-y-0.5">
          {letterhead.showName && school.schoolName ? (
            <h1 className="text-xl font-bold leading-tight tracking-tight">{school.schoolName}</h1>
          ) : null}
          {letterhead.showCaption && school.caption ? (
            <p className="text-sm italic text-zinc-700">{school.caption}</p>
          ) : null}
          {letterhead.extraLine.trim() ? (
            <p className="text-xs font-medium text-zinc-800">{letterhead.extraLine.trim()}</p>
          ) : null}
          {letterhead.showAddress && address ? (
            <p className="text-xs text-zinc-700">{address}</p>
          ) : null}
          {contactBits.length > 0 ? (
            <p className="text-xs text-zinc-700">{contactBits.join(" · ")}</p>
          ) : null}
        </div>
      </div>
    </header>
  )
}

export function PrintLetterheadFooter({
  letterhead,
  className,
}: {
  letterhead: PrintLetterheadConfig
  className?: string
}) {
  if (!letterhead.showSignatures && !letterhead.footerText.trim()) return null

  return (
    <footer className={cn("mt-6 text-zinc-900", className)}>
      {letterhead.showSignatures ? (
        <div className="flex justify-between gap-8 pt-6">
          <div className="w-40 border-t border-zinc-800 pt-1 text-center text-xs">
            {letterhead.leftSignatureLabel || "Signature"}
          </div>
          <div className="w-40 border-t border-zinc-800 pt-1 text-center text-xs">
            {letterhead.rightSignatureLabel || "Signature"}
          </div>
        </div>
      ) : null}
      {letterhead.footerText.trim() ? (
        <p className="mt-4 text-center text-[10px] text-zinc-600">{letterhead.footerText.trim()}</p>
      ) : null}
    </footer>
  )
}

export function PrintDocumentFrame({
  school,
  letterhead,
  title,
  children,
  className,
}: {
  school: PrintSchoolIdentity
  letterhead: PrintLetterheadConfig
  title?: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn("print-document bg-white text-zinc-900", className)}>
      <PrintLetterhead school={school} letterhead={letterhead} />
      {title ? <h2 className="mt-4 text-center text-sm font-semibold uppercase tracking-wide">{title}</h2> : null}
      <div className="mt-3">{children}</div>
      <PrintLetterheadFooter letterhead={letterhead} />
    </div>
  )
}
