"use client"

import { Fragment, type ReactNode } from "react"
import { PrintLetterhead } from "@/components/print/print-letterhead"
import type { CertificateTokenValues } from "@/lib/print/certificate"
import type { PrintLetterheadConfig, PrintSchoolIdentity } from "@/lib/print/letterhead"
import { cn } from "@/lib/utils"

interface CertificatePreviewProps {
  school: PrintSchoolIdentity
  letterhead: PrintLetterheadConfig
  title: string
  content: string
  signatures: string[]
  tokens?: CertificateTokenValues | null
  className?: string
}

function renderContent(content: string, tokens?: CertificateTokenValues | null) {
  if (!tokens) {
    return content || "Write the certificate body to preview it here."
  }

  const parts: ReactNode[] = []
  const re = /\{\{\s*(\w+)\s*\}\}/g
  let last = 0
  let match: RegExpExecArray | null
  let key = 0
  while ((match = re.exec(content))) {
    if (match.index > last) {
      parts.push(content.slice(last, match.index))
    }
    const tokenKey = match[1]
    const known = Object.prototype.hasOwnProperty.call(tokens, tokenKey)
    const raw = known ? tokens[tokenKey as keyof CertificateTokenValues] : match[0]
    const display = known && (raw == null || String(raw).trim() === "") ? "—" : String(raw ?? match[0])
    parts.push(
      <strong key={`t-${key++}`} className="font-semibold text-zinc-900">
        {display}
      </strong>,
    )
    last = match.index + match[0].length
  }
  if (last < content.length) parts.push(content.slice(last))
  if (!parts.length) return "Write the certificate body to preview it here."
  return parts.map((part, index) => <Fragment key={index}>{part}</Fragment>)
}

export function CertificatePreview({
  school,
  letterhead,
  title,
  content,
  signatures,
  tokens = null,
  className,
}: CertificatePreviewProps) {
  const labels = signatures.map((item) => item.trim()).filter(Boolean)
  const footer = letterhead.footerText.trim()

  return (
    <div className={cn("print-document flex min-h-[520px] flex-col bg-white p-6 text-zinc-900 shadow-sm", className)}>
      <PrintLetterhead school={school} letterhead={letterhead} />
      <h2 className="mt-5 text-center text-sm font-semibold uppercase tracking-wide">
        {title.trim() || "Certificate"}
      </h2>
      <div className="mt-4 flex-1 whitespace-pre-wrap text-[13px] leading-7 text-zinc-700">
        {renderContent(content, tokens)}
      </div>
      {labels.length ? (
        <div className="mt-10 flex flex-wrap justify-between gap-4">
          {labels.map((label, index) => (
            <div key={`${label}-${index}`} className="min-w-[110px] flex-1 border-t border-zinc-800 pt-1.5 text-center text-[11px]">
              {label}
            </div>
          ))}
        </div>
      ) : null}
      {footer ? <p className="mt-6 text-center text-[10px] text-zinc-600">{footer}</p> : null}
    </div>
  )
}
