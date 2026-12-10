import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { canAccessAudit, notFound, revalidateAuditPages, withMobileUser } from "@/lib/mobile/auth"

export const dynamic = "force-dynamic"

/** POST { locked: boolean } — lock (close) or unlock an audit, like the lock button on the website. */
export const POST = withMobileUser<{ params: Promise<{ id: string }> }>(async (request, user, { params }) => {
  const { id } = await params
  if (!(await canAccessAudit(user, id))) return notFound()
  const body = (await request.json().catch(() => ({}))) as { locked?: unknown }
  if (typeof body.locked !== "boolean") return NextResponse.json({ error: "invalid_request" }, { status: 400 })
  await prisma.audit.update({ where: { id }, data: { isLocked: body.locked } })
  await revalidateAuditPages(id)
  return NextResponse.json({ ok: true, isLocked: body.locked })
})
