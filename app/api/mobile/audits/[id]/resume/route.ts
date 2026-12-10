import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { canAccessAudit, notFound, revalidateAuditPages, withMobileUser } from "@/lib/mobile/auth"

export const dynamic = "force-dynamic"

/** Return a sent/closed audit to an editable draft. */
export const POST = withMobileUser<{ params: Promise<{ id: string }> }>(async (_req, user, { params }) => {
  const { id } = await params
  if (!(await canAccessAudit(user, id))) return notFound()
  await prisma.audit.update({ where: { id }, data: { status: "DRAFT", isLocked: false } })
  await revalidateAuditPages(id)
  return NextResponse.json({ ok: true })
})
