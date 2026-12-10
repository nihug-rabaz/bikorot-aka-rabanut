import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { forbidden, withMobileUser } from "@/lib/mobile/auth"
import { addInspector } from "@/lib/admin/inspectors"

export const dynamic = "force-dynamic"

/** Admin: list inspectors (same as /admin/inspectors on the website). */
export const GET = withMobileUser(async (_req, user) => {
  if (!user.isAdmin) return forbidden()
  const inspectors = await prisma.inspector.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { createdAudits: true, audits: true } } },
  })
  return NextResponse.json({
    inspectors: inspectors.map((i) => ({
      id: i.id,
      name: i.name,
      email: i.email,
      personalNumber: i.personalNumber === "0000000" ? "" : i.personalNumber,
      role: i.role,
      isMe: i.id === user.inspector.id,
      createdAudits: i._count.createdAudits,
      participatedAudits: i._count.audits,
    })),
  })
})

/** Admin: add an inspector. Body: { name, email, personalNumber, role }. */
export const POST = withMobileUser(async (req, user) => {
  if (!user.isAdmin) return forbidden()
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
  const fd = new FormData()
  for (const key of ["name", "email", "personalNumber", "role"]) fd.set(key, typeof body?.[key] === "string" ? (body[key] as string) : "")
  const result = await addInspector(fd, user.actor)
  return NextResponse.json(result, { status: result.ok ? 201 : 400 })
})
