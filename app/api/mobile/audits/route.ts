import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { revalidateAuditPages, withMobileUser } from "@/lib/mobile/auth"
import { auditListInclude, myAuditsWhere, serializeAudit } from "@/lib/audits/scope"
import { createAuditRecord, type SaveAuditParams } from "@/lib/audits/persist"
import { parseSavePayload } from "./payload"

export const dynamic = "force-dynamic"

/**
 * GET ?scope=mine (default) → audits the user created or takes part in.
 * GET ?scope=all            → admins: every audit; inspectors: same as mine (like the website's history page).
 */
export const GET = withMobileUser(async (request, user) => {
  const scope = new URL(request.url).searchParams.get("scope")
  const where = scope === "all" && user.isAdmin ? undefined : myAuditsWhere(user.inspector.id)
  const audits = await prisma.audit.findMany({
    where,
    include: auditListInclude,
    orderBy: { updatedAt: "desc" },
  })
  return NextResponse.json({ audits: audits.map((a) => serializeAudit(a, user.inspector.id)) })
})

export const POST = withMobileUser(async (request, user) => {
  const payload: SaveAuditParams | null = parseSavePayload(await request.json().catch(() => null))
  if (!payload) return NextResponse.json({ error: "invalid_request" }, { status: 400 })
  const result = await createAuditRecord(payload, user.actor)
  if (!result.success) return NextResponse.json({ error: result.error }, { status: 500 })
  await revalidateAuditPages(result.auditId)
  return NextResponse.json({ auditId: result.auditId }, { status: 201 })
})
