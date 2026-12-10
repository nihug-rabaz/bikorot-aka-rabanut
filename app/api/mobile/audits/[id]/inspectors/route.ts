import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { canAccessAudit, notFound, revalidateAuditPages, withMobileUser } from "@/lib/mobile/auth"

export const dynamic = "force-dynamic"

/** PUT { inspectorIds: string[] } — set who takes part in the audit. */
export const PUT = withMobileUser<{ params: Promise<{ id: string }> }>(async (request, user, { params }) => {
  const { id } = await params
  if (!(await canAccessAudit(user, id))) return notFound()
  const body = (await request.json().catch(() => ({}))) as { inspectorIds?: unknown }
  if (!Array.isArray(body.inspectorIds) || !body.inspectorIds.every((x) => typeof x === "string")) {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 })
  }
  await prisma.audit.update({
    where: { id },
    data: { inspectors: { set: (body.inspectorIds as string[]).map((i) => ({ id: i })) } },
  })
  await revalidateAuditPages(id)
  return NextResponse.json({ ok: true })
})
