import { NextRequest, NextResponse } from "next/server"

import { isValidEmail, isValidPhone } from "@/lib/form-validation"

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function clean(value: unknown, max: number) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "Send a JSON body." }, { status: 400 })
  }

  if (clean(body.website, 80)) {
    return NextResponse.json({ ok: true })
  }

  const name = clean(body.name, 120)
  const college = clean(body.college ?? body.school, 200)
  const email = clean(body.email, 160).toLowerCase()
  const role = clean(body.role, 120)
  const phone = clean(body.phone, 40)
  const city = clean(body.city, 80)
  const studentCount = clean(body.studentCount, 20)
  const format = clean(body.format, 40)
  const message = clean(body.message, 2000)

  if (!name || !college || !email) {
    return NextResponse.json(
      { error: "Please share contact name, college, and email." },
      { status: 400 },
    )
  }
  if (!EMAIL.test(email) || !isValidEmail(email)) {
    return NextResponse.json({ error: "Please enter a valid email." }, { status: 400 })
  }
  if (phone && !isValidPhone(phone)) {
    return NextResponse.json({ error: "Please enter a valid phone number (10–15 digits)." }, { status: 400 })
  }

  const note = [
    "[Workshop inquiry]",
    role && `Role: ${role}`,
    phone && `Phone: ${phone}`,
    city && `City: ${city}`,
    studentCount && `Students: ${studentCount}`,
    format && `Format: ${format}`,
    message && `Message: ${message}`,
  ]
    .filter(Boolean)
    .join("\n")

  const { prisma } = await import("@/lib/backend/lib/prisma.js")
  const row = await prisma.walkthroughRequest.create({
    data: {
      name,
      school: `Workshop · ${college}`,
      email,
      note,
    },
    select: { id: true },
  })

  return NextResponse.json({ ok: true, id: row.id })
}
