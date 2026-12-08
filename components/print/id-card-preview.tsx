"use client"

import { cn } from "@/lib/utils"
import { formatSchoolAddress, type PrintSchoolIdentity } from "@/lib/print/letterhead"
import {
  idCardFieldRows,
  ID_CARD_FORMAT_OPTIONS,
  type IdCardFieldRow,
  type IdCardFormat,
  type IdCardPerson,
  type IdCardTemplate,
} from "@/lib/print/id-card"

function Fields({ rows, columns = 1 }: { rows: IdCardFieldRow[]; columns?: 1 | 2 }) {
  if (!rows.length) return null
  return (
    <div className={cn(columns === 2 ? "grid grid-cols-2 gap-x-2 gap-y-0.5" : "space-y-0.5")}>
      {rows.map((row, index) => (
        <div key={`${row.label}-${index}`} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-1.5 text-[10px] leading-4">
          <span className="text-zinc-500">{row.label}</span>
          <span className="truncate font-semibold text-zinc-800">{row.value}</span>
        </div>
      ))}
    </div>
  )
}

function Photo({
  initials,
  className,
}: {
  initials: string
  className?: string
}) {
  return (
    <div className={cn("grid place-items-center rounded-md bg-zinc-200 font-bold text-zinc-600", className)}>
      {initials || "ST"}
    </div>
  )
}

function validityLine(template: IdCardTemplate) {
  if (template.validThrough) return `Valid through ${template.validThrough}`
  return template.extraLine || ""
}

export function IdCardFormatMark({ format, accent }: { format: IdCardFormat; accent: string }) {
  if (format === "banner") {
    return (
      <div className="h-14 overflow-hidden rounded-md border bg-white">
        <div className="h-5 px-1.5 py-1" style={{ background: accent }}>
          <div className="h-1.5 w-12 rounded-full bg-white/80" />
        </div>
        <div className="flex gap-1.5 p-1.5">
          <div className="h-5 w-4 rounded-sm bg-zinc-200" />
          <div className="space-y-1">
            <div className="h-1.5 w-10 rounded-full bg-zinc-400" />
            <div className="h-1 w-8 rounded-full bg-zinc-200" />
          </div>
        </div>
      </div>
    )
  }
  if (format === "split") {
    return (
      <div className="h-14 overflow-hidden rounded-md border bg-white">
        <div className="flex h-7 items-center gap-1.5 px-1.5" style={{ background: accent }}>
          <div className="h-4 w-4 rounded-sm bg-white/90" />
          <div className="h-1.5 w-10 rounded-full bg-white/80" />
        </div>
        <div className="grid grid-cols-2 gap-1 p-1.5">
          <div className="h-1 rounded-full bg-zinc-200" />
          <div className="h-1 rounded-full bg-zinc-200" />
          <div className="h-1 rounded-full bg-zinc-200" />
          <div className="h-1 rounded-full bg-zinc-200" />
        </div>
      </div>
    )
  }
  if (format === "quiet") {
    return (
      <div className="flex h-14 overflow-hidden rounded-md border bg-white">
        <div className="w-1.5" style={{ background: accent }} />
        <div className="relative flex-1 p-1.5">
          <div className="absolute right-1.5 top-1.5 h-5 w-4 rounded-sm bg-zinc-200" />
          <div className="h-1.5 w-10 rounded-full bg-zinc-400" />
          <div className="mt-1 h-0.5 w-6" style={{ background: accent }} />
          <div className="mt-1.5 h-1 w-12 rounded-full bg-zinc-200" />
        </div>
      </div>
    )
  }
  return (
    <div className="grid h-14 grid-cols-[30%_1fr] overflow-hidden rounded-md border bg-white">
      <div style={{ background: accent }} />
      <div className="space-y-1 p-1.5">
        <div className="h-1.5 w-10 rounded-full bg-zinc-400" />
        <div className="h-1 w-8 rounded-full bg-zinc-200" />
        <div className="h-1 w-12 rounded-full bg-zinc-200" />
      </div>
    </div>
  )
}

function CardFront({
  school,
  template,
  person,
}: {
  school: PrintSchoolIdentity
  template: IdCardTemplate
  person: IdCardPerson
}) {
  const format = template.format || "classic"
  const photoLeft = template.layout !== "photo-right"
  const rows = idCardFieldRows(template, person)
  const foot = validityLine(template)
  const photo = template.showPhoto ? (
    <Photo initials={person.initials} className="h-[74px] w-[58px] text-base" />
  ) : null

  if (format === "banner") {
    return (
      <div className="flex h-full flex-col">
        <div className="px-3 py-2 text-white" style={{ background: template.accent }}>
          <p className="truncate text-xs font-bold">{school.schoolName || "School"}</p>
          {template.headerText ? <p className="truncate text-[10px] text-white/80">{template.headerText}</p> : null}
        </div>
        <div className="flex min-h-0 flex-1 flex-col px-2.5 py-1.5">
          <p className="truncate text-sm font-bold leading-tight text-zinc-900">{person.fullName}</p>
          <div className="mt-1 flex min-h-0 flex-1 gap-2">
            {photo ? <div className={cn("shrink-0", !photoLeft && "order-2")}>{photo}</div> : null}
            <div className="min-w-0 flex-1">
              <Fields rows={rows} />
            </div>
          </div>
          {foot ? <p className="truncate pt-1 text-[10px] text-zinc-500">{foot}</p> : null}
        </div>
      </div>
    )
  }

  if (format === "split") {
    return (
      <div className="flex h-full flex-col">
        <div className="flex items-center gap-2 px-2.5 py-2 text-white" style={{ background: template.accent }}>
          {template.showPhoto && photoLeft ? (
            <Photo initials={person.initials} className="h-12 w-11 shrink-0 bg-white text-sm text-zinc-600" />
          ) : null}
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold">{school.schoolName || "School"}</p>
            {template.headerText ? <p className="truncate text-[10px] text-white/80">{template.headerText}</p> : null}
          </div>
          {template.showPhoto && !photoLeft ? (
            <Photo initials={person.initials} className="h-12 w-11 shrink-0 bg-white text-sm text-zinc-600" />
          ) : null}
        </div>
        <div className="flex min-h-0 flex-1 flex-col px-2.5 py-1.5">
          <p className="truncate text-sm font-bold leading-tight text-zinc-900">{person.fullName}</p>
          <div className="mt-1">
            <Fields rows={rows} columns={2} />
          </div>
          {foot ? <p className="mt-auto truncate pt-1 text-[10px] text-zinc-500">{foot}</p> : null}
        </div>
      </div>
    )
  }

  if (format === "quiet") {
    return (
      <div className="flex h-full">
        <div className="w-1.5 shrink-0" style={{ background: template.accent }} />
        <div className="relative min-w-0 flex-1 px-2.5 py-2">
          {template.showPhoto ? (
            <Photo
              initials={person.initials}
              className={cn("absolute top-2 h-14 w-11 text-sm", photoLeft ? "left-2.5" : "right-2.5")}
            />
          ) : null}
          <div className={cn("min-w-0", template.showPhoto && (photoLeft ? "pl-14" : "pr-14"))}>
            <p className="truncate text-[11px] font-bold" style={{ color: template.accent }}>
              {school.schoolName || "School"}
            </p>
            {template.headerText ? <p className="truncate text-[10px] text-zinc-500">{template.headerText}</p> : null}
            <p className="mt-1 truncate text-sm font-bold leading-tight text-zinc-900">{person.fullName}</p>
            <div className="mt-0.5 h-0.5 w-8" style={{ background: template.accent }} />
            <div className="mt-1">
              <Fields rows={rows} />
            </div>
            {foot ? <p className="mt-1 truncate text-[10px] text-zinc-500">{foot}</p> : null}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div
      className={cn("grid h-full", template.showPhoto && "grid-cols-[104px_minmax(0,1fr)]")}
      style={template.showPhoto && !photoLeft ? { gridTemplateColumns: "minmax(0,1fr) 104px" } : undefined}
    >
      {template.showPhoto ? (
        <div
          className={cn("flex flex-col items-center justify-center gap-2 px-2 py-3 text-white", !photoLeft && "order-2")}
          style={{ background: template.accent }}
        >
          {school.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={school.logo} alt="" className="h-7 w-7 rounded-md bg-white object-contain p-0.5" />
          ) : (
            <div
              className="grid h-7 w-7 place-items-center rounded-md bg-white text-[10px] font-bold"
              style={{ color: template.accent }}
            >
              {(school.schoolName || "S").slice(0, 2).toUpperCase()}
            </div>
          )}
          <Photo initials={person.initials} className="h-[76px] w-[62px] text-lg" />
          {person.academicYear ? <p className="text-[10px] text-white/80">{person.academicYear}</p> : null}
        </div>
      ) : null}
      <div className="relative min-w-0 p-3">
        <p className="truncate text-[11px] font-bold" style={{ color: template.accent }}>
          {school.schoolName || "School"}
        </p>
        {template.headerText ? <p className="truncate text-[10px] text-zinc-500">{template.headerText}</p> : null}
        <p className="mt-1.5 truncate text-sm font-bold leading-tight text-zinc-900">{person.fullName}</p>
        <div className="mt-1.5">
          <Fields rows={rows} />
        </div>
        {foot ? <p className="mt-1 truncate text-[10px] text-zinc-500">{foot}</p> : null}
      </div>
    </div>
  )
}

function CardBack({
  school,
  template,
  person,
}: {
  school: PrintSchoolIdentity
  template: IdCardTemplate
  person: IdCardPerson
}) {
  const format = template.format || "classic"
  const address = formatSchoolAddress(school.contactAddress)
  const lines = [template.extraLine, template.footerText, address, school.contactPhone, school.contactEmail].filter(Boolean)

  const body = (
    <div className="flex min-h-0 flex-1 gap-3 p-3">
      {template.showQr ? (
        <div className="flex shrink-0 flex-col items-center gap-1">
          <div className="h-14 w-14 rounded-sm border border-zinc-800 bg-[repeating-linear-gradient(90deg,#0f172a_0_3px,transparent_3px_6px),repeating-linear-gradient(#0f172a_0_3px,transparent_3px_6px)] opacity-80" />
          <span className="max-w-14 truncate text-[9px] text-zinc-500">{person.admissionNumber || "ID"}</span>
        </div>
      ) : null}
      <div className="min-w-0 space-y-1 text-[11px] leading-4 text-zinc-700">
        {lines.map((line) => (
          <p key={line} className="line-clamp-2">
            {line}
          </p>
        ))}
      </div>
    </div>
  )

  if (format === "quiet") {
    return (
      <div className="flex h-full">
        <div className="w-1.5 shrink-0" style={{ background: template.accent }} />
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="truncate px-3 pt-2 text-xs font-bold" style={{ color: template.accent }}>
            {school.schoolName || "School"}
          </p>
          {body}
        </div>
      </div>
    )
  }

  if (format === "split") {
    return (
      <div className="flex h-full flex-col">
        {body}
        <div className="mt-auto truncate px-3 py-1.5 text-xs font-bold text-white" style={{ background: template.accent }}>
          {school.schoolName || "School"}
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col">
      <div className={cn("truncate px-3 text-xs font-bold text-white", format === "banner" ? "py-2.5" : "py-2")} style={{ background: template.accent }}>
        {school.schoolName || "School"}
        {format === "banner" && template.headerText ? (
          <span className="mt-0.5 block text-[10px] font-normal text-white/80">{template.headerText}</span>
        ) : null}
      </div>
      {body}
    </div>
  )
}

export function IdCardPreview({
  school,
  template,
  person,
}: {
  school: PrintSchoolIdentity
  template: IdCardTemplate
  person: IdCardPerson
}) {
  const formatName = ID_CARD_FORMAT_OPTIONS.find((option) => option.id === template.format)?.name || "Side photo"

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="w-full">
        <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">Front · {formatName}</p>
        <div className="overflow-hidden rounded-xl border bg-white text-zinc-900 shadow-sm" style={{ aspectRatio: "85.6 / 54" }}>
          <CardFront school={school} template={template} person={person} />
        </div>
      </div>

      {template.sides === "front-back" ? (
        <div className="w-full">
          <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">Back · {formatName}</p>
          <div className="overflow-hidden rounded-xl border bg-white text-zinc-900 shadow-sm" style={{ aspectRatio: "85.6 / 54" }}>
            <CardBack school={school} template={template} person={person} />
          </div>
        </div>
      ) : null}
    </div>
  )
}
