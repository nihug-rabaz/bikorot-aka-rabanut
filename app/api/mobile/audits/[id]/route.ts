import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { canAccessAudit, forbidden, notFound, revalidateAuditPages, withMobileUser } from "@/lib/mobile/auth"
import { updateAuditRecord } from "@/lib/audits/persist"
import { parseSavePayload } from "../payload"

export const dynamic = "force-dynamic"

type Ctx = { params: Promise<{ id: string }> }

export const GET = withMobileUser<Ctx>(async (_req, user, { params }) => {
  const { id } = await params
  if (!(await canAccessAudit(user, id))) return notFound()
  const audit = await prisma.audit.findUnique({
    where: { id },
    include: { answers: true, inspectors: { select: { id: true, name: true } }, creator: { select: { id: true, name: true } } },
  })
  if (!audit) return notFound()

  const answers: Record<string, { value: string | null; comment: string | null; updatedAt: string }> = {}
  for (const a of audit.answers) {
    answers[a.criterionId] = { value: a.value, comment: a.comment, updatedAt: a.updatedAt.toISOString() }
  }

  return NextResponse.json({
    id: audit.id,
    status: audit.status ?? "DRAFT",
    isLocked: audit.isLocked ?? false,
    createdAt: audit.createdAt.toISOString(),
    updatedAt: audit.updatedAt.toISOString(),
    creator: audit.creator,
    finalScore: audit.finalScore,
    generalDetails: {
      date: audit.date.toISOString(),
      unitName: audit.unitName,
      rabbiName: audit.rabbiName,
      rabbiRank: audit.rabbiRank,
      rabbiSeniority: audit.rabbiSeniority,
      rabbiIdNumber: audit.rabbiIdNumber,
      ncoName: audit.ncoName,
      ncoRank: audit.ncoRank,
      ncoSeniority: audit.ncoSeniority,
      ncoIdNumber: audit.ncoIdNumber,
    },
    selectedInspectorIds: audit.inspectors.map((i) => i.id),
    answers,
    canDelete: user.isAdmin || audit.creatorId === user.inspector.id,
  })
})

export const PUT = withMobileUser<Ctx>(async (request, user, { params }) => {
  const { id } = await params
  if (!(await canAccessAudit(user, id))) return notFound()
  const audit = await prisma.audit.findUnique({ where: { id }, select: { isLocked: true } })
  if (audit?.isLocked) return NextResponse.json({ error: "locked" }, { status: 409 })

  const payload = parseSavePayload(await request.json().catch(() => null))
  if (!payload) return NextResponse.json({ error: "invalid_request" }, { status: 400 })
  const result = await updateAuditRecord(id, payload, user.actor)
  if (!result.success) return NextResponse.json({ error: result.error }, { status: 500 })
  await revalidateAuditPages(id)
  return NextResponse.json({ auditId: id })
})

export const DELETE = withMobileUser<Ctx>(async (_req, user, { params }) => {
  const { id } = await params
  const audit = await prisma.audit.findUnique({ where: { id }, select: { creatorId: true } })
  if (!audit) return notFound()
  if (!user.isAdmin && audit.creatorId !== user.inspector.id) return forbidden()
  await prisma.$transaction([prisma.answer.deleteMany({ where: { auditId: id } }), prisma.audit.delete({ where: { id } })])
  await revalidateAuditPages()
  return NextResponse.json({ ok: true })
})
