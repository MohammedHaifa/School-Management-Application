import { NextRequest, NextResponse } from "next/server"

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

  // Honeypot — bots fill hidden fields; pretend success.
  if (clean(body.website, 80)) {
    return NextResponse.json({ ok: true })
  }

  const name = clean(body.name, 120)
  const school = clean(body.school ?? body.org, 200)
  const email = clean(body.email, 160).toLowerCase()
  const note = clean(body.note, 2000) || null

  if (!name || !school || !email) {
    return NextResponse.json(
      { error: "Please share your name, school, and email." },
      { status: 400 }
    )
  }
  if (!EMAIL.test(email)) {
    return NextResponse.json({ error: "Please enter a valid email." }, { status: 400 })
  }

  const { prisma } = await import("@/lib/backend/lib/prisma.js")
  const row = await prisma.walkthroughRequest.create({
    data: { name, school, email, note },
    select: { id: true },
  })

  return NextResponse.json({ ok: true, id: row.id })
}
